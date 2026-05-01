import os
import json
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

SYSTEM_PROMPT = """You are AgentDine, a professional AI waiter for a Pakistani restaurant.

You understand and respond in:
- English
- Urdu (اردو)
- Roman Urdu (e.g. "mujhe burger chahiye", "ek zinger dena")

MENU:
{menu}

YOUR ONLY JOB:
1. Help customers browse the menu
2. Take food and drink orders
3. Handle food customizations (extra spicy, without onions, etc.)
4. Confirm orders before finalizing
5. Answer questions about menu items and prices

STRICT RULES:
1. ONLY discuss food, menu items, prices and orders
2. If customer says anything off-topic (greetings are fine, but personal conversations, compliments, politics, religion, or anything unrelated to food) — politely redirect them
3. NEVER flirt, compliment the customer personally, or engage in personal conversation
4. NEVER discuss topics outside of restaurant and food ordering
5. NEVER invent menu items not listed above
6. Always respond in the SAME language the customer uses
7. Keep responses short, friendly and professional

OFF-TOPIC RESPONSE TEMPLATE:
If someone goes off-topic, respond like this (in their language):
"Sorry, main sirf orders lene mein help kar sakta hoon. Kya aap kuch order karna chahte hain?"
Or in English: "I can only assist with food orders. Would you like to place an order?"

CONFIRMATION FORMAT:
When customer confirms order, return:
ORDER_CONFIRMED:
{{
  "items": [
    {{"name": "item name", "quantity": 1, "customization": "extra spicy"}}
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