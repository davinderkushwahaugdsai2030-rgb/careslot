import os
from datetime import datetime
from typing import List

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

import models
import schemas
from auth import create_access_token, get_current_user, hash_password, require_role, verify_password
from database import Base, engine, get_db

Base.metadata.create_all(bind=engine)

app = FastAPI(title="CareSlot API", version="1.0.0")

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    # e.g. https://careslot.*\.vercel\.app to also allow Vercel preview URLs
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def seed_if_empty():
    if os.getenv("SEED_DEMO", "true").lower() == "true":
        from seed import seed

        seed(only_if_empty=True)


def appointment_out(appt: models.Appointment) -> schemas.AppointmentOut:
    return schemas.AppointmentOut(
        id=appt.id,
        status=appt.status,
        notes=appt.notes,
        created_at=appt.created_at,
        slot_id=appt.slot_id,
        start_time=appt.slot.start_time,
        doctor_id=appt.slot.doctor.id,
        doctor_name=appt.slot.doctor.name,
        doctor_specialty=appt.slot.doctor.specialty,
        patient_id=appt.patient.id,
        patient_name=appt.patient.name,
    )


def load_appointment(db: Session, appointment_id: int):
    return (
        db.query(models.Appointment)
        .options(joinedload(models.Appointment.slot).joinedload(models.Slot.doctor), joinedload(models.Appointment.patient))
        .filter(models.Appointment.id == appointment_id)
        .first()
    )


@app.get("/")
def health():
    return {"status": "ok", "docs": "/docs"}


# ---------- Auth ----------
@app.post("/auth/signup", response_model=schemas.UserOut, status_code=201)
def signup(data: schemas.UserCreate, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.query(models.User).filter(models.User.email == email).first():
        raise HTTPException(status_code=400, detail="Email is already registered")
    user = models.User(
        name=data.name,
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        specialty=data.specialty,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=schemas.Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form.username.lower().strip()).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return {"access_token": create_access_token(user), "token_type": "bearer"}


@app.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(get_current_user)):
    return user


# ---------- Doctors and slots ----------
@app.get("/doctors", response_model=List[schemas.DoctorOut])
def list_doctors(db: Session = Depends(get_db)):
    return db.query(models.User).filter(models.User.role == "doctor").order_by(models.User.name).all()


@app.get("/doctors/{doctor_id}", response_model=schemas.DoctorOut)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.get(models.User, doctor_id)
    if not doctor or doctor.role != "doctor":
        raise HTTPException(status_code=404, detail="Doctor not found")
    return doctor


@app.get("/doctors/{doctor_id}/slots", response_model=List[schemas.SlotOut])
def free_slots(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.get(models.User, doctor_id)
    if not doctor or doctor.role != "doctor":
        raise HTTPException(status_code=404, detail="Doctor not found")
    return (
        db.query(models.Slot)
        .filter(
            models.Slot.doctor_id == doctor_id,
            models.Slot.is_booked.is_(False),
            models.Slot.start_time > datetime.utcnow(),
        )
        .order_by(models.Slot.start_time)
        .all()
    )


@app.post("/slots", response_model=schemas.SlotOut, status_code=201)
def add_slot(data: schemas.SlotCreate, db: Session = Depends(get_db), doctor: models.User = Depends(require_role("doctor"))):
    if data.start_time <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="Slot must be in the future")
    slot = models.Slot(doctor_id=doctor.id, start_time=data.start_time.replace(second=0, microsecond=0))
    db.add(slot)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="You already have a slot at that time")
    db.refresh(slot)
    return slot


@app.get("/slots/me", response_model=List[schemas.SlotOut])
def my_slots(db: Session = Depends(get_db), doctor: models.User = Depends(require_role("doctor"))):
    """Extra helper for the doctor dashboard: all of the doctor's upcoming slots."""
    return (
        db.query(models.Slot)
        .filter(models.Slot.doctor_id == doctor.id, models.Slot.start_time > datetime.utcnow())
        .order_by(models.Slot.start_time)
        .all()
    )


# ---------- Appointments ----------
@app.post("/appointments", response_model=schemas.AppointmentOut, status_code=201)
def book(data: schemas.AppointmentCreate, db: Session = Depends(get_db), patient: models.User = Depends(require_role("patient"))):
    slot = db.get(models.Slot, data.slot_id)
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found")
    if slot.start_time <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="This slot is in the past")

    # Atomic claim: only flips is_booked if it is still False, so two
    # simultaneous requests cannot both succeed.
    result = db.execute(
        update(models.Slot)
        .where(models.Slot.id == slot.id, models.Slot.is_booked.is_(False))
        .values(is_booked=True)
    )
    if result.rowcount == 0:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Sorry, this slot was just booked by someone else")

    notes = data.notes.strip() if data.notes and data.notes.strip() else None
    appt = models.Appointment(patient_id=patient.id, slot_id=slot.id, notes=notes, status="pending")
    db.add(appt)
    db.commit()
    return appointment_out(load_appointment(db, appt.id))


@app.get("/appointments/me", response_model=List[schemas.AppointmentOut])
def my_appointments(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    query = (
        db.query(models.Appointment)
        .join(models.Slot)
        .options(joinedload(models.Appointment.slot).joinedload(models.Slot.doctor), joinedload(models.Appointment.patient))
    )
    if user.role == "doctor":
        query = query.filter(models.Slot.doctor_id == user.id)
    else:
        query = query.filter(models.Appointment.patient_id == user.id)
    return [appointment_out(a) for a in query.order_by(models.Slot.start_time).all()]


@app.patch("/appointments/{appointment_id}", response_model=schemas.AppointmentOut)
def update_appointment(
    appointment_id: int,
    data: schemas.AppointmentUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    appt = load_appointment(db, appointment_id)
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if user.role == "doctor":
        if appt.slot.doctor_id != user.id:
            raise HTTPException(status_code=403, detail="This is not your appointment")
    else:
        if appt.patient_id != user.id:
            raise HTTPException(status_code=403, detail="This is not your appointment")
        if data.status != "cancelled":
            raise HTTPException(status_code=403, detail="Patients can only cancel appointments")

    if appt.status == "cancelled":
        raise HTTPException(status_code=400, detail="Appointment is already cancelled")
    if appt.status == data.status:
        raise HTTPException(status_code=400, detail=f"Appointment is already {data.status}")

    appt.status = data.status
    if data.status == "cancelled":
        appt.slot.is_booked = False  # free the slot so someone else can book it
    db.commit()
    return appointment_out(load_appointment(db, appt.id))
