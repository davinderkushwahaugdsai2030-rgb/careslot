"""Run with: pytest -q   (uses a throwaway SQLite file)"""
import os
from datetime import datetime, timedelta, timezone

os.environ["DATABASE_URL"] = "sqlite:///./test_careslot.db"
os.environ["SEED_DEMO"] = "false"
if os.path.exists("test_careslot.db"):
    os.remove("test_careslot.db")

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402

client = TestClient(app)


def signup_login(email, role, specialty=None):
    body = {"name": email.split("@")[0], "email": email, "password": "secret12", "role": role}
    if specialty:
        body["specialty"] = specialty
    assert client.post("/auth/signup", json=body).status_code == 201
    r = client.post("/auth/login", data={"username": email, "password": "secret12"})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_full_flow():
    doc = signup_login("doc@x.com", "doctor", "Cardiology")
    pat = signup_login("pat@x.com", "patient")
    pat2 = signup_login("pat2@x.com", "patient")

    assert client.post("/auth/signup", json={"name": "a", "email": "d2@x.com", "password": "secret12", "role": "doctor"}).status_code == 422
    assert client.post("/auth/login", data={"username": "pat@x.com", "password": "wrong"}).status_code == 401
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers=doc).json()["role"] == "doctor"

    when = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    assert client.post("/slots", json={"start_time": when}, headers=pat).status_code == 403
    r = client.post("/slots", json={"start_time": when}, headers=doc)
    assert r.status_code == 201, r.text
    slot_id = r.json()["id"]
    assert r.json()["start_time"].endswith(("Z", "+00:00"))
    assert client.post("/slots", json={"start_time": when}, headers=doc).status_code == 409
    past = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    assert client.post("/slots", json={"start_time": past}, headers=doc).status_code == 400

    doctor_id = client.get("/doctors").json()[0]["id"]
    assert len(client.get(f"/doctors/{doctor_id}/slots").json()) == 1

    r = client.post("/appointments", json={"slot_id": slot_id, "notes": "chest pain"}, headers=pat)
    assert r.status_code == 201, r.text
    appt_id = r.json()["id"]
    assert client.post("/appointments", json={"slot_id": slot_id}, headers=pat2).status_code == 409
    assert client.get(f"/doctors/{doctor_id}/slots").json() == []

    assert len(client.get("/appointments/me", headers=doc).json()) == 1
    assert client.get("/appointments/me", headers=pat2).json() == []

    assert client.patch(f"/appointments/{appt_id}", json={"status": "confirmed"}, headers=pat).status_code == 403
    assert client.patch(f"/appointments/{appt_id}", json={"status": "cancelled"}, headers=pat2).status_code == 403
    r = client.patch(f"/appointments/{appt_id}", json={"status": "confirmed"}, headers=doc)
    assert r.json()["status"] == "confirmed"
    r = client.patch(f"/appointments/{appt_id}", json={"status": "cancelled"}, headers=pat)
    assert r.json()["status"] == "cancelled"
    # slot is free again
    assert len(client.get(f"/doctors/{doctor_id}/slots").json()) == 1
    assert client.post("/appointments", json={"slot_id": slot_id}, headers=pat2).status_code == 201
