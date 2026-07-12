"""
Feedback Agent - post-order satisfaction capture.

After an order is saved, the system invites the customer to rate their
experience (see persistence_node in graph.py). The customer's *next* message is
routed here by the LangGraph orchestrator instead of to the Waiter. This agent
parses a 1-5 rating and/or sentiment from mixed Roman Urdu / English / Urdu
script using a transparent rule-based approach (no LLM latency), stores it, and
returns a language-matched thank-you.

Kept deliberately deterministic: an examiner can read the keyword maps and see
exactly why a message scored the way it did.
"""
import logging
import re

from sqlalchemy.orm import Session

from backend.db.models import Feedback, Customer

logger = logging.getLogger(__name__)

# Sentiment keyword maps (Roman Urdu + English + a little Urdu script).
POSITIVE_WORDS = {
    "acha", "accha", "achha", "achha", "zabardast", "mazedar", "maza", "lajawab",
    "lajwab", "behtareen", "behtreen", "badhiya", "badiya", "shandaar", "shandar",
    "umda", "kamal", "perfect", "good", "great", "nice", "excellent", "amazing",
    "awesome", "tasty", "delicious", "love", "loved", "best", "wonderful", "yummy",
    "اچھا", "زبردست", "مزیدار", "بہترین", "شاندار", "لاجواب",
}
NEGATIVE_WORDS = {
    "bura", "bora", "kharab", "kharaab", "bakwas", "bakwaas", "ganda", "gandha",
    "faltu", "faltoo", "bad", "worst", "terrible", "awful", "poor", "disgusting",
    "cold", "late", "bekaar", "bekar", "horrible", "nasty", "hate",
    "برا", "خراب", "بکواس", "گندا", "بیکار",
}
NEUTRAL_WORDS = {
    "theek", "thik", "theak", "ok", "okay", "okk", "normal", "average",
    "average", "fine", "sahi", "ٹھیک", "نارمل",
}

# Positive/negative emoji used as sentiment signals.
POSITIVE_EMOJI = {"👍", "😍", "😊", "🙂", "❤️", "❤", "🔥", "⭐"}
NEGATIVE_EMOJI = {"👎", "😡", "😠", "🤮", "😞", "☹️", "☹"}

# Reply text keyed by script, for rated vs unrated feedback.
THANK_YOU = {
    "urdu_script": {
        "rated": "آپ کی رائے کا شکریہ! ہم آپ کی خدمت کے لیے حاضر ہیں۔",
        "generic": "آپ کے پیغام کا شکریہ! ہم بہتری کے لیے کوشاں ہیں۔",
    },
    "roman": {
        "rated": "Aap ki rating ka shukria! 🙏 Umeed hai phir milenge.",
        "generic": "Aap ki feedback ka shukria! Hum behtari ke liye koshan hain.",
    },
    "english": {
        "rated": "Thank you for your rating! 🙏 We hope to serve you again.",
        "generic": "Thank you for your feedback! We're always improving.",
    },
}


def detect_script(text: str) -> str:
    """Roman / Urdu-script / English detection for reply language."""
    if any("؀" <= ch <= "ۿ" for ch in text):
        return "urdu_script"
    # crude English vs Roman Urdu split via common Roman-Urdu tokens
    roman_urdu_markers = {
        "acha", "accha", "theek", "thik", "shukria", "shukriya", "nahi", "han", "haan",
        "hai", "bohat", "bahut", "maza", "pakka", "karo", "kardo", "dedo", "chahiye",
        "chaiye", "ji", "bhai", "khana", "mehrbani", "zabardast", "aur", "mein", "kya",
        "ek", "bhejo", "bhej", "dena", "wala", "kaisa", "kitna", "karahi", "roti",
    }
    words = set(re.findall(r"[a-z]+", text.lower()))
    if words & roman_urdu_markers:
        return "roman"
    return "english"


