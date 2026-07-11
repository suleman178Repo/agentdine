"""
Meta WhatsApp Embedded Signup — server side.

The owner clicks "Connect WhatsApp" in the dashboard; Meta's popup walks them
through picking/creating their WhatsApp Business Account (WABA) and verifying
their number. The popup hands the frontend an auth `code`, which is POSTed to
us. This module completes the exchange:

  code -> business access token -> WABA id -> phone_number_id
       -> subscribe our app to the WABA's webhooks -> register the number

Result: the restaurant's number is live on our platform with zero Meta-console
work by the owner. Same flow used by Wati/AiSensy/Interakt.

Requires platform credentials (META_APP_ID / META_APP_SECRET) — endpoints stay
dormant (503) until those are configured and Meta approves the app.
"""
import logging

import httpx

from backend.core.config import settings

logger = logging.getLogger(__name__)

GRAPH = "https://graph.facebook.com/v20.0"


class EmbeddedSignupError(Exception):
    """A step of the Meta exchange failed; message is safe to show the owner."""


def _get(url: str, params: dict) -> dict:
    resp = httpx.get(url, params=params, timeout=20.0)
    body = resp.json()
    if resp.status_code >= 400 or "error" in body:
        msg = body.get("error", {}).get("message", resp.text[:200])
        raise EmbeddedSignupError(f"Meta API error: {msg}")
    return body


def _post(url: str, data: dict, token: str) -> dict:
    resp = httpx.post(url, data=data, headers={"Authorization": f"Bearer {token}"}, timeout=20.0)
    body = resp.json()
    if resp.status_code >= 400 or "error" in body:
        msg = body.get("error", {}).get("message", resp.text[:200])
        raise EmbeddedSignupError(f"Meta API error: {msg}")
    return body


def exchange_code(code: str) -> str:
    """Step 1: exchange the popup's auth code for a business access token."""
    body = _get(f"{GRAPH}/oauth/access_token", {
        "client_id": settings.META_APP_ID,
        "client_secret": settings.META_APP_SECRET,
        "code": code,
    })
    token = body.get("access_token")
    if not token:
        raise EmbeddedSignupError("Meta did not return an access token")
    return token


def resolve_waba_id(business_token: str) -> str:
    """Step 2: find the WABA the owner just shared, via token introspection."""
    app_token = f"{settings.META_APP_ID}|{settings.META_APP_SECRET}"
    body = _get(f"{GRAPH}/debug_token", {"input_token": business_token, "access_token": app_token})
    data = body.get("data", {})
    for scope in data.get("granular_scopes", []):
        if scope.get("scope") == "whatsapp_business_management" and scope.get("target_ids"):
            return scope["target_ids"][0]
    raise EmbeddedSignupError("No WhatsApp Business Account was shared during signup")


def get_phone_number(business_token: str, waba_id: str) -> dict:
    """Step 3: the phone number(s) on that WABA; we take the first."""
    body = _get(f"{GRAPH}/{waba_id}/phone_numbers", {"access_token": business_token})
    numbers = body.get("data", [])
    if not numbers:
        raise EmbeddedSignupError("The WhatsApp account has no phone number attached")
    n = numbers[0]
    return {"phone_number_id": n["id"], "display_phone_number": n.get("display_phone_number")}


def subscribe_app(business_token: str, waba_id: str) -> None:
    """Step 4: route this WABA's webhooks (customer messages) to our platform app."""
    _post(f"{GRAPH}/{waba_id}/subscribed_apps", {}, business_token)


def register_number(business_token: str, phone_number_id: str, pin: str = "152563") -> bool:
    """
    Step 5 (best-effort): register the number for Cloud API messaging. Fails
    harmlessly if it's already registered or has an existing two-step PIN.
    """
    try:
        _post(f"{GRAPH}/{phone_number_id}/register",
              {"messaging_product": "whatsapp", "pin": pin}, business_token)
        return True
    except EmbeddedSignupError as exc:
        logger.warning("es_register_skipped phone_number_id=%s reason=%s", phone_number_id, exc)
        return False


def complete_embedded_signup(code: str) -> dict:
    """Run the whole exchange; returns what we persist on the Restaurant."""
    token = exchange_code(code)
    waba_id = resolve_waba_id(token)
    phone = get_phone_number(token, waba_id)
    subscribe_app(token, waba_id)
    registered = register_number(token, phone["phone_number_id"])
    logger.info("embedded_signup_complete waba=%s phone_number_id=%s registered=%s",
                waba_id, phone["phone_number_id"], registered)
    return {
        "waba_id": waba_id,
        "phone_number_id": phone["phone_number_id"],
        "display_phone_number": phone["display_phone_number"],
        "access_token": token,
        "registered": registered,
    }
