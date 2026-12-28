import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from pydantic import BaseModel
from pymongo.errors import DuplicateKeyError

from app.database import get_database
from app.schemas import (
    FuelEntryCreate,
    FuelEntryResponse,
    FuelEntryUpdate,
    PaginatedFuelEntries,
    SyncFuelEntriesRequest,
    SyncFuelEntriesResponse,
)
from app.security import get_current_user
from app.services.mileage import get_mileage_unit, recalculate_vehicle_entries
from app.utils import serialize_fuel_entry, to_object_id, utc_now

router = APIRouter(prefix="/fuel-entries", tags=["Fuel Entries"])


def _compute_amounts(
    fuel_quantity: float,
    total_amount: Optional[float],
    price_per_litre: Optional[float],
) -> tuple[float, float]:
    if total_amount is None and price_per_litre is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either total_amount or price_per_litre must be provided",
        )
    if total_amount is not None and (price_per_litre is None or price_per_litre == 0):
        price_per_litre = round(total_amount / fuel_quantity, 2)
    elif price_per_litre is not None and (total_amount is None or total_amount == 0):
        total_amount = round(price_per_litre * fuel_quantity, 2)
    return round(float(total_amount), 2), round(float(price_per_litre), 2)


def _create_single_entry(
    db,
    user_id,
    payload: FuelEntryCreate,
    background_tasks: Optional[BackgroundTasks] = None,
) -> Dict[str, Any]:
    vehicle_oid = to_object_id(payload.vehicle_id, "vehicle_id")
    vehicle = db.vehicles.find_one({"_id": vehicle_oid, "user_id": user_id})
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    # Prevent duplicate offline sync entries
    if payload.client_id:
        existing = db.fuel_entries.find_one(
            {"user_id": user_id, "client_id": payload.client_id}
        )
        if existing:
            return serialize_fuel_entry(existing, vehicle["name"])

    total_amount, price_per_litre = _compute_amounts(
        payload.fuel_quantity, payload.total_amount, payload.price_per_litre
    )

    now = utc_now()
    doc = {
        "user_id": user_id,
        "vehicle_id": vehicle_oid,
        "client_id": payload.client_id,
        "refuel_date": payload.refuel_date,
        "odometer_km": float(payload.odometer_km),
        "fuel_quantity": float(payload.fuel_quantity),
        "price_per_litre": price_per_litre,
        "total_amount": total_amount,
        "is_full_tank": bool(payload.is_full_tank),
        "station_name": payload.station_name.strip() if payload.station_name else None,
        "notes": payload.notes.strip() if payload.notes else None,
        "distance_travelled_km": None,
        "mileage": None,
        "mileage_unit": get_mileage_unit(vehicle["fuel_type"]),
        "mileage_status": "not_available",
        "ocr_used": bool(payload.ocr_used),
        "created_at": now,
        "updated_at": now,
    }
    try:
        result = db.fuel_entries.insert_one(doc)
    except DuplicateKeyError:
        existing = db.fuel_entries.find_one(
            {"user_id": user_id, "client_id": payload.client_id}
        )
        if existing:
            return serialize_fuel_entry(existing, vehicle["name"])
        raise

    if background_tasks is not None:
        doc["_id"] = result.inserted_id
        background_tasks.add_task(
            recalculate_vehicle_entries, db, user_id, vehicle_oid, vehicle["fuel_type"]
        )
        return serialize_fuel_entry(doc, vehicle["name"])

    recalculate_vehicle_entries(db, user_id, vehicle_oid, vehicle["fuel_type"])
    saved = db.fuel_entries.find_one({"_id": result.inserted_id})
    return serialize_fuel_entry(saved, vehicle["name"])