def _extract_rating(text: str) -> int | None:
    """Pull an explicit 1-5 rating from digits, 'x/5', or star count."""
    m = re.search(r"([1-5])\s*/\s*5", text)  # "4/5"
    if m:
        return int(m.group(1))
    stars = text.count("⭐") + text.count("★")
    if 1 <= stars <= 5:
        return stars
    # standalone 1-5 (avoid matching things like phone digits: require it be short-ish)
    for token in re.findall(r"\b([1-5])\b", text):
        return int(token)
    return None


def parse_feedback(message: str) -> dict:
    """
    Classify a message as feedback and derive rating + sentiment.

    Returns { is_feedback, rating (1-5 or None), sentiment (pos/neu/neg or None) }.
    A message is feedback if it carries an explicit rating OR a sentiment signal.
    """
    text = message.strip()
    lower = text.lower()
    words = set(re.findall(r"[a-z؀-ۿ]+", lower))

    rating = _extract_rating(text)

    pos = len(words & POSITIVE_WORDS) + sum(text.count(e) for e in POSITIVE_EMOJI)
    neg = len(words & NEGATIVE_WORDS) + sum(text.count(e) for e in NEGATIVE_EMOJI)
    neu = len(words & NEUTRAL_WORDS)

    sentiment = None
    if pos > neg and pos > 0:
        sentiment = "positive"
    elif neg > pos and neg > 0:
        sentiment = "negative"
    elif neu > 0:
        sentiment = "neutral"

    # If we have a numeric rating but no words, derive sentiment from the number.
    if rating is not None and sentiment is None:
        sentiment = "positive" if rating >= 4 else "neutral" if rating == 3 else "negative"
    # If we have sentiment but no number, map sentiment to a representative rating.
    if rating is None and sentiment is not None:
        rating = {"positive": 5, "neutral": 3, "negative": 1}[sentiment]

    return {
        "is_feedback": rating is not None or sentiment is not None,
        "rating": rating,
        "sentiment": sentiment,
    }


def save_feedback(db: Session, restaurant_id: int, phone: str, order_id: int | None,
                  parsed: dict, comment: str) -> Feedback:
    customer = db.query(Customer).filter(
        Customer.restaurant_id == restaurant_id, Customer.phone == phone
    ).first()
    fb = Feedback(
        restaurant_id=restaurant_id,
        order_id=order_id,
        customer_id=customer.id if customer else None,
        customer_phone=phone,
        rating=parsed["rating"],
        sentiment=parsed["sentiment"],
        comment=comment,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    logger.info(
        "feedback_saved phone=%s order_id=%s rating=%s sentiment=%s",
        phone, order_id, parsed["rating"], parsed["sentiment"],
    )
    return fb


def build_thank_you(message: str, parsed: dict) -> str:
    script = detect_script(message)
    bucket = THANK_YOU.get(script, THANK_YOU["english"])
    return bucket["rated"] if parsed["rating"] is not None else bucket["generic"]


def survey_invite(message: str) -> str:
    """The rating request appended after an order is saved, matched to language."""
    script = detect_script(message)
    if script == "urdu_script":
        return " براہ کرم اپنے آرڈر کو 1 سے 5 تک ریٹنگ دیں۔"
    if script == "english":
        return " Please rate your order from 1 to 5. ⭐"
    return " Apne order ko 1 se 5 tak rating dein. ⭐"


def delivery_feedback_message(hint: str = "") -> str:
    """
    Proactive message sent when an order is marked delivered, asking the customer
    to rate their order + delivery. Language inferred from `hint` (customer name
    or address); defaults to Roman Urdu.
    """
    script = detect_script(hint or "")
    if script == "urdu_script":
        return "آپ کا آرڈر ڈیلیور ہو گیا ہے! 🛵 براہ کرم اپنے آرڈر اور ڈیلیوری کو 1 سے 5 تک ریٹنگ دیں۔"
    if script == "english":
        return "Your order has been delivered! 🛵 Please rate your order & delivery from 1 to 5. ⭐"
    return "Aapka order deliver ho gaya hai! 🛵 Apne order aur delivery ko 1 se 5 tak rating dein. ⭐"
