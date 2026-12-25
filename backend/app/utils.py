from datetime import datetime, timezone
from typing import Any, Dict

from bson import ObjectId
from fastapi import HTTPException, status


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def to_object_id(value: str, field_name: str = "id") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name}",
        )
    return ObjectId(value)


def serialize_user(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "email": doc["email"],
        "currency": doc.get("currency", "INR"),
        "distance_unit": doc.get("distance_unit", "km"),
        "created_at": doc["created_at"],
    }


def serialize_vehicle(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "user_id": str(doc["user_id"]),
        "name": doc["name"],
        "registration_number": doc["registration_number"],
        "vehicle_type": doc["vehicle_type"],
        "fuel_type": doc["fuel_type"],
        "brand": doc["brand"],
        "model": doc["model"],
        "current_odometer_km": float(doc.get("current_odometer_km", 0)),
        "purchase_date": doc.get("purchase_date"),
        "is_default": bool(doc.get("is_default", False)),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


def serialize_fuel_entry(doc: Dict[str, Any], vehicle_name: str | None = None) -> Dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "user_id": str(doc["user_id"]),
        "vehicle_id": str(doc["vehicle_id"]),
        "vehicle_name": vehicle_name or doc.get("vehicle_name"),
        "client_id": doc.get("client_id"),
        "refuel_date": doc["refuel_date"],
        "odometer_km": float(doc["odometer_km"]),
        "fuel_quantity": float(doc["fuel_quantity"]),
        "price_per_litre": float(doc["price_per_litre"]),
        "total_amount": float(doc["total_amount"]),
        "is_full_tank": bool(doc.get("is_full_tank", True)),
        "station_name": doc.get("station_name"),
        "notes": doc.get("notes"),
        "distance_travelled_km": doc.get("distance_travelled_km"),
        "mileage": doc.get("mileage"),
        "mileage_unit": doc.get("mileage_unit", "km/L"),
        "mileage_status": doc.get("mileage_status", "not_available"),
        "ocr_used": bool(doc.get("ocr_used", False)),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }

