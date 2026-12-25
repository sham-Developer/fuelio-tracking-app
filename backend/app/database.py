import logging
from typing import Optional

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

from app.config import get_settings

logger = logging.getLogger(__name__)

_client: Optional[MongoClient] = None
_db: Optional[Database] = None


def connect_to_mongo() -> Database:
    """Create the MongoDB client and initialize indexes."""
    global _client, _db
    settings = get_settings()
    _client = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    _db = _client[settings.mongodb_db_name]
    ensure_indexes(_db)
    logger.info("Connected to MongoDB database: %s", settings.mongodb_db_name)
    return _db


def close_mongo_connection() -> None:
    """Close the MongoDB client connection."""
    global _client, _db
    if _client is not None:
        _client.close()
        _client = None
        _db = None
        logger.info("Closed MongoDB connection")


def get_database() -> Database:
    """Return the active database instance."""
    global _db
    if _db is None:
        return connect_to_mongo()
    return _db


def ensure_indexes(db: Database) -> None:
    """Create indexes for performance and uniqueness guarantees."""
    db.users.create_index([("email", ASCENDING)], unique=True, name="idx_users_email_unique")

    db.vehicles.create_index([("user_id", ASCENDING)], name="idx_vehicles_user_id")
    db.vehicles.create_index(
        [("user_id", ASCENDING), ("is_default", DESCENDING)],
        name="idx_vehicles_user_default",
    )

    db.fuel_entries.create_index(
        [("user_id", ASCENDING), ("vehicle_id", ASCENDING), ("refuel_date", DESCENDING)],
        name="idx_fuel_entries_user_vehicle_date",
    )
    db.fuel_entries.create_index(
        [("user_id", ASCENDING), ("vehicle_id", ASCENDING), ("odometer_km", ASCENDING)],
        name="idx_fuel_entries_user_vehicle_odo",
    )
    db.fuel_entries.create_index(
        [("user_id", ASCENDING), ("client_id", ASCENDING)],
        unique=True,
        sparse=True,
        name="idx_fuel_entries_user_client_id_unique",
    )

