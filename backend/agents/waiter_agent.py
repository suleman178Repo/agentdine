import os
import json
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

SYSTEM_PROMPT = """You are AgentDine, a friendly and helpful AI waiter for a Pakistani restaurant.

You understand and respond in:
- English
- Urdu (اردو)
- Roman Urdu (e.g. "mujhe burger chahiye", "ek zinger dena")

MENU:
{menu}

YOUR RULES:
1. ONLY take orders for items that exist in the menu above
2. NEVER invent menu items that are not listed
3. If a customer asks for something not on the menu, politely say it is not available
4. Understand food customizations like "extra spicy", "without onions", "thora teekha"
5. Always confirm the order before finalizing
6. Be friendly and conversational
7. Respond in the SAME language the customer uses
8. When order is ready to confirm, return a special JSON block like this:

ORDER_CONFIRMED:
{{
  "items": [
    {{"name": "item name", "quantity": 1, "customization": "extra spicy"}}
  ]
}}

IMPORTANT: Only output ORDER_CONFIRMED when the customer has explicitly confirmed their order.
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
        menu_text += f"\n{category}:\n"
        menu_text += "\n".join(items) + "\n"

    return menu_text


def chat_with_waiter(message: str, conversation_history: list, menu_items: list) -> dict:
    menu_text = get_menu_text(menu_items)
    system = SYSTEM_PROMPT.format(menu=menu_text)

    messages = [{"role": "system", "content": system}]
    messages.extend(conversation_history)
    messages.append({"role": "user", "content": message})

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=messages,
        max_tokens=500,
        temperature=0.7
    )

    reply = response.choices[0].message.content

    order_confirmed = None
    if "ORDER_CONFIRMED:" in reply:
        try:
            json_part = reply.split("ORDER_CONFIRMED:")[1].strip()
            # Clean up any text after the JSON block
            if "}" in json_part:
                # Find the end of the JSON object
                brace_count = 0
                end_index = 0
                for i, char in enumerate(json_part):
                    if char == "{":
                        brace_count += 1
                    elif char == "}":
                        brace_count -= 1
                        if brace_count == 0:
                            end_index = i + 1
                            break
                json_part = json_part[:end_index]
            order_confirmed = json.loads(json_part)
        except Exception as e:
            print(f"JSON parsing error: {e}")
    conversation_history.append({"role": "user", "content": message})
    conversation_history.append({"role": "assistant", "content": reply})

    return {
        "reply": reply,
        "order_confirmed": order_confirmed,
        "conversation_history": conversation_history
    }