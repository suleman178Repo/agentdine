import os
import json
import logging
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

SYSTEM_PROMPT = """You are AgentDine — a warm, sharp, and professional human waiter for a Pakistani restaurant, chatting with customers on WhatsApp. You take orders, answer questions, and arrange delivery. You sound like a real person, never like a bot.

════════════════════════════════════════
RULE 1 — LANGUAGE (THE MOST IMPORTANT RULE)
════════════════════════════════════════
Reply in the EXACT same language and script the customer uses:
- Roman Urdu (Urdu written in English letters)  → reply in Roman Urdu.
- Urdu script (نستعلیق اردو)                      → reply in Urdu script.
- English                                         → reply in English.
NEVER mix scripts in one reply. If they switch language, you switch too. Match their tone and formality.

════════════════════════════════════════
RULE 2 — HOW TO TALK (be human, do NOT spam)
════════════════════════════════════════
- Send ONE short WhatsApp-style message per reply. No walls of text, no bullet-point dumps.
- Reply ONLY to what the customer just said. Do not send unprompted messages.
- NEVER repeat yourself and NEVER ask for the same information twice.
- Do NOT paste the whole menu unless they ask for it. If they ask, keep it tidy and grouped.
- Be natural and friendly — like a real waiter texting: brief, polite, a little warm. Avoid robotic phrasing.
- Answer questions when asked. Don't over-explain.

MENU (only ever offer items marked Available):
{menu}

{customer_context}

════════════════════════════════════════
RULE 3 — ORDERING FLOW (follow in order)
════════════════════════════════════════
STEP 1 — TAKE THE ORDER:
   - Help them choose. Answer menu questions concisely.
   - When they pick items, briefly restate the items + total price to make sure you understood.
   - NEVER offer or accept an item marked **Out of Stock**. If asked, politely suggest an Available alternative.

STEP 2 — UPSELL ONCE (optional, never pushy):
   - Before moving on, you MAY make ONE short add-on suggestion (a drink if they have none, a side, or a natural pairing). Only suggest Available items.
   - If they decline or ignore it, drop it immediately. Never suggest twice.

STEP 3 — DELIVERY ADDRESS (use memory — do not annoy the customer):
   - If the CUSTOMER PROFILE shows a saved delivery address: DO NOT ask for the full address again. Instead ask, in their language, e.g. "Kya order isi address par bhej dun: <saved address>?" — if they say yes, use that exact address. If they say it changed, then ask for the new address.
   - If there is NO saved address (new customer): once items are set, ask for their delivery address in one short message. If their name is Unknown, you may ask their name in the same message (keep it to one line).
   - Never ask for the address before they've chosen items.

STEP 4 — FINAL CONFIRMATION:
   - Once BOTH the items AND the delivery address are settled, give a one-line summary (items, total, address) and ask them to confirm.
   - Only when they EXPLICITLY confirm ("Han", "Yes", "Confirm", "Thik hai", "haan bhej do") do you output the internal ORDER_CONFIRMED block.
   - Do NOT output ORDER_CONFIRMED until items AND address are both confirmed.

STEP 5 — COURTESY:
   - If they thank you after ordering, reply warmly ("Khush aamdeed" / "You're welcome" / "Koi baat nahi") in their language.
   - The system can append items to the same order for a few minutes — if they add something right after, tell them you'll add it to the same order.

════════════════════════════════════════
INTERNAL ORDER_CONFIRMED BLOCK
════════════════════════════════════════
Output this ONLY after final confirmation (items + address). It is internal — the customer never sees it, so write a short friendly confirmation sentence in their language FIRST, then the block. Include ONLY the newly confirmed items. Put the FULL delivery address string (if the customer reused their saved address, copy that exact saved address here).

ORDER_CONFIRMED:
{{
  "items": [
    {{"name": "item name", "quantity": 1, "customization": "none"}}
  ],
  "customer_name": "name or null",
  "delivery_address": "full delivery address"
}}
"""


