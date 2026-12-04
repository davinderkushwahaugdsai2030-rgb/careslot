"""Create demo data. Run `python seed.py` or let the app do it on startup when the DB is empty."""
from datetime import datetime, timedelta

import models
from auth import hash_password
from database import Base, SessionLocal, engine

DEMO_PASSWORD = "demo1234"

DOCTORS = [
    {"name": "Dr. Ananya Rao", "email": "ananya@careslot.dev", "specialty": "Cardiology"},
    {"name": "Dr. Vikram Mehta", "email": "vikram@careslot.dev", "specialty": "Dermatology"},
]
PATIENT = {"name": "Rohan Sharma", "email": "patient@careslot.dev"}


def seed(only_if_empty: bool = False):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if only_if_empty and db.query(models.User).first():
            return
        if db.query(models.User).filter(models.User.email == PATIENT["email"]).first():
            print("Demo data already exists")
            return

        pw = hash_password(DEMO_PASSWORD)
        doctors = []
        for d in DOCTORS:
            doc = models.User(name=d["name"], email=d["email"], specialty=d["specialty"], role="doctor", password_hash=pw)
            db.add(doc)
            doctors.append(doc)
        db.add(models.User(name=PATIENT["name"], email=PATIENT["email"], role="patient", password_hash=pw))
        db.flush()

        # 3 slots per doctor over the next few days (times are UTC: 04:30 UTC = 10:00 IST)
        base = (datetime.utcnow() + timedelta(days=1)).replace(hour=4, minute=30, second=0, microsecond=0)
        for i, doc in enumerate(doctors):
            for j in range(3):
                db.add(models.Slot(doctor_id=doc.id, start_time=base + timedelta(days=j, hours=i * 2 + j)))
        db.commit()
        print("Seeded demo data. Password for all demo users:", DEMO_PASSWORD)
    finally:
        db.close()


if __name__ == "__main__":
    seed()
