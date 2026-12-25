from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query

from app.database import get_database
from app.security import get_current_user
from app.utils import to_object_id

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/summary")
def get_reports_summary(
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    vehicle_id: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    user_id = current_user["_id"]

    query: Dict[str, Any] = {"user_id": user_id}
    if vehicle_id:
        query["vehicle_id"] = to_object_id(vehicle_id, "vehicle_id")

    entries = list(db.fuel_entries.find(query).sort("refuel_date", 1))
    vehicles = {
        v["_id"]: v for v in db.vehicles.find({"user_id": user_id})
    }

    monthly_map: Dict[str, Dict[str, Any]] = {}
    yearly_map: Dict[int, Dict[str, Any]] = {}
    vehicle_map: Dict[str, Dict[str, Any]] = {}
    mileage_history = []
    total_distance = 0.0
    total_expense = 0.0
    total_fuel = 0.0

    for e in entries:
        dt = e["refuel_date"]
        if year and dt.year != year:
            continue

        amt = float(e["total_amount"])
        qty = float(e["fuel_quantity"])
        dist = float(e.get("distance_travelled_km") or 0)

        total_expense += amt
        total_fuel += qty
        total_distance += dist

        m_key = dt.strftime("%Y-%m")
        if m_key not in monthly_map:
            monthly_map[m_key] = {
                "month": m_key,
                "label": dt.strftime("%b %Y"),
                "expense": 0.0,
                "fuel": 0.0,
                "distance_km": 0.0,
                "entries": 0,
            }
        monthly_map[m_key]["expense"] += amt
        monthly_map[m_key]["fuel"] += qty
        monthly_map[m_key]["distance_km"] += dist
        monthly_map[m_key]["entries"] += 1

        y_key = dt.year
        if y_key not in yearly_map:
            yearly_map[y_key] = {
                "year": y_key,
                "expense": 0.0,
                "fuel": 0.0,
                "distance_km": 0.0,
                "entries": 0,
            }
        yearly_map[y_key]["expense"] += amt
        yearly_map[y_key]["fuel"] += qty
        yearly_map[y_key]["distance_km"] += dist
        yearly_map[y_key]["entries"] += 1

        vid = str(e["vehicle_id"])
        vdoc = vehicles.get(e["vehicle_id"])
        vname = vdoc["name"] if vdoc else "Unknown"
        if vid not in vehicle_map:
            vehicle_map[vid] = {
                "vehicle_id": vid,
                "vehicle_name": vname,
                "expense": 0.0,
                "fuel": 0.0,
                "distance_km": 0.0,
                "entries": 0,
                "mileages": [],
            }
        vehicle_map[vid]["expense"] += amt
        vehicle_map[vid]["fuel"] += qty
        vehicle_map[vid]["distance_km"] += dist
        vehicle_map[vid]["entries"] += 1
        if e.get("mileage") is not None:
            vehicle_map[vid]["mileages"].append(float(e["mileage"]))
            mileage_history.append(
                {
                    "date": dt.isoformat(),
                    "vehicle_name": vname,
                    "mileage": float(e["mileage"]),
                    "mileage_status": e.get("mileage_status", "estimated"),
                }
            )

    monthly = [
        {
            **v,
            "expense": round(v["expense"], 2),
            "fuel": round(v["fuel"], 2),
            "distance_km": round(v["distance_km"], 2),
        }
        for _, v in sorted(monthly_map.items())
    ]
    yearly = [
        {
            **v,
            "expense": round(v["expense"], 2),
            "fuel": round(v["fuel"], 2),
            "distance_km": round(v["distance_km"], 2),
        }
        for _, v in sorted(yearly_map.items())
    ]
    by_vehicle = [
        {
            "vehicle_id": v["vehicle_id"],
            "vehicle_name": v["vehicle_name"],
            "expense": round(v["expense"], 2),
            "fuel": round(v["fuel"], 2),
            "distance_km": round(v["distance_km"], 2),
            "entries": v["entries"],
            "avg_mileage": round(sum(v["mileages"]) / len(v["mileages"]), 2)
            if v["mileages"]
            else None,
        }
        for v in vehicle_map.values()
    ]

    return {
        "total_expense": round(total_expense, 2),
        "total_fuel": round(total_fuel, 2),
        "total_distance_km": round(total_distance, 2),
        "monthly": monthly,
        "yearly": yearly,
        "by_vehicle": by_vehicle,
        "mileage_history": mileage_history[-20:],
    }