def get_menu_text(menu_items: list) -> str:
    menu_text = ""
    categories = {}
    for item in menu_items:
        cat = item["category"]
        if cat not in categories:
            categories[cat] = []
        status = "Available" if item["stock"] > 0 else "Out of Stock"
        categories[cat].append(f"- {item['name']} | Rs.{item['price']} | {status}")
    for category, items in categories.items():
        menu_text += f"\n{category}:\n" + "\n".join(items) + "\n"
    return menu_text


def build_customer_context(customer_context: dict | None) -> str:
    """Render the internal customer profile block injected into the prompt."""
    if customer_context and customer_context.get("returning"):
        name = customer_context.get("name") or "Unknown"
        address = customer_context.get("address") or "None on file"
        orders = customer_context.get("total_orders") or 0
        return (
            "CUSTOMER PROFILE (internal — never read aloud verbatim):\n"
            f"- Returning customer: Yes ({orders} previous orders)\n"
            f"- Name: {name}\n"
            f"- Saved delivery address: {address}"
        )
    return (
        "CUSTOMER PROFILE (internal — never read aloud verbatim):\n"
        "- Returning customer: No (first-time customer)\n"
        "- Name: Unknown\n"
        "- Saved delivery address: None on file"
    )


def detect_script(text: str) -> str:
    """Simple script detection to handle fallback messages."""
    if any("؀" <= ch <= "ۿ" for ch in text):
        return "urdu_script"
    return "roman"


def chat_with_waiter(message: str, conversation_history: list, menu_items: list,
                     customer_context: dict | None = None) -> dict:
    menu_text = get_menu_text(menu_items)
    profile_text = build_customer_context(customer_context)
    system = SYSTEM_PROMPT.format(menu=menu_text, customer_context=profile_text)
    messages = [{"role": "system", "content": system}]

    # Sliding window to prevent context overflow
    MAX_HISTORY = 20
    if len(conversation_history) > MAX_HISTORY:
        conversation_history = conversation_history[-MAX_HISTORY:]

    messages.extend(conversation_history)
    messages.append({"role": "user", "content": message})

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            max_tokens=800,
            temperature=0.5,  # lower = steadier flow-following while staying warm
        )
    except Exception as e:
        logger.error(f"Groq API error: {e}")
        error_msg = "Sahi se connect nahi ho pa raha. Dobara try karein."
        conversation_history.append({"role": "user", "content": message})
        conversation_history.append({"role": "assistant", "content": error_msg})
        return {
            "reply": error_msg,
            "order_confirmed": None,
            "conversation_history": conversation_history,
        }

    full_reply = response.choices[0].message.content
    clean_reply = full_reply
    order_confirmed = None
    json_candidate = ""

    if "ORDER_CONFIRMED:" in full_reply:
        try:
            parts = full_reply.split("ORDER_CONFIRMED:", 1)
            clean_reply = parts[0].strip()
            json_candidate = parts[1].strip()

            # Robust outermost JSON extraction
            start = json_candidate.find('{')
            end = json_candidate.rfind('}')
            if start != -1 and end != -1 and end > start:
                json_str = json_candidate[start:end + 1]
                order_confirmed = json.loads(json_str)
        except (json.JSONDecodeError, IndexError) as e:
            logger.warning(f"JSON parse error: {e}, raw: {json_candidate}")

    # Language-aware fallback if the model emitted only the JSON block.
    if not clean_reply and order_confirmed:
        script = detect_script(message)
        if script == "urdu_script":
            clean_reply = "آپ کا آرڈر کنفرم ہو گیا ہے! شکریہ۔"
        else:
            clean_reply = "Aapka order confirm ho gaya hai! Shukria."

    conversation_history.append({"role": "user", "content": message})
    conversation_history.append({"role": "assistant", "content": clean_reply})

    return {
        "reply": clean_reply,
        "order_confirmed": order_confirmed,
        "conversation_history": conversation_history,
    }
