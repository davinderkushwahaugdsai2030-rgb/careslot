import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api";
import { homePathFor, useAuth } from "../AuthContext.jsx";
import { ErrorMessage } from "../components/Status.jsx";

export default function Signup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "patient", specialty: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={homePathFor(user)} replace />;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const body = { ...form };
    if (body.role !== "doctor") delete body.specialty;
    try {
      await api.post("/auth/signup", body);
      navigate("/login", { state: { email: form.email, justSignedUp: true } });
    } catch (err) {
      setError(errorMessage(err, "Sign up failed"));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card card">
      <h1>Create an account</h1>
      <p className="muted">Patients book appointments. Doctors publish their free slots.</p>
      <ErrorMessage message={error} />
      <form onSubmit={handleSubmit} className="form">
        <label>
          Full name
          <input value={form.name} onChange={update("name")} required autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={update("email")} required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={update("password")}
            required
            minLength={6}
            autoComplete="new-password"
          />
          <small className="muted">At least 6 characters</small>
        </label>
        <label>
          I am a
          <select value={form.role} onChange={update("role")}>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
          </select>
        </label>
        {form.role === "doctor" && (
          <label>
            Specialty
            <input
              value={form.specialty}
              onChange={update("specialty")}
              required
              placeholder="e.g. Cardiology"
            />
          </label>
        )}
        <button className="btn btn-primary" disabled={submitting}>
          {submitting ? "Creating account..." : "Sign up"}
        </button>
      </form>
      <p className="muted small">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
