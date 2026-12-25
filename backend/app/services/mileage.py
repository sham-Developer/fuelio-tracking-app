"""Mileage calculation service using consistent full-to-full methodology.

Rules:
- Entries for a vehicle are sorted chronologically by (refuel_date ASC, odometer_km ASC, created_at ASC).
- Duplicate, negative, or out-of-order odometer readings never produce a mileage value.
- Fuel-based vehicles use km/L (or km/kg for CNG).
- Electric vehicles use km/kWh.
- Verified mileage requires consecutive full-tank entries; otherwise intermediate partial fills
  are accumulated until the next full tank (verified) or flagged as estimated.
"""

from typing import Optional

from bson import ObjectId
from pymongo.database import Database


def get_mileage_unit(fuel_type: str) -> str:
    if fuel_type == "Electric":
        return "km/kWh"
    if fuel_type == "CNG":
        return "km/kg"
    return "km/L"


def recalculate_vehicle_entries(
    db: Database,
    user_id: ObjectId,
    vehicle_id: ObjectId,
    fuel_type: str = "Petrol",
) -> None:
    """Recompute distance_travelled_km, mileage, and mileage_status for a vehicle."""
    unit = get_mileage_unit(fuel_type)
    entries = list(
        db.fuel_entries.find({"user_id": user_id, "vehicle_id": vehicle_id}).sort(
            [("refuel_date", 1), ("odometer_km", 1), ("created_at", 1)]
        )
    )

    if not entries:
        return

    prev_valid_odo: Optional[float] = None
    last_full_tank_odo: Optional[float] = None
    fuel_since_last_full: float = 0.0
    max_odo: float = 0.0

    for entry in entries:
        odo = float(entry["odometer_km"])
        qty = float(entry["fuel_quantity"])
        is_full = bool(entry.get("is_full_tank", True))

        if odo > max_odo:
            max_odo = odo

        distance: Optional[float] = None
        mileage: Optional[float] = None
        status = "not_available"

        if prev_valid_odo is None:
            # First recorded entry establishes baseline odometer
            prev_valid_odo = odo
            if is_full:
                last_full_tank_odo = odo
                fuel_since_last_full = 0.0
            else:
                fuel_since_last_full = qty
        elif odo <= prev_valid_odo:
            # Invalid, duplicate, or out-of-order odometer reading
            distance = None
            mileage = None
            status = "not_available"
        else:
            distance = round(odo - prev_valid_odo, 2)
            prev_valid_odo = odo

            if is_full and last_full_tank_odo is not None:
                total_fuel_for_span = fuel_since_last_full + qty
                span_distance = odo - last_full_tank_odo
                if total_fuel_for_span > 0 and span_distance > 0:
                    mileage = round(span_distance / total_fuel_for_span, 2)
                    status = "verified"
                last_full_tank_odo = odo
                fuel_since_last_full = 0.0
            elif is_full and last_full_tank_odo is None:
                # First full tank after partial entries
                last_full_tank_odo = odo
                fuel_since_last_full = 0.0
                if qty > 0 and distance > 0:
                    mileage = round(distance / qty, 2)
                    status = "estimated"
            else:
                # Partial fill: accumulate fuel for next full-to-full verification
                fuel_since_last_full += qty
                if qty > 0 and distance > 0:
                    mileage = round(distance / qty, 2)
                    status = "estimated"

        db.fuel_entries.update_one(
            {"_id": entry["_id"]},
            {
                "$set": {
                    "distance_travelled_km": distance,
                    "mileage": mileage,
                    "mileage_unit": unit,
                    "mileage_status": status,
                }
            },
        )

    # Keep vehicle's current odometer synced with the highest recorded reading
    vehicle = db.vehicles.find_one({"_id": vehicle_id, "user_id": user_id})
    if vehicle and max_odo > float(vehicle.get("current_odometer_km", 0)):
        db.vehicles.update_one(
            {"_id": vehicle_id},
            {"$set": {"current_odometer_km": max_odo}},
        )

