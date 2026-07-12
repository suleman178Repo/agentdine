"""Canonical customer tagging — the ONE place these thresholds live.

Previously three copies of this logic existed (graph, customers route, orders
route) with different thresholds, so the same customer could be "vip" on one
screen and "active" on another.
"""
from datetime import datetime, timedelta

VIP_ORDER_COUNT_THRESHOLD = 10
VIP_TOTAL_SPENT_THRESHOLD = 20000
INACTIVE_DAYS_THRESHOLD = 60


def determine_customer_tag(total_orders: int, total_spent: float, last_order_at) -> str:
    if total_orders >= VIP_ORDER_COUNT_THRESHOLD or total_spent >= VIP_TOTAL_SPENT_THRESHOLD:
        return "vip"
    if total_orders <= 1:
        return "new"
    if last_order_at and last_order_at < datetime.utcnow() - timedelta(days=INACTIVE_DAYS_THRESHOLD):
        return "inactive"
    return "active"
