import { useCallback, useEffect, useState } from "react";
import api, { errorMessage, formatDateTime } from "../api";
import { useAuth } from "../AuthContext.jsx";
import { ErrorMessage, Loading, StatusBadge, SuccessMessage } from "../components/Status.jsx";

// Value for <input type="datetime-local"> in the browser's local time
function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`;
}

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [startTime, setStartTime] = useState("");
  const [adding, setAdding] = useState(false);
  const [slotError, setSlotError] = useState("");
  const [slotSuccess, setSlotSuccess] = useState("");

  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState("upcoming");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [b, s] = await Promise.all([api.get("/appointments/me"), api.get("/slots/me")]);
      setBookings(b.data);
      setSlots(s.data);
    } catch (err) {
      setError(errorMessage(err, "Could not load your dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addSlot = async (e) => {
    e.preventDefault();
    setAdding(true);
    setSlotError("");
    setSlotSuccess("");
    try {
      // datetime-local has no timezone; new Date() reads it as local time, toISOString sends UTC
      const { data } = await api.post("/slots", { start_time: new Date(startTime).toISOString() });
      setSlots((prev) => [...prev, data].sort((a, b) => new Date(a.start_time) - new Date(b.start_time)));
      setSlotSuccess(`Slot added for ${formatDateTime(data.start_time)}`);
      setStartTime("");
    } catch (err) {
      setSlotError(errorMessage(err, "Could not add slot"));
    } finally {
      setAdding(false);
    }
  };

  const setStatus = async (appt, status) => {
    if (status === "cancelled" && !window.confirm(`Cancel the appointment with ${appt.patient_name}?`)) return;
    setBusyId(appt.id);
    setActionError("");
    try {
      const { data } = await api.patch(`/appointments/${appt.id}`, { status });
      setBookings((prev) => prev.map((a) => (a.id === data.id ? data : a)));
      if (status === "cancelled") {
        setSlots((prev) => prev.map((s) => (s.id === data.slot_id ? { ...s, is_booked: false } : s)));
      }
    } catch (err) {
      setActionError(errorMessage(err, "Could not update appointment"));
    } finally {
      setBusyId(null);
    }
  };

  const now = new Date();
  const visibleBookings = bookings.filter((b) =>
    filter === "all" ? true : filter === "upcoming" ? new Date(b.start_time) >= now : new Date(b.start_time) < now
  );
  const pendingCount = bookings.filter((b) => b.status === "pending" && new Date(b.start_time) >= now).length;
  const freeCount = slots.filter((s) => !s.is_booked).length;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">
            {user.name} · {user.specialty}
          </p>
        </div>
        <div className="stats">
          <div className="stat">
            <strong>{pendingCount}</strong>
            <span>pending</span>
          </div>
          <div className="stat">
            <strong>{freeCount}</strong>
            <span>free slots</span>
          </div>
        </div>
      </div>

      {loading && <Loading text="Loading dashboard..." />}
      <ErrorMessage message={error} onRetry={load} />

      {!loading && !error && (
        <div className="dashboard">
          <div className="card">
            <h2>Add a slot</h2>
            <form className="form" onSubmit={addSlot}>
              <label>
                Date and time
                <input
                  type="datetime-local"
                  value={startTime}
                  min={toLocalInputValue(now)}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </label>
              <button className="btn btn-primary" disabled={adding || !startTime}>
                {adding ? "Adding..." : "Add slot"}
              </button>
            </form>
            <ErrorMessage message={slotError} />
            <SuccessMessage>{slotSuccess}</SuccessMessage>

            <h3>Upcoming slots</h3>
            {slots.length === 0 ? (
              <p className="empty">No upcoming slots. Add one above.</p>
            ) : (
              <ul className="mini-slots">
                {slots.map((s) => (
                  <li key={s.id}>
                    <span>{formatDateTime(s.start_time)}</span>
                    <span className={`badge ${s.is_booked ? "badge-confirmed" : "badge-free"}`}>
                      {s.is_booked ? "booked" : "free"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="table-header">
              <h2>Bookings</h2>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
                <option value="all">All</option>
              </select>
            </div>
            <ErrorMessage message={actionError} />
            {visibleBookings.length === 0 ? (
              <p className="empty">No bookings here yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Patient</th>
                      <th>Notes</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleBookings.map((b) => {
                      const canAct = b.status !== "cancelled" && new Date(b.start_time) >= now;
                      return (
                        <tr key={b.id}>
                          <td>{formatDateTime(b.start_time)}</td>
                          <td>{b.patient_name}</td>
                          <td className="notes-cell">{b.notes || <span className="muted">-</span>}</td>
                          <td>
                            <StatusBadge status={b.status} />
                          </td>
                          <td className="actions">
                            {canAct && b.status === "pending" && (
                              <button
                                className="btn btn-small btn-primary"
                                onClick={() => setStatus(b, "confirmed")}
                                disabled={busyId === b.id}
                              >
                                Confirm
                              </button>
                            )}
                            {canAct && (
                              <button
                                className="btn btn-small btn-danger"
                                onClick={() => setStatus(b, "cancelled")}
                                disabled={busyId === b.id}
                              >
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
