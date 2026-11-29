"""
seed_data.py — Standalone script to seed the Vyapaar AI SQLite database.

Run from the backend directory:
    python seed_data.py

What it does:
1. Drops and recreates all tables
2. Seeds 60 days of realistic UPI transactions with Friday 4-7 PM sales dips
   and an anomaly (low revenue) on today (last day)
3. Seeds 12 inventory SKUs (some low stock / near expiry)
4. Seeds 3 audit log entries
5. Seeds 1 completed campaign
"""

from __future__ import annotations

import os
import random
import sys
from datetime import datetime, timedelta

# Allow running from backend directory
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv

load_dotenv()

from database import Base, AuditLog, Campaign, InventoryItem, SessionLocal, Transaction, engine, ensure_seed_extensions

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

ITEMS = [
    {"sku": "AMUL_MILK_500", "name": "Amul Milk 500ml", "category": "Dairy",      "unit_cost": 28.0,  "reorder_level": 50},
    {"sku": "PARLE_G_80",    "name": "Parle-G 80g",      "category": "Biscuits",   "unit_cost": 10.0,  "reorder_level": 100},
    {"sku": "SURF_EXCEL_1K", "name": "Surf Excel 1Kg",   "category": "Detergent",  "unit_cost": 165.0, "reorder_level": 20},
    {"sku": "MAGGI_70",      "name": "Maggi 70g",         "category": "Noodles",    "unit_cost": 14.0,  "reorder_level": 80},
    {"sku": "COLGATE_200",   "name": "Colgate 200g",      "category": "Dental",     "unit_cost": 72.0,  "reorder_level": 30},
    {"sku": "LAYS_CLASSIC",  "name": "Lays Classic 26g",  "category": "Snacks",     "unit_cost": 20.0,  "reorder_level": 60},
    {"sku": "KURKURE_90",    "name": "Kurkure 90g",       "category": "Snacks",     "unit_cost": 20.0,  "reorder_level": 60},
    {"sku": "TATA_SALT_1K",  "name": "Tata Salt 1Kg",     "category": "Staples",    "unit_cost": 24.0,  "reorder_level": 40},
    {"sku": "HALDIRAM_200",  "name": "Haldiram Bhujia 200g","category":"Snacks",    "unit_cost": 50.0,  "reorder_level": 30},
    {"sku": "DETTOL_200",    "name": "Dettol Soap 200g",  "category": "Personal",   "unit_cost": 55.0,  "reorder_level": 25},
    {"sku": "LIFEBUOY_125",  "name": "Lifebuoy 125g",     "category": "Personal",   "unit_cost": 35.0,  "reorder_level": 30},
    {"sku": "BRIT_MARIE_75", "name": "Britannia Marie 75g","category":"Biscuits",   "unit_cost": 12.0,  "reorder_level": 80},
]

ITEM_PRICES = {
    "AMUL_MILK_500": 32,
    "PARLE_G_80":    12,
    "SURF_EXCEL_1K": 185,
    "MAGGI_70":      15,
    "COLGATE_200":   85,
    "LAYS_CLASSIC":  20,
    "KURKURE_90":    20,
    "TATA_SALT_1K":  26,
    "HALDIRAM_200":  60,
    "DETTOL_200":    65,
    "LIFEBUOY_125":  40,
    "BRIT_MARIE_75": 15,
}

PAYMENT_MODES = ["UPI", "UPI", "UPI", "UPI", "Cash"]  # UPI is 80% by weight

SUPPLIERS = {
    "Dairy":    ("Amul Distributor Delhi", "9811122233"),
    "Biscuits": ("ITC Distributor", "9833344455"),
    "Detergent":("HUL Distributor", "9855566677"),
    "Noodles":  ("Nestle Distributor", "9877788899"),
    "Dental":   ("Colgate Palmolive", "9800011222"),
    "Snacks":   ("PepsiCo Distributor", "9822233344"),
    "Staples":  ("Tata Consumer", "9844455566"),
    "Personal": ("HUL Distributor", "9855566677"),
}


