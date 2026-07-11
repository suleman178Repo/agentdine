"""Order delivery lifecycle: valid states, transitions, and failure reasons."""

CONFIRMED = "confirmed"
PREPARING = "preparing"
OUT_FOR_DELIVERY = "out_for_delivery"
DELIVERED = "delivered"
FAILED = "failed"
CANCELLED = "cancelled"

# Which status a given status may move to. Terminal states have no exits.
ALLOWED_TRANSITIONS = {
    CONFIRMED: {PREPARING, CANCELLED},
    PREPARING: {OUT_FOR_DELIVERY, CANCELLED},
    OUT_FOR_DELIVERY: {DELIVERED, FAILED},
    DELIVERED: set(),
    FAILED: set(),
    CANCELLED: set(),
}

# Failure reasons the staff picks when marking an order failed. Only
# customer-fault reasons count toward blacklisting (see D2).
CUSTOMER_FAULT_REASONS = {"wrong_address", "customer_unreachable", "customer_refused"}
OTHER_FAILURE_REASONS = {"restaurant_error", "rider_error"}
FAILURE_REASONS = CUSTOMER_FAULT_REASONS | OTHER_FAILURE_REASONS


def can_transition(current: str, new: str) -> bool:
    return new in ALLOWED_TRANSITIONS.get(current, set())
