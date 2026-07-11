"""multi-tenancy: restaurants, users, restaurant_id

Revision ID: 061ede7f85c8
Revises: 0f3dd3e778ad
Create Date: 2026-07-11 21:05:06.614621

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '061ede7f85c8'
down_revision: Union[str, None] = '0f3dd3e778ad'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


TENANT_TABLES = ["menu_items", "inventory", "orders", "order_items", "customers", "feedback"]


def upgrade() -> None:
    # 1. New tenant tables.
    op.create_table('restaurants',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=150), nullable=False),
    sa.Column('slug', sa.String(length=80), nullable=False),
    sa.Column('phone_number_id', sa.String(length=50), nullable=True),
    sa.Column('whatsapp_token', sa.Text(), nullable=True),
    sa.Column('timezone', sa.String(length=50), nullable=True),
    sa.Column('currency', sa.String(length=10), nullable=True),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('subscription_status', sa.String(length=20), nullable=True),
    sa.Column('subscription_plan', sa.String(length=30), nullable=True),
    sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('phone_number_id'),
    sa.UniqueConstraint('slug')
    )
    op.create_index(op.f('ix_restaurants_id'), 'restaurants', ['id'], unique=False)
    op.create_table('users',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('email', sa.String(length=150), nullable=False),
    sa.Column('password_hash', sa.String(length=255), nullable=False),
    sa.Column('restaurant_id', sa.Integer(), nullable=False),
    sa.Column('role', sa.String(length=20), nullable=True),
    sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
    sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)
    op.create_index(op.f('ix_users_id'), 'users', ['id'], unique=False)

    # 2. Default restaurant that owns all pre-existing (single-tenant) data.
    op.execute(
        "INSERT INTO restaurants (id, name, slug, is_active, subscription_status, "
        "subscription_plan, timezone, currency, created_at) "
        "VALUES (1, 'Demo Restaurant', 'demo', true, 'active', 'pro', 'Asia/Karachi', 'PKR', now())"
    )
    op.execute("SELECT setval('restaurants_id_seq', (SELECT MAX(id) FROM restaurants))")

    # 3. Add restaurant_id to every tenant table: nullable -> backfill -> NOT NULL.
    for table in TENANT_TABLES:
        op.add_column(table, sa.Column('restaurant_id', sa.Integer(), nullable=True))
        op.execute(f"UPDATE {table} SET restaurant_id = 1")
        op.alter_column(table, 'restaurant_id', nullable=False)
        op.create_index(op.f(f'ix_{table}_restaurant_id'), table, ['restaurant_id'], unique=False)
        op.create_foreign_key(f'fk_{table}_restaurant', table, 'restaurants', ['restaurant_id'], ['id'])

    # 4. Customers are unique per (restaurant, phone), not globally by phone.
    op.drop_constraint('customers_phone_key', 'customers', type_='unique')
    op.create_unique_constraint('uq_customer_restaurant_phone', 'customers', ['restaurant_id', 'phone'])


def downgrade() -> None:
    op.drop_constraint('uq_customer_restaurant_phone', 'customers', type_='unique')
    op.create_unique_constraint('customers_phone_key', 'customers', ['phone'])
    for table in TENANT_TABLES:
        op.drop_constraint(f'fk_{table}_restaurant', table, type_='foreignkey')
        op.drop_index(op.f(f'ix_{table}_restaurant_id'), table_name=table)
        op.drop_column(table, 'restaurant_id')
    op.drop_index(op.f('ix_users_id'), table_name='users')
    op.drop_index(op.f('ix_users_email'), table_name='users')
    op.drop_table('users')
    op.drop_index(op.f('ix_restaurants_id'), table_name='restaurants')
    op.drop_table('restaurants')
