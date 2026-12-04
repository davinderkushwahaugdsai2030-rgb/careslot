import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage, formatDateTime } from "../api";
import { ErrorMessage, Loading, StatusBadge } from "../components/Status.jsx";

export default function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/appointments/me");
      setAppointments(data);
    } catch (err) {
      setError(errorMessage(err, "Could not load appointments"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (appt) => {
    if (!window.confirm(`Cancel your appointment with ${appt.doctor_name}?`)) return;
    setBusyId(appt.id);
    setActionError("");
    try {
      const { data } = await api.patch(`/appointments/${appt.id}`, { status: "cancelled" });
      setAppointments((prev) => prev.map((a) => (a.id === data.id ? data : a)));
    } catch (err) {
      setActionError(errorMessage(err, "Could not cancel"));
    } finally {
      setBusyId(null);
    }
  };

  const now = new Date();
  const upcoming = appointments.filter((a) => new Date(a.start_time) >= now);
  const past = appointments.filter((a) => new Date(a.start_time) < now).reverse();

  const renderList = (list, allowCancel) => (
    <ul className="appt-list">
      {list.map((a) => (
        <li key={a.id} className="card appt">
          <div>
            <strong>{formatDateTime(a.start_time)}</strong>
            <div className="muted">
              {a.doctor_name} · {a.doctor_specialty}
            </div>
            {a.notes && <div className="notes">“{a.notes}”</div>}
          </div>
          <div className="appt-actions">
            <StatusBadge status={a.status} />
            {allowCancel && a.status !== "cancelled" && (
              <button className="btn btn-danger btn-small" onClick={() => cancel(a)} disabled={busyId === a.id}>
                {busyId === a.id ? "Cancelling..." : "Cancel"}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <section>
      <h1>My appointments</h1>
      {loading && <Loading text="Loading appointments..." />}
      <ErrorMessage message={error} onRetry={load} />
      <ErrorMessage message={actionError} />

      {!loading && !error && (
        <>
          <h2>Upcoming</h2>
          {upcoming.length ? (
            renderList(upcoming, true)
          ) : (
            <p className="empty">
              No upcoming appointments. <Link to="/doctors">Book one</Link>
            </p>
          )}
          <h2>Past</h2>
          {past.length ? renderList(past, false) : <p className="empty">No past appointments.</p>}
        </>
      )}
    </section>
  );
}
