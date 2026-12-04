import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homePathFor, useAuth } from "../AuthContext.jsx";
import { Loading } from "./Status.jsx";

// Redirects to /login when not logged in, and to the user's own home page
// when they try to open a page meant for the other role.
export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}
