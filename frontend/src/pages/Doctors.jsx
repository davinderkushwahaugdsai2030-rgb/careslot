import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api";
import { ErrorMessage, Loading } from "../components/Status.jsx";

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/doctors");
      setDoctors(data);
    } catch (err) {
      setError(errorMessage(err, "Could not load doctors"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const visible = doctors.filter(
    (d) => !q || d.name.toLowerCase().includes(q) || (d.specialty || "").toLowerCase().includes(q)
  );

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Find a doctor</h1>
          <p className="muted">Pick a doctor to see their free slots.</p>
        </div>
        <input
          className="search"
          placeholder="Search by name or specialty"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && <Loading text="Loading doctors..." />}
      <ErrorMessage message={error} onRetry={load} />

      {!loading && !error && visible.length === 0 && (
        <p className="empty">{doctors.length ? "No doctors match your search." : "No doctors have signed up yet."}</p>
      )}

      <div className="grid">
        {visible.map((d) => (
          <article key={d.id} className="card doctor-card">
            <div className="avatar">{d.name.replace(/^Dr\.?\s*/i, "").charAt(0)}</div>
            <div className="doctor-info">
              <h3>{d.name}</h3>
              <span className="pill">{d.specialty || "General"}</span>
            </div>
            <Link to={`/doctors/${d.id}`} className="btn btn-primary">
              View slots
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
