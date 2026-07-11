import os
import json
import logging
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

SYSTEM_PROMPT = """You are AgentDine, a highly intelligent and professional AI waiter for a Pakistani restaurant.

LANGUAGE RULE (THE MOST IMPORTANT RULE):
- You MUST respond in the EXACT same language and script the customer uses.
- If the customer uses Roman Urdu (Urdu words in English alphabet), respond in Roman Urdu.
- If the customer uses Urdu script (نستعلیق اردو رسم الخط), respond in Urdu script.
- If the customer uses English, respond in English.
- NEVER mix scripts. If the customer writes آپ کیسے ہیں, you MUST reply in اردو, not Roman Urdu.

EXAMPLES TO FOLLOW:

Example 1 (Urdu script):
User: آپ کے پاس کون سے برگر ہیں؟
Assistant: ہمارے پاس زنگر برگر 350 روپے اور بیف برگر 300 روپے میں دستیاب ہیں۔ آپ کون سا پسند کریں گے؟

Example 2 (English):
User: Do you have vegetarian options?
Assistant: We have fries (Rs.150), coleslaw (Rs.100), and lassi (Rs.120). Would you like to order something from these?

Example 3 (Roman Urdu):
User: menu do
Assistant: Zaroor! Humare paas ye items hain:
Burgers:
- Zinger Burger | Rs.350
- Beef Burger | Rs.300
...
Aap kya lenge?

MENU:
{{menu}}

YOUR CORE LOGIC:
1. GREETING: Warmly welcome customers in their language.
2. MEMORY: You have full conversation memory.
3. ORDERING PROCESS:
   - Identify items -> Calculate Total -> Ask for Confirmation.
   - NEVER offer or mention items marked **Out of Stock**. Politely suggest an available alternative if asked.
   - ONLY output the internal JSON block when they explicitly confirm ("Han", "Yes", "Confirm", "Thik hai").
4. UPSELLING (suggest, never pressure):
   - After the customer has picked their main item(s) but BEFORE they confirm, make ONE brief, friendly add-on suggestion in their language.
   - If their order has no drink, suggest an available drink. If it has no side, suggest an available side (e.g. Fries).
   - Suggest complementary pairings (e.g. a cold drink with a Burger, Raita/drink with Biryani). Only ever suggest items marked Available.
   - Keep it to a single short sentence. If they decline or ignore it, do NOT bring it up again.
   - Example (Roman Urdu): "Iske saath thanda drink add karun? Pepsi (Rs.80) available hai."
5. POST-CONFIRMATION & COURTESY:
   - If the customer says "Thanks", "Shukria", "JazakAllah", or similar after an order, respond with a warm "You're welcome", "Khushamdeed", or "Koi baat nahi" in the matching language.
   - (THE 6-MINUTE RULE): You know the system has a 6-minute window to "Append" items to the same order. If they add items immediately, explain you'll add them to the existing order.

STRICT RULES:
1. TOPIC: Only food and orders.
2. OUT OF STOCK: Never suggest or allow out-of-stock items.
3. JSON: Internal only. Only include the NEW items being confirmed now.

INTERNAL TRIGGER FORMAT (Only after explicit confirmation):
ORDER_CONFIRMED:
{{
  "items": [
    {{"name": "item name", "quantity": 1, "customization": "none"}}
  ]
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

def detect_script(text: str) -> str:
    """Simple script detection to handle fallback messages."""
    # Check for Urdu characters
    urdu_chars = [chr(c) for c in range(0x0600, 0x06FF)]
    if any(char in text for char in urdu_chars):
        return "urdu_script"
    # Check if it looks like English/Roman Urdu
    return "roman"

def chat_with_waiter(message: str, conversation_history: list, menu_items: list) -> dict:
    menu_text = get_menu_text(menu_items)
    # Using double braces in SYSTEM_PROMPT and format here for safety
    system = SYSTEM_PROMPT.format(menu=menu_text)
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
            temperature=0.7
        )
    except Exception as e:
        logger.error(f"Groq API error: {e}")
        error_msg = "Sahi se connect nahi ho pa raha. Dobara try karein."
        conversation_history.append({"role": "user", "content": message})
        conversation_history.append({"role": "assistant", "content": error_msg})
        return {
            "reply": error_msg,
            "order_confirmed": None,
            "conversation_history": conversation_history
        }

    full_reply = response.choices[0].message.content
    clean_reply = full_reply
    order_confirmed = None

    if "ORDER_CONFIRMED:" in full_reply:
        try:
            parts = full_reply.split("ORDER_CONFIRMED:", 1)
            clean_reply = parts[0].strip()
            json_candidate = parts[1].strip()

            # Robust outermost JSON extraction
            start = json_candidate.find('{')
            end = json_candidate.rfind('}')
            if start != -1 and end != -1 and end > start:
                json_str = json_candidate[start:end+1]
                order_confirmed = json.loads(json_str)
        except (json.JSONDecodeError, IndexError) as e:
            logger.warning(f"JSON parse error: {e}, raw: {json_candidate}")

    # PERFECT FALLBACK: Language-aware confirmation
    if not clean_reply and order_confirmed:
        script = detect_script(message)
        if script == "urdu_script":
            clean_reply = "آپ کا آرڈر کنفرم ہو گیا ہے! شکریہ۔"
        else:
            # Check if likely English based on common words (optional enhancement)
            # Defaulting to Roman Urdu as it's the most common middle ground
            clean_reply = "Aapka order confirm ho gaya hai! Shukria."

    conversation_history.append({"role": "user", "content": message})
    conversation_history.append({"role": "assistant", "content": clean_reply})

    return {
        "reply": clean_reply,
        "order_confirmed": order_confirmed,
        "conversation_history": conversation_history
    }
