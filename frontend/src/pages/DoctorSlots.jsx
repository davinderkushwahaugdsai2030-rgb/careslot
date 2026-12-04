import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage, formatDateTime } from "../api";
import { ErrorMessage, Loading, SuccessMessage } from "../components/Status.jsx";

export default function DoctorSlots() {
  const { id } = useParams();
  const [doctor, setDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bookError, setBookError] = useState("");
  const [success, setSuccess] = useState(null);
  const [notes, setNotes] = useState("");
  const [bookingId, setBookingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [doc, free] = await Promise.all([api.get(`/doctors/${id}`), api.get(`/doctors/${id}/slots`)]);
      setDoctor(doc.data);
      setSlots(free.data);
    } catch (err) {
      setLoadError(errorMessage(err, "Could not load slots"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const book = async (slot) => {
    setBookingId(slot.id);
    setBookError("");
    setSuccess(null);
    try {
      await api.post("/appointments", { slot_id: slot.id, notes: notes.trim() || null });
      setSlots((prev) => prev.filter((s) => s.id !== slot.id));
      setSuccess(slot);
      setNotes("");
    } catch (err) {
      setBookError(errorMessage(err, "Booking failed"));
      // Someone else took it (409): refresh so the list is accurate
      if (err.response?.status === 409) {
        try {
          const { data } = await api.get(`/doctors/${id}/slots`);
          setSlots(data);
        } catch {
          /* keep the current list */
        }
      }
    } finally {
      setBookingId(null);
    }
  };

  if (loading) return <Loading text="Loading slots..." />;
  if (loadError)
    return (
      <section>
        <Link to="/doctors" className="back">
          ← All doctors
        </Link>
        <ErrorMessage message={loadError} onRetry={load} />
      </section>
    );

  return (
    <section>
      <Link to="/doctors" className="back">
        ← All doctors
      </Link>
      <div className="page-header">
        <div>
          <h1>{doctor.name}</h1>
          <span className="pill">{doctor.specialty}</span>
        </div>
      </div>

      <SuccessMessage>
        {success && (
          <>
            Booked for {formatDateTime(success.start_time)}. The doctor will confirm it soon.{" "}
            <Link to="/appointments">View my appointments</Link>
          </>
        )}
      </SuccessMessage>
      <ErrorMessage message={bookError} />

      <div className="card">
        <label className="form">
          Notes for the doctor (optional)
          <textarea
            rows={3}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Briefly describe the reason for your visit"
          />
        </label>
      </div>

      <h2>Free slots</h2>
      {slots.length === 0 ? (
        <p className="empty">No free slots right now. Please check back later.</p>
      ) : (
        <ul className="slot-list">
          {slots.map((s) => (
            <li key={s.id} className="card slot">
              <span>{formatDateTime(s.start_time)}</span>
              <button className="btn btn-primary" onClick={() => book(s)} disabled={bookingId !== null}>
                {bookingId === s.id ? "Booking..." : "Book"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
