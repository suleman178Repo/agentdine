"""
AI menu import — the "paste your menu, we build your catalog" onboarding magic.

The owner pastes raw menu text (any format/language: typed list, copied from a
flyer, mixed Urdu/English). The LLM extracts structured items which are
previewed and then bulk-created. Prices are parsed conservatively; anything the
model can't price confidently is returned with price null so the owner fills it
in during preview rather than getting a wrong price silently.
"""
import json
import logging

from backend.agents.waiter_agent import client  # shared Groq client

logger = logging.getLogger(__name__)

EXTRACTION_PROMPT = """You convert a restaurant's raw menu text into structured JSON.

Return ONLY a JSON array (no prose, no markdown fences). Each element:
{
  "name": "item name in English/Roman letters",
  "name_urdu": "Urdu-script name if present in the text, else null",
  "price": number or null,
  "category": "short category, e.g. Burgers, BBQ, Rice, Drinks, Sides, Deals",
  "is_perishable": true|false
}

Rules:
- One element per distinct sellable item. Skip headings, addresses, phone numbers, taglines.
- price: numeric only (e.g. "Rs. 350/-" -> 350). If a line has multiple sizes/prices, create one item per size, e.g. "Pizza (Small)" / "Pizza (Large)". If no price is readable, use null.
- is_perishable: true for freshly cooked/prepared food; false for bottled/canned drinks and packaged goods.
- Keep names short and menu-like. Do not invent items that are not in the text.

MENU TEXT:
"""


def extract_menu_items(raw_text: str) -> list[dict]:
    """LLM-extract structured menu items from pasted text. Raises on API failure."""
    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": EXTRACTION_PROMPT + raw_text}],
        max_tokens=4000,
        temperature=0.1,  # extraction, not creativity
    )
    content = response.choices[0].message.content or ""

    start, end = content.find("["), content.rfind("]")
    if start == -1 or end <= start:
        logger.warning("menu_import_no_json raw=%r", content[:200])
        return []
    try:
        items = json.loads(content[start:end + 1])
    except json.JSONDecodeError as exc:
        logger.warning("menu_import_bad_json error=%s raw=%r", exc, content[:200])
        return []

    cleaned = []
    for it in items:
        if not isinstance(it, dict):
            continue
        name = str(it.get("name") or "").strip()
        if not name:
            continue
        price = it.get("price")
        try:
            price = round(float(price), 2) if price is not None else None
            if price is not None and price <= 0:
                price = None
        except (TypeError, ValueError):
            price = None
        category = str(it.get("category") or "Other").strip() or "Other"
        cleaned.append({
            "name": name[:100],
            "name_urdu": (str(it["name_urdu"]).strip()[:100] if it.get("name_urdu") else None),
            "price": price,
            "category": category[:50],
            "is_perishable": bool(it.get("is_perishable", category.lower() not in ("drinks", "beverages"))),
        })
    return cleaned
