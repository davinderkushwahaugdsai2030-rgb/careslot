import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { errorMessage } from "../api";
import { homePathFor, useAuth } from "../AuthContext.jsx";
import { ErrorMessage, SuccessMessage } from "../components/Status.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setError(""), [email, password]);

  if (user) return <Navigate to={homePathFor(user)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const me = await login(email, password);
      const from = location.state?.from;
      navigate(from && from !== "/login" ? from : homePathFor(me), { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Login failed"));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card card">
      <h1>Welcome back</h1>
      <p className="muted">Log in to book or manage appointments.</p>
      <SuccessMessage>{location.state?.justSignedUp && "Account created. Please log in."}</SuccessMessage>
      <ErrorMessage message={error} />
      <form onSubmit={handleSubmit} className="form">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        <button className="btn btn-primary" disabled={submitting}>
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>
      <p className="muted small">
        No account? <Link to="/signup">Sign up</Link>
      </p>
    </div>
  );
}
