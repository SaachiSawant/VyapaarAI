"""
routers/stock_ops.py — Track A: 80/20 Vital Perishables Stock & Intelligence Engine.
No checkout barcode scanning required:
1. Stock IN: Morning Distributor Parchi Photo OCR (Gemini Vision / LLM) + category shelf-life rules
2. Stock OUT: Optional Voice Bill (Sarvam/Whisper STT -> LLM) + Dynamic Paytm UPI QR
3. Ground-Truth Sync: 9:30 PM Closing Count -> Sold Today = Opening + Parchi In - Closing
4. Intelligence: Real-time + multi-month/year Working vs Not Working from Paytm + Voice/Parchi streams
"""

from __future__ import annotations

import base64
import json
import os
import re
import urllib.parse
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from agent.llm import generate_gemini_content
from analytics.anomaly import AnalyticsService
from database import AuditLog, InventoryItem, KhataEntry, StockLedgerEvent, Transaction, get_db
from models import (
    ClosingCountRequest,
    ClosingCountResponse,
    ParchiItemParsed,
    ParchiOcrResponse,
    StoreIntelligenceResponse,
    VoiceBillLineItem,
    VoiceBillResponse,
)
from routers.khata import transcribe_audio_bytes

router = APIRouter(tags=["Vital Stock Ops"])

SAMPLE_PARCHI_TEXT = """AMUL DISTRIBUTOR DELHI - CHALLAN #8842
1. Amul Gold Milk 500ml - Qty: 60 pcs @ Rs 28.00 (MRP 33) [Dairy]
2. Amul Fresh Paneer 200g - Qty: 15 pcs @ Rs 78.00 (MRP 90) [Dairy]
3. Britannia Bread 400g - Qty: 20 pcs @ Rs 36.00 (MRP 45) [Bakery]
4. Mother Dairy Curd 400g - Qty: 18 pcs @ Rs 30.00 (MRP 38) [Dairy]
"""

SHELF_LIFE_BY_CATEGORY = {
    "dairy": 2,
    "milk": 2,
    "bakery": 3,
    "bread": 3,
    "paneer": 3,
    "curd": 3,
    "eggs": 10,
    "beverages": 90,
    "biscuits": 90,
    "snacks": 60,
}


def _shelf_life_for(name: str, category: str) -> int:
    combo = f"{name} {category}".lower()
    for key, days in SHELF_LIFE_BY_CATEGORY.items():
        if key in combo:
            return days
    return 14


def _slug_sku(name: str) -> str:
    clean = re.sub(r"[^A-Z0-9]+", "_", name.upper()).strip("_")
    return (clean or "VITAL_ITEM")[:40]


def _extract_json_object(raw: str) -> Optional[dict]:
    if not raw:
        return None
    if "```" in raw:
        for seg in raw.split("```"):
            s = seg.lstrip()
            if s.startswith("json"):
                s = s[4:].strip()
            if s.startswith("{"):
                raw = s
                break
    s_i, e_i = raw.find("{"), raw.rfind("}")
    if s_i != -1 and e_i != -1:
        try:
            return json.loads(raw[s_i : e_i + 1])
        except Exception:
            return None
    return None


HINDI_NUM_WORDS = {
    "ek": 1, "एक": 1, "a": 1, "one": 1,
    "do": 2, "दो": 2, "two": 2,
    "teen": 3, "तीन": 3, "three": 3,
    "char": 4, "चार": 4, "four": 4,
    "paanch": 5, "panch": 5, "पांच": 5, "पाँच": 5, "five": 5,
    "chhe": 6, "छह": 6, "six": 6,
    "saat": 7, "सात": 7, "seven": 7,
    "aath": 8, "आठ": 8, "eight": 8,
    "nau": 9, "नौ": 9, "nine": 9,
    "das": 10, "दस": 10, "ten": 10,
}

