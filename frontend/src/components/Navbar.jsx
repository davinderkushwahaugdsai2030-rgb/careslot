import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">+</span> CareSlot
        </Link>
        <nav className="nav-links">
          {user?.role === "patient" && (
            <>
              <NavLink to="/doctors">Doctors</NavLink>
              <NavLink to="/appointments">My appointments</NavLink>
            </>
          )}
          {user?.role === "doctor" && <NavLink to="/dashboard">Dashboard</NavLink>}
          {user ? (
            <>
              <span className="nav-user">
                {user.name} <small>({user.role})</small>
              </span>
              <button className="btn btn-small btn-ghost" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/signup">Sign up</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