@router.get("", response_model=PaginatedFuelEntries)
def list_fuel_entries(
    vehicle_id: Optional[str] = Query(default=None),
    start_date: Optional[datetime] = Query(default=None),
    end_date: Optional[datetime] = Query(default=None),
    sort: Literal["newest", "oldest"] = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    user_id = current_user["_id"]
    db.fuel_entries.update_many(
        {"user_id": user_id, "mileage_status": "Pending"},
        {"$set": {"mileage_status": "not_available"}},
    )
    query: Dict[str, Any] = {"user_id": user_id}

    if vehicle_id:
        query["vehicle_id"] = to_object_id(vehicle_id, "vehicle_id")
    if start_date or end_date:
        date_filter: Dict[str, Any] = {}
        if start_date:
            date_filter["$gte"] = start_date
        if end_date:
            date_filter["$lte"] = end_date
        query["refuel_date"] = date_filter

    sort_dir = -1 if sort == "newest" else 1
    total = db.fuel_entries.count_documents(query)
    skip = (page - 1) * page_size
    docs = list(
        db.fuel_entries.find(query)
        .sort([("refuel_date", sort_dir), ("odometer_km", sort_dir)])
        .skip(skip)
        .limit(page_size)
    )

    vehicle_map = {
        v["_id"]: v["name"]
        for v in db.vehicles.find({"user_id": user_id}, {"name": 1})
    }

    return {
        "items": [serialize_fuel_entry(d, vehicle_map.get(d["vehicle_id"])) for d in docs],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": math.ceil(total / page_size) if total > 0 else 1,
    }


@router.post("", response_model=FuelEntryResponse, status_code=status.HTTP_201_CREATED)
def create_fuel_entry(
    payload: FuelEntryCreate,
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    return _create_single_entry(db, current_user["_id"], payload, background_tasks)


@router.post("/sync", response_model=SyncFuelEntriesResponse)
def sync_fuel_entries(
    payload: SyncFuelEntriesRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Bulk sync offline-created fuel entries while preventing duplicates by client_id."""
    db = get_database()
    user_id = current_user["_id"]
    synced: List[Dict[str, Any]] = []
    skipped = 0
    errors: List[str] = []

    for entry in payload.entries:
        try:
            if entry.client_id and db.fuel_entries.find_one(
                {"user_id": user_id, "client_id": entry.client_id}
            ):
                skipped += 1
                continue
            saved = _create_single_entry(db, user_id, entry)
            synced.append(saved)
        except Exception as exc:
            errors.append(f"{entry.client_id or 'unknown'}: {str(exc)}")

    return {"synced": synced, "skipped_duplicates": skipped, "errors": errors}


class BatchDeleteRequest(BaseModel):
    ids: List[str]


@router.post("/batch", response_model=SyncFuelEntriesResponse)
def batch_create_fuel_entries(
    payload: SyncFuelEntriesRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Bulk import fuel entries using a single insert_many for speed."""
    if not payload.entries:
        return {"synced": [], "skipped_duplicates": 0, "errors": []}

    db = get_database()
    user_id = current_user["_id"]
    vehicle_id = payload.entries[0].vehicle_id
    vehicle_oid = to_object_id(vehicle_id)
    vehicle = db.vehicles.find_one({"_id": vehicle_oid, "user_id": user_id})
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")

    db.fuel_entries.update_many(
        {"user_id": user_id, "vehicle_id": vehicle_id},
        {"$set": {"vehicle_id": vehicle_oid}},
    )
    existing_docs = list(
        db.fuel_entries.find({"user_id": user_id, "vehicle_id": vehicle_oid}).sort(
            [("refuel_date", -1), ("odometer_km", -1)]
        )
    )
    existing_keys = {
        (
            d["refuel_date"].strftime("%Y-%m-%d"),
            float(d["odometer_km"]),
            float(d["fuel_quantity"]),
            float(d["total_amount"]),
        )
        for d in existing_docs
        if d.get("refuel_date")
    }

    now = datetime.now(timezone.utc)
    docs_to_insert: List[Dict[str, Any]] = []
    skipped = 0
    max_odo = float(vehicle.get("current_odometer_km") or 0.0)
    prev_odo = max((float(d["odometer_km"]) for d in existing_docs if d.get("odometer_km")), default=0.0)

    for entry in payload.entries:
        key = (
            entry.refuel_date.strftime("%Y-%m-%d"),
            float(entry.odometer_km),
            float(entry.fuel_quantity),
            float(entry.total_amount or 0.0),
        )
        if key in existing_keys:
            skipped += 1
            continue
        existing_keys.add(key)

        ppl = entry.price_per_litre
        if (ppl is None or ppl <= 0) and entry.total_amount and entry.fuel_quantity > 0:
            ppl = round(entry.total_amount / entry.fuel_quantity, 2)
        tot = entry.total_amount
        if (tot is None or tot <= 0) and ppl and entry.fuel_quantity > 0:
            tot = round(ppl * entry.fuel_quantity, 2)

        curr_odo = float(entry.odometer_km)
        if curr_odo > max_odo:
            max_odo = curr_odo

        mileage_val = None
        mileage_status = "not_available"
        distance_km = 0.0
        if prev_odo > 0 and curr_odo > prev_odo and entry.fuel_quantity > 0:
            distance_km = round(curr_odo - prev_odo, 2)
            calc = round(distance_km / float(entry.fuel_quantity), 2)
            if 5 <= calc <= 120:
                mileage_val = calc
                mileage_status = "verified"
        if curr_odo > 0:
            prev_odo = curr_odo

        doc: Dict[str, Any] = {
            "user_id": user_id,
            "vehicle_id": vehicle_oid,
            "vehicle_name": vehicle.get("name"),
            "client_id": entry.client_id or str(uuid4()),
            "refuel_date": entry.refuel_date,
            "odometer_km": curr_odo,
            "fuel_quantity": float(entry.fuel_quantity),
            "price_per_litre": float(ppl or 0.0),
            "total_amount": float(tot or 0.0),
            "is_full_tank": entry.is_full_tank,
            "station_name": entry.station_name,
            "notes": entry.notes,
            "ocr_used": entry.ocr_used,
            "mileage": mileage_val,
            "distance_travelled_km": distance_km,
            "mileage_unit": "km/l",
            "mileage_status": mileage_status,
            "created_at": now,
            "updated_at": now,
        }

        docs_to_insert.append(doc)

    synced: List[Dict[str, Any]] = []
    if docs_to_insert:
        res = db.fuel_entries.insert_many(docs_to_insert)
        for doc, oid in zip(docs_to_insert, res.inserted_ids):
            doc["_id"] = oid
            synced.append(serialize_fuel_entry(doc))
        db.vehicles.update_one(
            {"_id": vehicle_oid},
            {"$set": {"current_odometer_km": max_odo, "updated_at": now}},
        )

    return {"synced": synced, "skipped_duplicates": skipped, "errors": []}


@router.post("/batch-delete")
def batch_delete_fuel_entries(
    payload: BatchDeleteRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Bulk delete fuel entries by IDs in a single request."""
    db = get_database()
    user_id = current_user["_id"]
    object_ids = [to_object_id(eid) for eid in payload.ids if eid]
    if not object_ids:
        return {"deleted_count": 0}

    result = db.fuel_entries.delete_many(
        {"_id": {"$in": object_ids}, "user_id": user_id}
    )
    return {"deleted_count": result.deleted_count}


@router.get("/{entry_id}", response_model=FuelEntryResponse)
def get_fuel_entry(
    entry_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(entry_id, "entry_id")
    doc = db.fuel_entries.find_one({"_id": oid, "user_id": current_user["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fuel entry not found")
    vehicle = db.vehicles.find_one({"_id": doc["vehicle_id"]}, {"name": 1})
    return serialize_fuel_entry(doc, vehicle["name"] if vehicle else None)


@router.put("/{entry_id}", response_model=FuelEntryResponse)
def update_fuel_entry(
    entry_id: str,
    payload: FuelEntryUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(entry_id, "entry_id")
    user_id = current_user["_id"]
    doc = db.fuel_entries.find_one({"_id": oid, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fuel entry not found")

    old_vehicle_id = doc["vehicle_id"]
    updates = payload.model_dump(exclude_unset=True)

    if "vehicle_id" in updates and updates["vehicle_id"] is not None:
        new_vehicle_oid = to_object_id(updates["vehicle_id"], "vehicle_id")
        new_vehicle = db.vehicles.find_one({"_id": new_vehicle_oid, "user_id": user_id})
        if not new_vehicle:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
        updates["vehicle_id"] = new_vehicle_oid
    else:
        new_vehicle_oid = old_vehicle_id
        new_vehicle = db.vehicles.find_one({"_id": old_vehicle_id, "user_id": user_id})

    qty = float(updates.get("fuel_quantity", doc["fuel_quantity"]))
    total_amt = updates.get("total_amount", doc["total_amount"])
    ppl = updates.get("price_per_litre", doc["price_per_litre"])
    total_amt, ppl = _compute_amounts(qty, total_amt, ppl)
    updates["fuel_quantity"] = qty
    updates["total_amount"] = total_amt
    updates["price_per_litre"] = ppl
    updates["updated_at"] = utc_now()

    db.fuel_entries.update_one({"_id": oid, "user_id": user_id}, {"$set": updates})

    if new_vehicle:
        recalculate_vehicle_entries(db, user_id, new_vehicle_oid, new_vehicle["fuel_type"])
    if old_vehicle_id != new_vehicle_oid:
        old_vehicle = db.vehicles.find_one({"_id": old_vehicle_id, "user_id": user_id})
        if old_vehicle:
            recalculate_vehicle_entries(db, user_id, old_vehicle_id, old_vehicle["fuel_type"])

    updated = db.fuel_entries.find_one({"_id": oid, "user_id": user_id})
    return serialize_fuel_entry(updated, new_vehicle["name"] if new_vehicle else None)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fuel_entry(
    entry_id: str,
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(entry_id, "entry_id")
    user_id = current_user["_id"]
    doc = db.fuel_entries.find_one({"_id": oid, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fuel entry not found")

    vehicle_id = doc["vehicle_id"]
    db.fuel_entries.delete_one({"_id": oid, "user_id": user_id})

    vehicle = db.vehicles.find_one({"_id": vehicle_id, "user_id": user_id})
    if vehicle:
        background_tasks.add_task(
            recalculate_vehicle_entries, db, user_id, vehicle_id, vehicle["fuel_type"]
        )

