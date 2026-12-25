from fastapi import APIRouter, HTTPException, status
from pymongo.errors import DuplicateKeyError

from app.database import get_database
from app.schemas import AuthResponse, UserLogin, UserRegister
from app.security import create_access_token, hash_password, verify_password
from app.utils import serialize_user, utc_now

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister):
    db = get_database()
    email = payload.email.lower().strip()

    if db.users.find_one({"email": email}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    now = utc_now()
    user_doc = {
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "currency": payload.currency.upper(),
        "distance_unit": "km",
        "created_at": now,
        "updated_at": now,
    }

    try:
        result = db.users.insert_one(user_doc)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from exc

    user_doc["_id"] = result.inserted_id
    token = create_access_token(str(result.inserted_id), {"email": email})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user_doc)}


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin):
    db = get_database()
    email = payload.email.lower().strip()
    user = db.users.find_one({"email": email})

    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(str(user["_id"]), {"email": email})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}

