from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_serializer, field_validator, model_validator


def to_utc_naive(value: datetime) -> datetime:
    """Store everything as naive UTC. Times without a timezone are treated as UTC."""
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def as_utc(value: datetime) -> datetime:
    """Mark stored (naive UTC) datetimes as UTC so the JSON ends in +00:00."""
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


# ---------- Users ----------
class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)  # bcrypt uses at most 72 bytes
    role: Literal["patient", "doctor"]
    specialty: Optional[str] = Field(default=None, max_length=100)

    @field_validator("name", "specialty")
    @classmethod
    def strip(cls, v):
        return v.strip() if isinstance(v, str) else v

    @model_validator(mode="after")
    def doctor_needs_specialty(self):
        if self.role == "doctor" and not self.specialty:
            raise ValueError("Doctors must provide a specialty")
        if self.role == "patient":
            self.specialty = None
        return self


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: str
    specialty: Optional[str] = None


class DoctorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    specialty: Optional[str] = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ---------- Slots ----------
class SlotCreate(BaseModel):
    start_time: datetime

    @field_validator("start_time")
    @classmethod
    def normalise(cls, v: datetime) -> datetime:
        return to_utc_naive(v)


class SlotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_id: int
    start_time: datetime
    is_booked: bool

    @field_serializer("start_time")
    def ser_time(self, v: datetime):
        return as_utc(v)


# ---------- Appointments ----------
class AppointmentCreate(BaseModel):
    slot_id: int
    notes: Optional[str] = Field(default=None, max_length=500)


class AppointmentUpdate(BaseModel):
    status: Literal["confirmed", "cancelled"]


class AppointmentOut(BaseModel):
    id: int
    status: str
    notes: Optional[str] = None
    created_at: datetime
    slot_id: int
    start_time: datetime
    doctor_id: int
    doctor_name: str
    doctor_specialty: Optional[str] = None
    patient_id: int
    patient_name: str

    @field_serializer("created_at", "start_time")
    def ser_time(self, v: datetime):
        return as_utc(v)
