"""Unit tests for mileage calculation and unit selection."""
from datetime import datetime, timezone
from bson import ObjectId

from app.services.mileage import get_mileage_unit, recalculate_vehicle_entries


class FakeCursor(list):
    def sort(self, keys):
        def key_fn(doc):
            return tuple(doc.get(k) for k, _ in keys)
        return FakeCursor(sorted(self, key=key_fn))


class FakeCollection:
    def __init__(self, docs=None):
        self.docs = docs or []

    def find(self, query):
        results = [
            d for d in self.docs
            if all(d.get(k) == v for k, v in query.items())
        ]
        return FakeCursor(results)

    def find_one(self, query):
        for d in self.docs:
            if all(d.get(k) == v for k, v in query.items()):
                return d
        return None

    def update_one(self, query, update):
        doc = self.find_one(query)
        if doc and "$set" in update:
            doc.update(update["$set"])


class FakeDB:
    def __init__(self, vehicles, fuel_entries):
        self.vehicles = FakeCollection(vehicles)
        self.fuel_entries = FakeCollection(fuel_entries)


def test_get_mileage_unit():
    assert get_mileage_unit("Petrol") == "km/L"
    assert get_mileage_unit("Diesel") == "km/L"
    assert get_mileage_unit("CNG") == "km/kg"
    assert get_mileage_unit("Electric") == "km/kWh"


def test_full_to_full_mileage_calculation():
    user_id = ObjectId()
    vehicle_id = ObjectId()
    v = {"_id": vehicle_id, "user_id": user_id, "current_odometer_km": 1000.0}
    e1 = {
        "_id": ObjectId(),
        "user_id": user_id,
        "vehicle_id": vehicle_id,
        "refuel_date": datetime(2026, 1, 1, tzinfo=timezone.utc),
        "odometer_km": 1000.0,
        "fuel_quantity": 10.0,
        "is_full_tank": True,
        "created_at": datetime(2026, 1, 1, tzinfo=timezone.utc),
    }
    e2 = {
        "_id": ObjectId(),
        "user_id": user_id,
        "vehicle_id": vehicle_id,
        "refuel_date": datetime(2026, 1, 10, tzinfo=timezone.utc),
        "odometer_km": 1400.0,
        "fuel_quantity": 10.0,
        "is_full_tank": True,
        "created_at": datetime(2026, 1, 10, tzinfo=timezone.utc),
    }
    e3_dup = {
        "_id": ObjectId(),
        "user_id": user_id,
        "vehicle_id": vehicle_id,
        "refuel_date": datetime(2026, 1, 12, tzinfo=timezone.utc),
        "odometer_km": 1400.0,
        "fuel_quantity": 5.0,
        "is_full_tank": True,
        "created_at": datetime(2026, 1, 12, tzinfo=timezone.utc),
    }
    db = FakeDB([v], [e1, e2, e3_dup])
    recalculate_vehicle_entries(db, user_id, vehicle_id, "Petrol")

    assert e1["mileage_status"] == "not_available"
    assert e2["distance_travelled_km"] == 400.0
    assert e2["mileage"] == 40.0
    assert e2["mileage_status"] == "verified"
    assert e3_dup["mileage"] is None
    assert e3_dup["mileage_status"] == "not_available"
    assert v["current_odometer_km"] == 1400.0

