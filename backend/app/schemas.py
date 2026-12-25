from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field

VehicleType = Literal["Bike", "Scooter", "Car", "Other"]
FuelType = Literal["Petrol", "Diesel", "CNG", "Electric"]
MileageStatus = Literal["verified", "estimated", "not_available"]


# ---------- Auth & User ----------
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    currency: str = Field(default="INR", max_length=8)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    currency: Optional[str] = Field(default=None, max_length=8)
    distance_unit: Optional[Literal["km", "mi"]] = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    currency: str = "INR"
    distance_unit: str = "km"
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------- Vehicles ----------
class VehicleCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    registration_number: str = Field(..., min_length=2, max_length=32)
    vehicle_type: VehicleType
    fuel_type: FuelType
    brand: str = Field(..., min_length=1, max_length=60)
    model: str = Field(..., min_length=1, max_length=60)
    current_odometer_km: float = Field(..., ge=0)
    purchase_date: Optional[str] = None
    is_default: bool = False


class VehicleUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    registration_number: Optional[str] = Field(default=None, min_length=2, max_length=32)
    vehicle_type: Optional[VehicleType] = None
    fuel_type: Optional[FuelType] = None
    brand: Optional[str] = Field(default=None, min_length=1, max_length=60)
    model: Optional[str] = Field(default=None, min_length=1, max_length=60)
    current_odometer_km: Optional[float] = Field(default=None, ge=0)
    purchase_date: Optional[str] = None
    is_default: Optional[bool] = None


class VehicleResponse(BaseModel):
    id: str
    user_id: str
    name: str
    registration_number: str
    vehicle_type: VehicleType
    fuel_type: FuelType
    brand: str
    model: str
    current_odometer_km: float
    purchase_date: Optional[str] = None
    is_default: bool = False
    created_at: datetime
    updated_at: datetime


class VehicleStatsResponse(BaseModel):
    vehicle_id: str
    total_expense: float
    total_fuel: float
    total_distance_km: float
    average_mileage: Optional[float] = None
    mileage_unit: str
    entry_count: int
    last_refuel_date: Optional[datetime] = None


# ---------- Fuel Entries ----------
class FuelEntryCreate(BaseModel):
    vehicle_id: str
    client_id: Optional[str] = Field(default=None, max_length=100)
    refuel_date: datetime
    odometer_km: float = Field(..., ge=0)
    fuel_quantity: float = Field(..., gt=0)
    total_amount: Optional[float] = Field(default=None, ge=0)
    price_per_litre: Optional[float] = Field(default=None, ge=0)
    is_full_tank: bool = True
    station_name: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, max_length=500)
    ocr_used: bool = False


class FuelEntryUpdate(BaseModel):
    vehicle_id: Optional[str] = None
    refuel_date: Optional[datetime] = None
    odometer_km: Optional[float] = Field(default=None, ge=0)
    fuel_quantity: Optional[float] = Field(default=None, gt=0)
    total_amount: Optional[float] = Field(default=None, ge=0)
    price_per_litre: Optional[float] = Field(default=None, ge=0)
    is_full_tank: Optional[bool] = None
    station_name: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, max_length=500)
    ocr_used: Optional[bool] = None


class FuelEntryResponse(BaseModel):
    id: str
    user_id: str
    vehicle_id: str
    vehicle_name: Optional[str] = None
    client_id: Optional[str] = None
    refuel_date: datetime
    odometer_km: float
    fuel_quantity: float
    price_per_litre: float
    total_amount: float
    is_full_tank: bool = True
    station_name: Optional[str] = None
    notes: Optional[str] = None
    distance_travelled_km: Optional[float] = None
    mileage: Optional[float] = None
    mileage_unit: str = "km/L"
    mileage_status: MileageStatus = "not_available"
    ocr_used: bool = False
    created_at: datetime
    updated_at: datetime


class PaginatedFuelEntries(BaseModel):
    items: List[FuelEntryResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class SyncFuelEntriesRequest(BaseModel):
    entries: List[FuelEntryCreate]


class SyncFuelEntriesResponse(BaseModel):
    synced: List[FuelEntryResponse]
    skipped_duplicates: int
    errors: List[str]

