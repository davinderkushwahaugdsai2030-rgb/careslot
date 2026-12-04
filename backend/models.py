from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)  # "patient" or "doctor"
    specialty = Column(String(100), nullable=True)  # only for doctors

    slots = relationship("Slot", back_populates="doctor")
    appointments = relationship("Appointment", back_populates="patient")


class Slot(Base):
    __tablename__ = "slots"
    # A doctor cannot have two slots at the same time
    __table_args__ = (UniqueConstraint("doctor_id", "start_time", name="uq_doctor_start"),)

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    start_time = Column(DateTime, nullable=False)  # stored in UTC
    is_booked = Column(Boolean, default=False, nullable=False)

    doctor = relationship("User", back_populates="slots")
    appointments = relationship("Appointment", back_populates="slot")


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    slot_id = Column(Integer, ForeignKey("slots.id"), nullable=False, index=True)
    status = Column(String(20), default="pending", nullable=False)  # pending / confirmed / cancelled
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    patient = relationship("User", back_populates="appointments")
    slot = relationship("Slot", back_populates="appointments")
