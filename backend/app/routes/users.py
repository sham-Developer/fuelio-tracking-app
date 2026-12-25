from typing import Any, Dict

from fastapi import APIRouter, Depends

from app.database import get_database
from app.schemas import UserResponse, UserUpdate
from app.security import get_current_user
from app.utils import serialize_user, utc_now

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserResponse)
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return serialize_user(current_user)


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: UserUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_database()
    updates: Dict[str, Any] = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.currency is not None:
        updates["currency"] = payload.currency.upper()
    if payload.distance_unit is not None:
        updates["distance_unit"] = payload.distance_unit

    if updates:
        updates["updated_at"] = utc_now()
        db.users.update_one({"_id": current_user["_id"]}, {"$set": updates})

    updated = db.users.find_one({"_id": current_user["_id"]})
    return serialize_user(updated)

