# CareSlot

A full stack appointment booking app. Patients browse doctors, see free slots and book them. Doctors publish their availability and confirm or cancel bookings.

**Live demo:** https://careslot-pi.vercel.app · **API docs:** https://careslot-api-cyrp.onrender.com/docs

> The backend runs on Render's free plan and sleeps when idle, so the first request can take about a minute.

| Find a doctor | Book a slot |
|---|---|
| ![Doctors list](docs/screenshots/doctors.png) | ![Doctor slots](docs/screenshots/slots.png) |
| **My appointments** | **Doctor dashboard** |
| ![My appointments](docs/screenshots/appointments.png) | ![Doctor dashboard](docs/screenshots/dashboard.png) |

## Features

- Sign up and log in as a **patient** or a **doctor** (doctors add a specialty)
- Passwords hashed with bcrypt, login returns a JWT, every protected endpoint checks the token and the role
- Patients: browse and search doctors, see free future slots, book with optional notes, see upcoming and past appointments, cancel
- Doctors: add slots with a date-time picker, see upcoming slots, confirm or cancel bookings in a table
- **Double-booking prevention:** booking claims the slot with a single conditional `UPDATE ... WHERE is_booked = false`, so two simultaneous requests cannot both win. The loser gets `409 Conflict` and a clear message
- Cancelling an appointment frees the slot so someone else can book it
- Times are stored in UTC and shown in the viewer's local time zone
- Loading and error states on every API call

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, React Router, Axios |
| Backend | FastAPI, SQLAlchemy, Pydantic |
| Database | SQLite (works with Postgres by setting `DATABASE_URL`) |
| Auth | bcrypt + JWT (PyJWT) |
| Deploy | Vercel (frontend), Render (backend) |

## Demo logins

All demo users use the password **`demo1234`**. They are created automatically when the database is empty.

| Role | Email |
|---|---|
| Patient | patient@careslot.dev |
| Doctor (Cardiology) | ananya@careslot.dev |
| Doctor (Dermatology) | vikram@careslot.dev |

## Run locally

**Backend** (Python 3.9+)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

API at http://localhost:8000, interactive docs at http://localhost:8000/docs. Run the tests with `pip install pytest httpx && pytest -q`.

**Frontend** (Node 18+)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

App at http://localhost:5173.

## API

| Method | Path | Who | What |
|---|---|---|---|
| POST | /auth/signup | anyone | create account |
| POST | /auth/login | anyone | returns JWT (form fields: username=email, password) |
| GET | /me | logged in | current user |
| GET | /doctors | anyone | list doctors |
| GET | /doctors/{id} | anyone | one doctor |
| GET | /doctors/{id}/slots | anyone | free future slots of a doctor |
| POST | /slots | doctor | add a slot |
| GET | /slots/me | doctor | own upcoming slots |
| POST | /appointments | patient | book a slot (409 if already taken) |
| GET | /appointments/me | logged in | patient: own bookings, doctor: bookings on own slots |
| PATCH | /appointments/{id} | logged in | doctor confirms or cancels, patient only cancels. Cancelling frees the slot |

## Deploy

1. **Backend on Render:** New → Blueprint → pick this repo (uses `render.yaml`), or create a Web Service with root `backend`, build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set env vars `SECRET_KEY` (long random string) and `CORS_ORIGINS` (your Vercel URL).
2. **Frontend on Vercel:** import the repo, set root directory to `frontend`, add env var `VITE_API_URL` = your Render URL. `vercel.json` makes page refreshes work on any route.
3. Update `CORS_ORIGINS` on Render with the final Vercel URL.

Note: Render's free tier resets local files, so SQLite data is wiped on redeploy (demo data is re-created automatically). For persistent data, create a free Postgres on Render or Neon and set `DATABASE_URL`; also add `psycopg2-binary` to `requirements.txt`.

## Project structure

```
backend/
  main.py       routes
  models.py     SQLAlchemy tables: users, slots, appointments
  schemas.py    Pydantic request/response models
  auth.py       bcrypt hashing, JWT, role checks
  database.py   engine and session
  seed.py       demo data
  test_api.py   end-to-end API test
frontend/src/
  api.js        axios instance + token interceptor
  AuthContext.jsx  logged-in user, login/logout
  components/   Navbar, ProtectedRoute, loading/error/status UI
  pages/        Login, Signup, Doctors, DoctorSlots, MyAppointments, DoctorDashboard
```

## Future improvements

- Email or SMS reminders before appointments
- Pagination and filtering for large clinics
- Recurring availability (e.g. "every Monday 10–1")
- Health data is sensitive: real use would need encryption at rest, audit logs and compliance work (for example HIPAA or India's DPDP Act)
