from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query

from app.database import get_database
from app.security import get_current_user
from app.utils import serialize_fuel_entry, to_object_id

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard(
    vehicle_id: Optional[str] = Query(default=None),
    start_date: Optional[datetime] = Query(default=None),
    end_date: Optional[datetime] = Query(default=None),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    user_id = current_user["_id"]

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

    entries = list(db.fuel_entries.find(query).sort("refuel_date", -1))

    now = datetime.now(timezone.utc)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    total_expenses = round(sum(float(e["total_amount"]) for e in entries), 2)
    total_fuel = round(sum(float(e["fuel_quantity"]) for e in entries), 2)
    distance_travelled = round(
        sum(
            float(e.get("distance_travelled_km") or e.get("distance_km") or 0)
            for e in entries
            if e.get("distance_travelled_km") or e.get("distance_km")
        ),
        2,
    )

    verified_mileages = [
        float(e["mileage"])
        for e in entries
        if e.get("mileage") is not None and e.get("mileage_status") == "verified"
    ]
    all_mileages = [float(e["mileage"]) for e in entries if e.get("mileage") is not None]
    pool = verified_mileages if verified_mileages else all_mileages
    avg_mileage = round(sum(pool) / len(pool), 2) if pool else None

    current_month_entries = [
        e
        for e in entries
        if isinstance(e.get("refuel_date"), datetime)
        and (
            e["refuel_date"]
            if e["refuel_date"].tzinfo is not None
            else e["refuel_date"].replace(tzinfo=timezone.utc)
        )
        >= month_start
    ]
    current_month_expense = round(
        sum(float(e["total_amount"]) for e in current_month_entries),
        2,
    )
    current_month_fuel = round(
        sum(float(e["fuel_quantity"]) for e in current_month_entries),
        2,
    )
    current_month_distance = round(
        sum(
            float(e.get("distance_travelled_km") or e.get("distance_km") or 0)
            for e in current_month_entries
            if e.get("distance_travelled_km") or e.get("distance_km")
        ),
        2,
    )
    cm_mileages = [
        float(e["mileage"])
        for e in current_month_entries
        if e.get("mileage") and float(e["mileage"]) > 0
    ]
    current_month_avg_mileage = (
        round(sum(cm_mileages) / len(cm_mileages), 2) if cm_mileages else None
    )

    vehicle_map = {
        v["_id"]: v["name"]
        for v in db.vehicles.find({"user_id": user_id}, {"name": 1})
    }

    # Monthly trend (last 6 months found in records)
    monthly_totals: Dict[str, Dict[str, Any]] = {}
    for e in entries:
        dt = e["refuel_date"]
        key = dt.strftime("%Y-%m")
        if key not in monthly_totals:
            monthly_totals[key] = {
                "month": key,
                "label": dt.strftime("%b"),
                "expense": 0.0,
                "fuel": 0.0,
                "mileages": [],
            }
        monthly_totals[key]["expense"] += float(e["total_amount"])
        monthly_totals[key]["fuel"] += float(e["fuel_quantity"])
        if e.get("mileage") is not None:
            monthly_totals[key]["mileages"].append(float(e["mileage"]))

    monthly_trend = []
    for key in sorted(monthly_totals.keys())[-6:]:
        bucket = monthly_totals[key]
        m_list = bucket["mileages"]
        monthly_trend.append(
            {
                "month": bucket["month"],
                "label": bucket["label"],
                "expense": round(bucket["expense"], 2),
                "fuel": round(bucket["fuel"], 2),
                "avg_mileage": round(sum(m_list) / len(m_list), 2) if m_list else None,
            }
        )

    recent_entries = [
        serialize_fuel_entry(e, vehicle_map.get(e["vehicle_id"])) for e in entries[:5]
    ]

    return {
        "total_expenses": total_expenses,
        "total_fuel": total_fuel,
        "distance_travelled_km": distance_travelled,
        "average_mileage": avg_mileage,
        "entry_count": len(entries),
        "current_month_expense": current_month_expense,
        "current_month_fuel": current_month_fuel,
        "current_month_distance_km": current_month_distance,
        "current_month_avg_mileage": current_month_avg_mileage,
        "current_month_entry_count": len(current_month_entries),
        "monthly_trend": monthly_trend,
        "recent_entries": recent_entries,
    }

