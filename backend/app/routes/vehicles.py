from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import get_database
from app.schemas import (
    VehicleCreate,
    VehicleResponse,
    VehicleStatsResponse,
    VehicleUpdate,
)
from app.security import get_current_user
from app.services.mileage import get_mileage_unit, recalculate_vehicle_entries
from app.utils import serialize_vehicle, to_object_id, utc_now

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


@router.get("", response_model=List[VehicleResponse])
def list_vehicles(current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_database()
    docs = list(
        db.vehicles.find({"user_id": current_user["_id"]}).sort(
            [("is_default", -1), ("created_at", -1)]
        )
    )
    return [serialize_vehicle(d) for d in docs]


@router.post("", response_model=VehicleResponse, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    user_id = current_user["_id"]

    existing_count = db.vehicles.count_documents({"user_id": user_id})
    is_default = payload.is_default or existing_count == 0

    if is_default:
        db.vehicles.update_many({"user_id": user_id}, {"$set": {"is_default": False}})

    now = utc_now()
    doc = {
        "user_id": user_id,
        "name": payload.name.strip(),
        "registration_number": payload.registration_number.strip().upper(),
        "vehicle_type": payload.vehicle_type,
        "fuel_type": payload.fuel_type,
        "brand": payload.brand.strip(),
        "model": payload.model.strip(),
        "current_odometer_km": float(payload.current_odometer_km),
        "purchase_date": payload.purchase_date,
        "is_default": is_default,
        "created_at": now,
        "updated_at": now,
    }
    result = db.vehicles.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_vehicle(doc)


@router.get("/{vehicle_id}", response_model=VehicleResponse)
def get_vehicle(
    vehicle_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(vehicle_id, "vehicle_id")
    doc = db.vehicles.find_one({"_id": oid, "user_id": current_user["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    return serialize_vehicle(doc)


@router.put("/{vehicle_id}", response_model=VehicleResponse)
def update_vehicle(
    vehicle_id: str,
    payload: VehicleUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(vehicle_id, "vehicle_id")
    user_id = current_user["_id"]
    doc = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    updates = payload.model_dump(exclude_unset=True)
    if "registration_number" in updates and updates["registration_number"] is not None:
        updates["registration_number"] = updates["registration_number"].strip().upper()
    if "name" in updates and updates["name"] is not None:
        updates["name"] = updates["name"].strip()
    if "brand" in updates and updates["brand"] is not None:
        updates["brand"] = updates["brand"].strip()
    if "model" in updates and updates["model"] is not None:
        updates["model"] = updates["model"].strip()

    if updates.get("is_default") is True:
        db.vehicles.update_many(
            {"user_id": user_id, "_id": {"$ne": oid}},
            {"$set": {"is_default": False}},
        )

    fuel_type_changed = "fuel_type" in updates and updates["fuel_type"] != doc["fuel_type"]
    updates["updated_at"] = utc_now()
    db.vehicles.update_one({"_id": oid, "user_id": user_id}, {"$set": updates})

    updated = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    if fuel_type_changed:
        recalculate_vehicle_entries(db, user_id, oid, updated["fuel_type"])

    return serialize_vehicle(updated)


@router.post("/{vehicle_id}/default", response_model=VehicleResponse)
def set_default_vehicle(
    vehicle_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(vehicle_id, "vehicle_id")
    user_id = current_user["_id"]
    doc = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    db.vehicles.update_many({"user_id": user_id}, {"$set": {"is_default": False}})
    db.vehicles.update_one(
        {"_id": oid, "user_id": user_id},
        {"$set": {"is_default": True, "updated_at": utc_now()}},
    )
    updated = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    return serialize_vehicle(updated)


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(vehicle_id, "vehicle_id")
    user_id = current_user["_id"]
    doc = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    db.fuel_entries.delete_many({"user_id": user_id, "vehicle_id": oid})
    db.vehicles.delete_one({"_id": oid, "user_id": user_id})

    # If the deleted vehicle was default, promote another one
    if doc.get("is_default"):
        next_vehicle = db.vehicles.find_one({"user_id": user_id}, sort=[("created_at", -1)])
        if next_vehicle:
            db.vehicles.update_one(
                {"_id": next_vehicle["_id"]}, {"$set": {"is_default": True}}
            )


@router.get("/{vehicle_id}/stats", response_model=VehicleStatsResponse)
def get_vehicle_stats(
    vehicle_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    oid = to_object_id(vehicle_id, "vehicle_id")
    user_id = current_user["_id"]
    vehicle = db.vehicles.find_one({"_id": oid, "user_id": user_id})
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    entries = list(
        db.fuel_entries.find({"user_id": user_id, "vehicle_id": oid}).sort("refuel_date", -1)
    )
    total_expense = round(sum(float(e["total_amount"]) for e in entries), 2)
    total_fuel = round(sum(float(e["fuel_quantity"]) for e in entries), 2)
    total_distance = round(
        sum(float(e["distance_travelled_km"]) for e in entries if e.get("distance_travelled_km")),
        2,
    )
    verified_mileages = [
        float(e["mileage"])
        for e in entries
        if e.get("mileage") is not None and e.get("mileage_status") == "verified"
    ]
    all_mileages = [float(e["mileage"]) for e in entries if e.get("mileage") is not None]
    mileage_pool = verified_mileages if verified_mileages else all_mileages
    avg_mileage = round(sum(mileage_pool) / len(mileage_pool), 2) if mileage_pool else None

    return {
        "vehicle_id": str(oid),
        "total_expense": total_expense,
        "total_fuel": total_fuel,
        "total_distance_km": total_distance,
        "average_mileage": avg_mileage,
        "mileage_unit": get_mileage_unit(vehicle["fuel_type"]),
        "entry_count": len(entries),
        "last_refuel_date": entries[0]["refuel_date"] if entries else None,
    }