ALIAS_TO_EN = {
    "दूध": ("Amul Milk", "Dairy", 32.0),
    "doodh": ("Amul Milk", "Dairy", 32.0),
    "amul": ("Amul Milk", "Dairy", 32.0),
    "milk": ("Amul Milk", "Dairy", 32.0),
    "ब्रेड": ("Britannia Bread", "Bakery", 45.0),
    "bread": ("Britannia Bread", "Bakery", 45.0),
    "पनीर": ("Fresh Paneer 200g", "Dairy", 90.0),
    "paneer": ("Fresh Paneer 200g", "Dairy", 90.0),
    "दही": ("Mother Dairy Curd 400g", "Dairy", 38.0),
    "dahi": ("Mother Dairy Curd 400g", "Dairy", 38.0),
    "curd": ("Mother Dairy Curd 400g", "Dairy", 38.0),
    "अंडा": ("Farm Eggs (6 pcs)", "Eggs", 48.0),
    "अंडे": ("Farm Eggs (6 pcs)", "Eggs", 48.0),
    "anda": ("Farm Eggs (6 pcs)", "Eggs", 48.0),
    "eggs": ("Farm Eggs (6 pcs)", "Eggs", 48.0),
    "egg": ("Farm Eggs (6 pcs)", "Eggs", 48.0),
    "मैगी": ("Maggi 70g", "Snacks", 15.0),
    "नमक": ("Tata Salt 1Kg", "Staples", 28.0),
    "namak": ("Tata Salt 1Kg", "Staples", 28.0),
    "आटा": ("Chakki Atta 1Kg", "Staples", 45.0),
    "atta": ("Chakki Atta 1Kg", "Staples", 45.0),
    "चीनी": ("Sugar 1Kg", "Staples", 48.0),
    "chini": ("Sugar 1Kg", "Staples", 48.0),
    "कोल्ड": ("Cold Drink 750ml", "Beverages", 45.0),
    "coke": ("Cold Drink 750ml", "Beverages", 45.0),
    "pepsi": ("Cold Drink 750ml", "Beverages", 45.0),
}


def _find_matching_inventory(db: Session, item_name: str) -> Optional[InventoryItem]:
    """Match an item name against existing InventoryItem records by fuzzy tokens or slug."""
    name_low = item_name.lower().strip()
    if not name_low:
        return None
    slug = _slug_sku(item_name)
    by_slug = db.query(InventoryItem).filter(InventoryItem.sku == slug).first()
    if by_slug:
        return by_slug

    all_items = db.query(InventoryItem).all()
    tokens = [t for t in re.split(r"[^a-z0-9]+", name_low) if len(t) >= 3]
    for cand in all_items:
        c_low = cand.name.lower()
        if c_low in name_low or name_low in c_low:
            return cand
        if "milk" in name_low and "milk" in c_low:
            return cand
        if "bread" in name_low and "bread" in c_low:
            return cand
        if tokens and sum(1 for tok in tokens if tok in c_low) >= min(2, len(tokens)):
            return cand
    return None


