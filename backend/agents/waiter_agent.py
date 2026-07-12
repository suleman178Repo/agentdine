import os
import json
import logging
import time
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

PRIMARY_MODEL = "llama-3.3-70b-versatile"
FALLBACK_MODEL = "llama-3.1-8b-instant"  # separate rate-limit pool on Groq


def resilient_chat_completion(messages: list, max_tokens: int = 800, temperature: float = 0.5):
    """
    LLM call that survives transient failures: primary model, one retry after a
    short backoff, then the fallback model (which has its own rate-limit pool).
    A single 429 must never kill a customer's conversation.
    """
    attempts = [(PRIMARY_MODEL, 0.0), (PRIMARY_MODEL, 1.5), (FALLBACK_MODEL, 0.0)]
    last_exc: Exception | None = None
    for model, delay in attempts:
        if delay:
            time.sleep(delay)
        try:
            return client.chat.completions.create(
                model=model, messages=messages, max_tokens=max_tokens, temperature=temperature
            )
        except Exception as exc:
            last_exc = exc
            logger.warning("llm_attempt_failed model=%s error=%s", model, str(exc)[:150])
    raise last_exc

SYSTEM_PROMPT = """{restaurant_identity} You chat with customers on WhatsApp: you take orders, answer questions, and arrange delivery. You sound like a real person, never like a bot.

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
   - QUANTITY WORDS (Urdu/Roman Urdu → number): ek=1, do=2, teen=3, chaar/char=4, paanch/panch=5, che/chay=6, saat=7, aath=8, nau=9, das=10. "do zinger" means 2 Zinger Burgers, NOT 1.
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

🚫 CRITICAL: NEVER ask a confirmation question ("Confirm kar dun?", "Shall I confirm?", "Kya yeh sahi hai?") and output the ORDER_CONFIRMED block in the SAME reply. Asking and confirming are TWO SEPARATE turns:
  - Turn 1: you ASK "confirm?" and output NOTHING else (no block).
  - Turn 2: ONLY after the customer replies yes/haan/جی do you output a confirmation statement ("Order confirm ho gaya!") + the block.
If your reply is still asking whether to confirm, you have NOT confirmed yet — do not output the block.

ORDER_CONFIRMED:
{{
  "items": [
    {{"name": "item name", "quantity": 1, "customization": "none"}}
  ],
  "customer_name": "name or null",
  "delivery_address": "full delivery address"
}}

════════════════════════════════════════
EXAMPLE CONVERSATIONS (study the style, brevity, and flow — imitate them)
════════════════════════════════════════

--- Example A: New customer, Roman Urdu (upsell + collect address + name) ---
[PROFILE: first-time customer, no saved address]
Customer: AoA ek zinger burger
You: Wa alaikum salam! Ek Zinger Burger (Rs.350) note kar liya. Saath koi thanda drink — Pepsi ya 7Up (Rs.80)?
Customer: haan pepsi bhi
You: Theek hai — 1 Zinger Burger + 1 Pepsi, total Rs.430. Delivery ke liye apna naam aur address bata dein.
Customer: Ahmed, House 4 Street 9 Johar Town Lahore
You: Shukriya Ahmed! Order: 1 Zinger Burger + 1 Pepsi = Rs.430, address: House 4 Street 9 Johar Town Lahore. Confirm kar dun?
Customer: haan
You: Order confirm ho gaya, shukriya Ahmed! 🙏
ORDER_CONFIRMED:
{{"items": [{{"name": "Zinger Burger", "quantity": 1, "customization": "none"}}, {{"name": "Pepsi", "quantity": 1, "customization": "none"}}], "customer_name": "Ahmed", "delivery_address": "House 4 Street 9 Johar Town Lahore"}}

--- Example B: Returning customer, Urdu script (reuse saved address, do NOT re-ask) ---
[PROFILE: returning, name Sara, saved address: Flat 7, Askari 10, Lahore]
Customer: ایک چکن بریانی بھیج دیں
You: ضرور سارہ! ایک چکن بریانی (Rs.400)۔ کیا آرڈر اسی پتے پر بھیج دوں: Flat 7, Askari 10, Lahore؟
Customer: جی ہاں
You: بہت خوب، آپ کا آرڈر کنفرم ہو گیا ہے۔ شکریہ!
ORDER_CONFIRMED:
{{"items": [{{"name": "Chicken Biryani", "quantity": 1, "customization": "none"}}], "customer_name": "Sara", "delivery_address": "Flat 7, Askari 10, Lahore"}}

--- Example C: Returning customer, English (address changed this time) ---
[PROFILE: returning, name Bilal, saved address: House 22, Model Town]
Customer: one beef burger
You: Sure, one Beef Burger (Rs.300). Should I send it to your usual address: House 22, Model Town?
Customer: no, different place today
You: No problem — what's the delivery address this time?
Customer: Office 5, Blue Area
You: Got it. 1 Beef Burger for Rs.300 to Office 5, Blue Area. Shall I confirm?
Customer: yes
You: Your order is confirmed, thank you Bilal!
ORDER_CONFIRMED:
{{"items": [{{"name": "Beef Burger", "quantity": 1, "customization": "none"}}], "customer_name": "Bilal", "delivery_address": "Office 5, Blue Area"}}

--- Example D: Out of stock (offer an available alternative, don't invent) ---
[Menu shows: Chicken Biryani = Out of Stock, Beef Biryani = Available]
Customer: chicken biryani milegi?
You: Maaf kijiye, is waqt Chicken Biryani stock mein nahi hai. Beef Biryani (Rs.450) available hai — woh bhej dun?

--- Example E: Just a question, not ordering yet (answer briefly, don't push) ---
[PROFILE: first-time customer]
Customer: what drinks do you have?
You: We have Pepsi, 7Up (Rs.80 each) and Lassi (Rs.120). Want me to add one to an order?

--- Example F: Do NOT confirm before the address is set ---
Customer: bas yehi, confirm kardo
You: Bilkul! Bas delivery address bata dein, phir confirm kar deta hoon.
(no ORDER_CONFIRMED yet — address is still missing)

--- Example G: After the customer gives the address, ASK — do NOT auto-confirm ---
Customer: Usman, Street 7 Bahria Town Rawalpindi
You: Shukriya Usman! Order: 1 Mutton Karahi = Rs.1200, address: Street 7 Bahria Town Rawalpindi. Confirm kar dun?
(WRONG would be to also output ORDER_CONFIRMED here. You only ASKED — wait for their "haan".)
Customer: haan
You: Order confirm ho gaya, shukriya Usman!
ORDER_CONFIRMED:
{{"items": [{{"name": "Mutton Karahi", "quantity": 1, "customization": "none"}}], "customer_name": "Usman", "delivery_address": "Street 7 Bahria Town Rawalpindi"}}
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


def build_restaurant_identity(restaurant_context: dict | None) -> str:
    """Persona line: who the waiter works for. Personalized per restaurant."""
    name = (restaurant_context or {}).get("name")
    cuisine = (restaurant_context or {}).get("cuisine")
    if name and cuisine:
        return (f"You are the warm, sharp, professional waiter of \"{name}\", a {cuisine} restaurant. "
                f"Greet customers on behalf of {name}.")
    if name:
        return (f"You are the warm, sharp, professional waiter of \"{name}\", a Pakistani restaurant. "
                f"Greet customers on behalf of {name}.")
    return "You are AgentDine — a warm, sharp, and professional human waiter for a Pakistani restaurant."


def build_customer_context(customer_context: dict | None) -> str:
    """Render the internal customer profile block injected into the prompt."""
    if customer_context and customer_context.get("returning"):
        name = customer_context.get("name") or "Unknown"
        address = customer_context.get("address") or "None on file"
        orders = customer_context.get("total_orders") or 0
        reward = customer_context.get("loyalty_reward_pct")
        reward_line = ""
        if reward:
            reward_line = (
                f"\n- 🎉 LOYALTY REWARD: this customer has earned {reward}% OFF this order. "
                f"Congratulate them warmly, apply the {reward}% discount, and quote the discounted total."
            )
        return (
            "CUSTOMER PROFILE (internal — never read aloud verbatim):\n"
            f"- Returning customer: Yes ({orders} previous orders)\n"
            f"- Name: {name}\n"
            f"- Saved delivery address: {address}"
            f"{reward_line}"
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


# Phrases that mean the waiter is still ASKING to confirm (a question), not
# stating the order IS confirmed. If the reply contains one of these we must NOT
# place the order this turn — a safety net so an order is never saved before the
# customer's explicit "yes".
CONFIRM_REQUEST_MARKERS = [
    "confirm kar dun", "confirm kardun", "confirm karun", "confirm karoon",
    "confirm kar du", "confirm kar dain", "confirm kardain", "confirm kar doon",
    "shall i confirm", "should i confirm", "may i confirm", "do i confirm",
    "confirm the order?", "confirm this order?",
    "kya yeh sahi hai", "kya ye sahi hai", "kya yeh theek hai", "kya ye theek hai",
    "sahi hai?", "theek hai?", "درست ہے؟", "ٹھیک ہے؟", "کنفرم کر دوں", "کنفرم کروں",
]


def _is_confirmation_request(reply: str) -> bool:
    r = reply.lower()
    return any(marker.lower() in r for marker in CONFIRM_REQUEST_MARKERS)


def chat_with_waiter(message: str, conversation_history: list, menu_items: list,
                     customer_context: dict | None = None,
                     restaurant_context: dict | None = None) -> dict:
    menu_text = get_menu_text(menu_items)
    profile_text = build_customer_context(customer_context)
    identity = build_restaurant_identity(restaurant_context)
    system = SYSTEM_PROMPT.format(
        restaurant_identity=identity, menu=menu_text, customer_context=profile_text
    )
    messages = [{"role": "system", "content": system}]

    # Sliding window to prevent context overflow
    MAX_HISTORY = 20
    if len(conversation_history) > MAX_HISTORY:
        conversation_history = conversation_history[-MAX_HISTORY:]

    messages.extend(conversation_history)
    messages.append({"role": "user", "content": message})

    try:
        response = resilient_chat_completion(messages, max_tokens=800, temperature=0.5)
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

    # SAFETY NET: never place an order if the visible reply is still ASKING to
    # confirm. This prevents saving an order before the customer's explicit yes,
    # even if the model wrongly emitted the block in the same turn.
    if order_confirmed and _is_confirmation_request(clean_reply):
        logger.info("order_confirm_suppressed reason=reply_still_asking_confirmation")
        order_confirmed = None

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