def _rand_cust() -> str:
    return f"CUST_{random.randint(1000, 9999)}"


def _rand_hour(day: datetime) -> int:
    """Return a realistic business hour (7 AM – 10 PM), weighted."""
    weights = {7: 3, 8: 5, 9: 8, 10: 6, 11: 5, 12: 7, 13: 6, 14: 5,
               15: 5, 16: 3, 17: 3, 18: 4, 19: 7, 20: 8, 21: 5, 22: 2}
    is_friday_dip = (day.weekday() == 4)  # Friday
    hours = list(weights.keys())
    hour_weights = []
    for h in hours:
        w = weights[h]
        # Friday 4-7 PM gets 80% reduction
        if is_friday_dip and 16 <= h <= 18:
            w = max(1, w // 5)
        hour_weights.append(w)
    return random.choices(hours, weights=hour_weights, k=1)[0]


def seed_transactions(db, today: datetime) -> None:
    transactions = []
    start_date = today - timedelta(days=59)

    for day_offset in range(60):
        day = start_date + timedelta(days=day_offset)
        is_today = (day_offset == 59)
        is_friday_dip = (day.weekday() == 4)

        # Normal day: 40–80 transactions; today: anomaly 15–25
        if is_today:
            num_transactions = random.randint(15, 25)
        elif is_friday_dip:
            num_transactions = random.randint(30, 55)
        else:
            num_transactions = random.randint(40, 80)

        for _ in range(num_transactions):
            item = random.choice(ITEMS)
            sku = item["sku"]
            base_price = ITEM_PRICES[sku]
            qty = random.randint(1, 4)
            # Small variance on price (bulk / promo)
            unit_price = base_price * random.uniform(0.95, 1.10)
            amount = round(unit_price * qty, 2)
            # Clamp between ₹20 and ₹2000
            amount = max(20.0, min(2000.0, amount))

            hour = _rand_hour(day)
            minute = random.randint(0, 59)
            second = random.randint(0, 59)
            ts = day.replace(hour=hour, minute=minute, second=second, microsecond=0)

            transactions.append(
                Transaction(
                    timestamp=ts,
                    amount=amount,
                    customer_id=_rand_cust(),
                    item_sku=sku,
                    item_name=item["name"],
                    quantity=qty,
                    payment_mode=random.choice(PAYMENT_MODES),
                    settled=True,
                )
            )

    db.bulk_save_objects(transactions)
    db.commit()
    print(f"  → Seeded {len(transactions)} transactions")


def seed_inventory(db, today: datetime) -> None:
    items_to_seed = []
    for idx, item in enumerate(ITEMS):
        sup = SUPPLIERS.get(item["category"], ("Generic Supplier", "9800000000"))

        if item["sku"] == "AMUL_MILK_500":
            # Near-expiry: today at 6 PM, critically low stock
            stock = 48
            expiry = today.replace(hour=18, minute=0, second=0, microsecond=0)
        elif idx % 4 == 1:
            # Low stock items
            stock = random.randint(5, item["reorder_level"] - 1)
            expiry = today + timedelta(days=random.randint(60, 180))
        else:
            stock = random.randint(item["reorder_level"], item["reorder_level"] * 3)
            expiry = today + timedelta(days=random.randint(90, 365))

        items_to_seed.append(
            InventoryItem(
                sku=item["sku"],
                name=item["name"],
                category=item["category"],
                stock_qty=stock,
                unit_cost=item["unit_cost"],
                expiry_date=expiry,
                supplier_name=sup[0],
                supplier_phone=sup[1],
                reorder_level=item["reorder_level"],
            )
        )

    db.bulk_save_objects(items_to_seed)
    db.commit()
    print(f"  → Seeded {len(items_to_seed)} inventory items")


def seed_audit_logs(db, today: datetime) -> None:
    logs = [
        AuditLog(
            timestamp=today - timedelta(hours=2),
            action_type="launch_offer",
            masked_id="OFF-***-7721",
            details="10% discount on Snacks for top buyers. Estimated reach: 120 customers.",
            status="done",
            executed_by="merchant",
            proposed_action='{"action_type":"launch_offer","discount_pct":10,"target_segment":"top_buyers"}',
            confirmed_action='{"campaign_id":1,"status":"active","estimated_redemptions":48}',
        ),
        AuditLog(
            timestamp=today - timedelta(minutes=45),
            action_type="draft_reorder",
            masked_id="SKU-***-MILK",
            details="Reorder Amul Milk 500ml (200 units) from Amul Distributor Delhi. Delivery: tomorrow.",
            status="pending",
            executed_by="agent",
            proposed_action='{"action_type":"draft_reorder","reasoning":"Amul Milk 500ml stock is 48 units and expires today at 6 PM. Reorder 200 units from Amul Distributor Delhi.","details":{"sku":"AMUL_MILK_500","item_name":"Amul Milk 500ml","supplier_name":"Amul Distributor Delhi","supplier_phone":"[PHONE_NUMBER]","quantity":200,"delivery_day":"tomorrow","urgency":"critical"}}',
            confirmed_action=None,
        ),
        AuditLog(
            timestamp=today - timedelta(minutes=30),
            action_type="launch_offer",
            masked_id="OFF-***-4410",
            details="Friday Dhamaka — 15% off Amul Milk 500ml for 214 regulars between 4-7 PM today.",
            status="pending",
            executed_by="agent",
            proposed_action='{"action_type":"launch_offer","reasoning":"48 units of Amul Milk expire at 6 PM today and Friday 4-7 PM sales dip detected. Launch 15% off to regulars.","details":{"discount_pct":15,"target_segment":"top_buyers","start_hour":16,"end_hour":19,"estimated_reach":214,"title":"Friday Dhamaka — 15% Off Dairy (4-7 PM)"}}',
            confirmed_action=None,
        ),
        AuditLog(
            timestamp=today - timedelta(days=5),
            action_type="generate_credit_file",
            masked_id="DOC-***-0391",
            details="90-day cashflow PDF generated for loan application. Total revenue: ₹4,12,580.",
            status="done",
            executed_by="merchant",
            proposed_action='{"doc_type":"cashflow_pdf","period":"90d"}',
            confirmed_action='{"file_path":"vyapaar_cashflow.pdf","total_revenue":412580}',
        ),
    ]
    db.add_all(logs)
    db.commit()
    print(f"  → Seeded {len(logs)} audit log entries")


def seed_campaigns(db, today: datetime) -> None:
    campaigns = [
        Campaign(
            created_at=today - timedelta(hours=2),
            title="Snacks Dhamaka — 10% off for Top Buyers",
            discount_pct=10.0,
            target_segment="top_buyers",
            start_time=today - timedelta(hours=2),
            end_time=today + timedelta(hours=22),
            estimated_reach=120,
            status="active",
        )
    ]
    db.add_all(campaigns)
    db.commit()
    print(f"  → Seeded {len(campaigns)} campaigns")


def main() -> None:
    print("🗄️  Resetting database …")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    print("  → Tables dropped and recreated")

    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)

    db = SessionLocal()
    try:
        print("🛒  Seeding transactions (60 days) …")
        seed_transactions(db, today)

        print("📦  Seeding inventory …")
        seed_inventory(db, today)

        print("📋  Seeding audit logs …")
        seed_audit_logs(db, today)

        print("📣  Seeding campaigns …")
        seed_campaigns(db, today)
    finally:
        db.close()

    ensure_seed_extensions()
    print("✓ Database seeded successfully (including settlements & khata)")


if __name__ == "__main__":
    main()