def _resolve_or_create_inventory(
    db: Session,
    item_name: str,
    category: str,
    unit_cost: Optional[float],
    selling_price: Optional[float],
    data_source: str,
    now: datetime,
    initial_stock: int = 0,
    supplier_name: Optional[str] = None,
) -> InventoryItem:
    """Return an existing matched InventoryItem or create a new tracked SKU."""
    matched = _find_matching_inventory(db, item_name)
    shelf_days = _shelf_life_for(item_name, category)
    if matched is not None:
        return matched

    sell_p = round(float(selling_price or (unit_cost * 1.15 if unit_cost else 40.0)), 2)
    cost_p = round(float(unit_cost or (sell_p / 1.15)), 2)
    sku = _slug_sku(item_name)
    created = InventoryItem(
        sku=sku,
        name=item_name[:90],
        category=(category or "Dairy")[:40],
        opening_qty=0,
        parchi_in_qty=initial_stock if data_source == "parchi_ocr" else 0,
        voice_out_qty=0,
        sold_today=0,
        stock_qty=initial_stock,
        unit_cost=cost_p,
        selling_price=sell_p,
        shelf_life_days=shelf_days,
        data_source=data_source,
        last_synced_at=now,
        expiry_date=now + timedelta(days=shelf_days),
        supplier_name=supplier_name or ("Voice Bill Catalog" if data_source == "voice_bill" else "Local Distributor"),
        reorder_level=max(10, initial_stock // 3) if initial_stock else 10,
    )
    db.add(created)
    db.flush()
    return created


def _parse_voice_bill_fallback(
    db: Session, catalog: list[InventoryItem], transcript: str, now: datetime
) -> list[tuple[InventoryItem, int]]:
    """Multilingual (English/Hinglish/Hindi) fallback parser when LLM output is unavailable."""
    normalized = transcript.lower()
    for word, num in HINDI_NUM_WORDS.items():
        normalized = re.sub(rf"(?<!\w){re.escape(word)}(?!\w)", str(num), normalized)

    matched: list[tuple[InventoryItem, int]] = []
    seen_skus: set[str] = set()

    for item in catalog:
        tokens = [t.lower() for t in item.name.split() if len(t) > 2]
        if any(tok in normalized for tok in tokens[:2]):
            qm = re.search(rf"(\d+)\s*(?:packet|packets|pcs|kg|ltr|x)?\s*(?:{re.escape(tokens[0])})", normalized)
            qty = max(1, int(qm.group(1))) if qm else 1
            matched.append((item, qty))
            seen_skus.add(item.sku)

    for alias, (std_name, cat, default_price) in ALIAS_TO_EN.items():
        if re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", normalized):
            qm = re.search(rf"(\d+)\s*(?:packet|packets|pcs|kg|ltr|x)?\s*{re.escape(alias)}", normalized)
            qty = max(1, int(qm.group(1))) if qm else 1
            inv = _resolve_or_create_inventory(
                db, std_name, cat, round(default_price / 1.15, 2), default_price, "voice_bill", now
            )
            if inv.sku not in seen_skus:
                matched.append((inv, qty))
                seen_skus.add(inv.sku)

    if not matched:
        for m in re.finditer(r"(\d+)\s*(?:pcs|packet|packets|kg|ltr|x)?\s+([a-zA-Z\u0900-\u097F][a-zA-Z0-9\u0900-\u097F\s]{2,24})", normalized):
            qty = max(1, int(m.group(1)))
            raw_name = re.split(r"\b(?:aur|and|for|ko|rupees|rs|udhar)\b|,", m.group(2))[0].strip().title()
            if len(raw_name) >= 3:
                inv = _resolve_or_create_inventory(db, raw_name, "Snacks", 35.0, 40.0, "voice_bill", now)
                if inv.sku not in seen_skus:
                    matched.append((inv, qty))
                    seen_skus.add(inv.sku)
    return matched


@router.get("/stock/sample-parchi")
def get_sample_parchi() -> dict:
    """Return a realistic morning distributor challan text for 1-tap demo OCR testing."""
    return {"filename": "amul_morning_parchi.txt", "bill_text": SAMPLE_PARCHI_TEXT}


@router.post("/stock/parchi-ocr", response_model=ParchiOcrResponse)
async def ingest_parchi_ocr(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    bill_text: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
) -> ParchiOcrResponse:
    """
    Stock IN (Morning Zero-Typing):
    Accepts distributor bill photo/PDF (`file` via Gemini Vision) or text (`bill_text`),
    extracts {item_name, sku, category, qty, unit_cost, selling_price}, applies shelf-life rules,
    updates InventoryItem + writes StockLedgerEvent(parchi_in).
    """
    ocr_provider = "llm-text"
    parsed_payload: Optional[dict] = None
    raw_note = ""

    prompt = (
        "You are parsing an Indian kirana store morning distributor bill (parchi/challan).\n"
        "Extract ONLY valid JSON with keys:\n"
        '{"supplier_name": string, "items": [{"item_name": string, "category": "Dairy"|"Bakery"|"Eggs"|"Beverages"|"Snacks"|"Staples", "qty": integer, "unit_cost": number, "selling_price": number}]}\n'
        "Only include countable items with qty > 0."
    )

    if file is not None:
        img_bytes = await file.read()
        if not img_bytes:
            raise HTTPException(status_code=400, detail="Empty bill upload")
        mime = (file.content_type or "image/jpeg").split(";")[0].strip().lower()
        b64 = base64.b64encode(img_bytes).decode("ascii")
        raw, model_used = generate_gemini_content(
            parts=[
                {"text": prompt},
                {"inline_data": {"mime_type": mime, "data": b64}},
            ],
            temperature=0.1,
            timeout=22.0,
        )
        ocr_provider = f"gemini-vision:{model_used or 'fallback'}"
        raw_note = f"Photo bill: {file.filename or 'parchi.jpg'}"
        parsed_payload = _extract_json_object(raw or "")
        if not parsed_payload:
            raise HTTPException(status_code=422, detail="Could not read line items from that bill image — try a clearer photo.")
    else:
        txt = (bill_text or "").strip()
        if not txt:
            try:
                body = await request.json()
                txt = str(body.get("bill_text") or "").strip()
            except Exception:
                txt = ""
        if not txt:
            raise HTTPException(status_code=400, detail="Provide a bill photo (`file`) or `bill_text`.")
        raw_note = txt[:240]
        raw, model_used = generate_gemini_content(
            parts=[{"text": f"{prompt}\n\nBill Text:\n{txt}"}],
            temperature=0.1,
            timeout=15.0,
        )
        ocr_provider = model_used or "regex-parchi"
        parsed_payload = _extract_json_object(raw or "")

        if not parsed_payload:
            # Deterministic line parser fallback for standard challan lines
            items_fallback = []
            for line in txt.splitlines():
                m = re.search(r"([A-Za-z0-9\s]+?)\s*[-–]\s*Qty:\s*(\d+).*?Rs\.?\s*(\d+(?:\.\d+)?)", line, re.IGNORECASE)
                if m:
                    nm = re.sub(r"^\d+\.\s*", "", m.group(1)).strip()
                    q = int(m.group(2))
                    cost = float(m.group(3))
                    cat = "Bakery" if "bread" in nm.lower() else ("Dairy" if any(k in nm.lower() for k in ("milk", "paneer", "curd", "amul")) else "Beverages")
                    items_fallback.append({
                        "item_name": nm,
                        "category": cat,
                        "qty": q,
                        "unit_cost": cost,
                        "selling_price": round(cost * 1.15, 2),
                    })
            if not items_fallback:
                raise HTTPException(status_code=422, detail="Could not extract items from bill text.")
            parsed_payload = {"supplier_name": "Amul Distributor Delhi", "items": items_fallback}

    supplier_name = str(parsed_payload.get("supplier_name") or "Local Distributor")[:90]
    raw_items = parsed_payload.get("items") or []
    if not raw_items:
        raise HTTPException(status_code=422, detail="No line items found on distributor bill.")

    now = datetime.now()
    extracted: list[ParchiItemParsed] = []
    total_bill = 0.0

    for entry in raw_items[:20]:
        name = str(entry.get("item_name") or "").strip()[:90]
        qty = int(entry.get("qty") or 0)
        if not name or qty <= 0:
            continue
        category = str(entry.get("category") or "Dairy")[:40]
        unit_cost = float(entry.get("unit_cost") or 25.0)
        sell_price = float(entry.get("selling_price") or round(unit_cost * 1.15, 2))
        shelf_days = _shelf_life_for(name, category)
        expiry_dt = now + timedelta(days=shelf_days)

        matched = _find_matching_inventory(db, name)
        if matched is None:
            matched = _resolve_or_create_inventory(
                db=db,
                item_name=name,
                category=category,
                unit_cost=unit_cost,
                selling_price=sell_price,
                data_source="parchi_ocr",
                now=now,
                initial_stock=qty,
                supplier_name=supplier_name,
            )
            sku = matched.sku
        else:
            sku = matched.sku
            matched.opening_qty = matched.stock_qty if matched.parchi_in_qty == 0 else matched.opening_qty
            matched.parchi_in_qty = (matched.parchi_in_qty or 0) + qty
            matched.stock_qty = (matched.stock_qty or 0) + qty
            matched.unit_cost = unit_cost
            matched.selling_price = sell_price
            matched.shelf_life_days = shelf_days
            matched.data_source = "parchi_ocr"
            matched.last_synced_at = now
            matched.expiry_date = expiry_dt
            matched.supplier_name = supplier_name

        line_amt = round(qty * unit_cost, 2)
        total_bill += line_amt
        db.add(
            StockLedgerEvent(
                created_at=now,
                sku=sku,
                item_name=matched.name,
                event_type="parchi_in",
                qty_delta=qty,
                opening_snapshot=matched.opening_qty,
                parchi_snapshot=matched.parchi_in_qty,
                amount_inr=line_amt,
                source="parchi_ocr",
                raw_note=raw_note,
            )
        )
        extracted.append(
            ParchiItemParsed(
                sku=sku,
                item_name=matched.name,
                category=category,
                qty=qty,
                unit_cost=unit_cost,
                selling_price=sell_price,
                shelf_life_days=shelf_days,
                expiry_date=expiry_dt,
            )
        )

    db.add(
        AuditLog(
            timestamp=now,
            action_type="parchi_ocr",
            masked_id=f"BILL-***-{len(extracted):02d}",
            details=f"Parchi OCR ({ocr_provider}) added {len(extracted)} vital SKUs from {supplier_name} (₹{total_bill:,.0f}).",
            status="done",
            executed_by="merchant",
            proposed_action=raw_note[:200],
            confirmed_action=f"{len(extracted)} SKUs stocked",
        )
    )
    db.commit()

    return ParchiOcrResponse(
        success=True,
        ocr_provider=ocr_provider,
        supplier_name=supplier_name,
        items_extracted=extracted,
        total_bill_amount=round(total_bill, 2),
        message=f"Added {len(extracted)} SKUs from {supplier_name} (₹{total_bill:,.0f}) via {ocr_provider}.",
    )


@router.post("/stock/voice-bill", response_model=VoiceBillResponse)
async def create_voice_bill(
    request: Request,
    audio: Optional[UploadFile] = File(default=None),
    transcript: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
) -> VoiceBillResponse:
    """
    Stock OUT (Daytime Optional Voice Bill + Dynamic Paytm QR):
    Speaks e.g. 'Rohit ko 2 Amul Milk, 1 Bread' -> transcribes -> deducts Vital Perishables,
    logs Transaction(source='voice_bill') + StockLedgerEvent(voice_bill_out) + optional KhataEntry,
    and returns Dynamic Paytm UPI QR URI.
    """
    stt_provider = "text"
    final_transcript = (transcript or "").strip()

    if audio is not None:
        audio_bytes = await audio.read()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Empty audio upload")
        final_transcript, stt_provider = await transcribe_audio_bytes(
            audio_bytes,
            audio.filename or "bill_voice.m4a",
            audio.content_type or "audio/mp4",
        )
    elif not final_transcript:
        try:
            body = await request.json()
            final_transcript = str(body.get("transcript") or "").strip()
        except Exception:
            final_transcript = ""

    if not final_transcript:
        raise HTTPException(status_code=400, detail="Provide voice audio or transcript text")

    catalog = db.query(InventoryItem).all()
    catalog_desc = [
        {
            "sku": i.sku,
            "name": i.name,
            "price": i.selling_price or round(i.unit_cost * 1.15, 2),
        }
        for i in catalog
    ]

    now = datetime.now()
    prompt = (
        "Parse this Indian kirana merchant voice bill (Hindi, Hinglish, or English) into billable line items.\n"
        f"Existing store catalog: {json.dumps(catalog_desc, ensure_ascii=False)}\n"
        "Rules:\n"
        "1. Understand Hindi/Hinglish/English words and numbers (e.g. 'दो दूध' = 2 Amul Milk, 'एक ब्रेड' = 1 Bread, 'आटा' = Atta).\n"
        "2. If an item matches a catalog product (even via Hindi alias like दूध/Amul Milk, नमक/Tata Salt), set `sku` to that catalog `sku`.\n"
        "3. If an item is NOT yet in the catalog (e.g. Bread, Paneer, Curd, Dahi, Eggs, Atta, Sugar, Cold Drink, Samosa), STILL include it with `sku`: null, clear English `item_name`, `category` ('Dairy'|'Bakery'|'Eggs'|'Beverages'|'Snacks'|'Staples'), `qty` (integer >= 1), and realistic Indian retail `unit_price` in INR (or the price spoken by merchant).\n"
        "Return ONLY valid JSON:\n"
        '{"customer_name": string, "is_udhar": boolean, "items": [{"sku": string|null, "item_name": string, "category": string, "qty": integer, "unit_price": number}]}\n'
        f"Transcript: {final_transcript}"
    )
    raw, _ = generate_gemini_content(parts=[{"text": prompt}], temperature=0.1, timeout=14.0)
    parsed = _extract_json_object(raw or "")

    matched_lines: list[tuple[InventoryItem, int]] = []
    customer_name = "Counter Customer"
    is_udhar = "udhar" in final_transcript.lower() or "उधार" in final_transcript

    sku_map = {i.sku: i for i in catalog}
    if parsed and parsed.get("items"):
        customer_name = str(parsed.get("customer_name") or "Counter Customer")[:80]
        is_udhar = bool(parsed.get("is_udhar", is_udhar))
        seen_skus: set[str] = set()
        for row in parsed["items"]:
            sku = str(row.get("sku") or "").strip()
            item_name = str(row.get("item_name") or "").strip()
            category = str(row.get("category") or "Dairy").strip()
            qty = max(1, int(row.get("qty") or 1))
            unit_price = row.get("unit_price")
            inv: Optional[InventoryItem] = sku_map.get(sku) if sku in sku_map else None
            if inv is None and item_name:
                price_val = float(unit_price) if unit_price and float(unit_price) > 0 else None
                inv = _resolve_or_create_inventory(
                    db=db,
                    item_name=item_name,
                    category=category,
                    unit_cost=round(price_val / 1.15, 2) if price_val else None,
                    selling_price=price_val,
                    data_source="voice_bill",
                    now=now,
                )
            if inv is not None and inv.sku not in seen_skus:
                matched_lines.append((inv, qty))
                seen_skus.add(inv.sku)

    if not matched_lines:
        matched_lines = _parse_voice_bill_fallback(db, catalog, final_transcript, now)

    if not matched_lines:
        raise HTTPException(
            status_code=422,
            detail=f"Heard '{final_transcript}' — mention items & qty (e.g. '2 Milk aur 1 Bread').",
        )

    order_id = f"ORD_VB_{int(now.timestamp())}"
    total_amt = 0.0
    out_items: list[VoiceBillLineItem] = []

    for item, qty in matched_lines:
        unit_p = round(float(item.selling_price or (item.unit_cost * 1.15)), 2)
        line_tot = round(unit_p * qty, 2)
        total_amt += line_tot
        item.stock_qty = max(0, (item.stock_qty or 0) - qty)
        item.voice_out_qty = (item.voice_out_qty or 0) + qty
        item.sold_today = (item.sold_today or 0) + qty
        item.data_source = "voice_bill"
        item.last_synced_at = now

        db.add(
            Transaction(
                timestamp=now,
                amount=line_tot,
                customer_id=f"VB_{abs(hash(customer_name)) % 9000 + 1000}",
                item_sku=item.sku,
                item_name=item.name,
                quantity=qty,
                payment_mode="UDHAR" if is_udhar else "UPI",
                settled=not is_udhar,
                external_txn_id=f"{order_id}_{item.sku}",
                source="voice_bill",
            )
        )
        db.add(
            StockLedgerEvent(
                created_at=now,
                sku=item.sku,
                item_name=item.name,
                event_type="voice_bill_out",
                qty_delta=-qty,
                opening_snapshot=item.opening_qty or 0,
                parchi_snapshot=item.parchi_in_qty or 0,
                amount_inr=line_tot,
                source="voice_bill",
                raw_note=final_transcript[:200],
            )
        )
        out_items.append(
            VoiceBillLineItem(
                sku=item.sku,
                item_name=item.name,
                qty=qty,
                unit_price=unit_p,
                line_total=line_tot,
                remaining_stock=item.stock_qty,
            )
        )

    if is_udhar:
        items_desc = ", ".join(f"{l.qty}x {l.item_name}" for l in out_items)
        db.add(
            KhataEntry(
                created_at=now,
                customer_name=customer_name,
                customer_phone="9811100000",
                amount=round(total_amt, 2),
                direction="udhar",
                item_note=items_desc[:180],
                due_days=7,
                status="pending",
                raw_transcript=final_transcript,
            )
        )

    db.add(
        AuditLog(
            timestamp=now,
            action_type="voice_bill",
            masked_id=order_id,
            details=f"Voice Bill ({stt_provider}) {len(out_items)} SKUs = ₹{total_amt:,.0f} ({'Udhar' if is_udhar else 'Dynamic QR'}).",
            status="done",
            executed_by="merchant",
            proposed_action=final_transcript[:200],
            confirmed_action=f"₹{total_amt:,.0f}",
        )
    )
    db.commit()

    note_enc = urllib.parse.quote(f"Laxmi Kirana {order_id}")
    upi_uri = f"upi://pay?pa=laxmikirana@ptyes&pn=Laxmi%20Kirana&am={total_amt:.2f}&cu=INR&tr={order_id}&tn={note_enc}"

    return VoiceBillResponse(
        transcript=final_transcript,
        stt_provider=stt_provider,
        customer_name=customer_name,
        is_udhar=is_udhar,
        items=out_items,
        total_amount=round(total_amt, 2),
        order_id=order_id,
        dynamic_upi_uri=upi_uri,
        message=f"Billed {len(out_items)} items (₹{total_amt:,.0f}) — stock deducted.",
    )


@router.post("/stock/closing-count", response_model=ClosingCountResponse)
def sync_closing_count(
    payload: ClosingCountRequest,
    db: Session = Depends(get_db),
) -> ClosingCountResponse:
    """
    Ground-Truth Sync (9:30 PM Closing — 45 Seconds):
    Formula: Sold Today = Opening Stock + Parchi Inflow - Closing Count
    Updates InventoryItem + StockLedgerEvent(closing_count) for real next-day expiry alerts.
    """
    item = db.query(InventoryItem).filter(InventoryItem.sku == payload.sku).first()
    if item is None:
        raise HTTPException(status_code=404, detail="SKU not found")

    now = datetime.now()
    opening = int(item.opening_qty or 0)
    parchi_in = int(item.parchi_in_qty or 0)
    baseline_pool = opening + parchi_in
    if baseline_pool == 0:
        baseline_pool = max(item.stock_qty or 0, payload.closing_qty)
        opening = baseline_pool

    sold_today = max(0, baseline_pool - payload.closing_qty)
    item.stock_qty = payload.closing_qty
    item.sold_today = sold_today
    item.data_source = "closing_sync"
    item.last_synced_at = now

    db.add(
        StockLedgerEvent(
            created_at=now,
            sku=item.sku,
            item_name=item.name,
            event_type="closing_count",
            qty_delta=payload.closing_qty - baseline_pool,
            opening_snapshot=opening,
            parchi_snapshot=parchi_in,
            closing_snapshot=payload.closing_qty,
            sold_computed=sold_today,
            amount_inr=round(sold_today * float(item.selling_price or item.unit_cost), 2),
            source="closing_sync",
            raw_note=payload.note or f"9:30 PM closing count: {payload.closing_qty} left",
        )
    )
    db.add(
        AuditLog(
            timestamp=now,
            action_type="closing_count",
            masked_id=f"CLS-***-{item.sku[:5]}",
            details=f"9:30 PM Sync {item.name}: Open({opening})+Parchi({parchi_in})-Close({payload.closing_qty}) = {sold_today} sold.",
            status="done",
            executed_by="merchant",
            proposed_action=f"Closing count {payload.closing_qty}",
            confirmed_action=f"{sold_today} sold today",
        )
    )
    db.commit()

    formula = f"Opening ({opening}) + Parchi ({parchi_in}) − Closing ({payload.closing_qty}) = {sold_today} sold today"
    if payload.closing_qty > 0 and item.expiry_date and item.expiry_date <= now + timedelta(hours=36):
        risk_note = f"{payload.closing_qty} units left near expiry — ready for tomorrow 4 PM Happy-Hour!"
    elif payload.closing_qty == 0:
        risk_note = "Sold out! Reorder suggested for 6 AM."
    else:
        risk_note = f"{payload.closing_qty} units carried forward cleanly."

    return ClosingCountResponse(
        sku=item.sku,
        item_name=item.name,
        opening_qty=opening,
        parchi_in_qty=parchi_in,
        closing_qty=payload.closing_qty,
        sold_today=sold_today,
        formula_text=formula,
        expiry_risk_note=risk_note,
    )


@router.get("/stock/intelligence", response_model=StoreIntelligenceResponse)
def get_store_intelligence(db: Session = Depends(get_db)) -> StoreIntelligenceResponse:
    """Return real-time + multi-month/year What's Working vs Not Working intelligence."""
    data = AnalyticsService.get_performance_intelligence(db)
    return StoreIntelligenceResponse(**data)
