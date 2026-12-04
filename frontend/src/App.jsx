import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { homePathFor, useAuth } from "./AuthContext.jsx";
import { Loading } from "./components/Status.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Doctors from "./pages/Doctors.jsx";
import DoctorSlots from "./pages/DoctorSlots.jsx";
import MyAppointments from "./pages/MyAppointments.jsx";
import DoctorDashboard from "./pages/DoctorDashboard.jsx";

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return <Navigate to={user ? homePathFor(user) : "/login"} replace />;
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={<ProtectedRoute role="patient" />}>
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/doctors/:id" element={<DoctorSlots />} />
            <Route path="/appointments" element={<MyAppointments />} />
          </Route>

          <Route element={<ProtectedRoute role="doctor" />}>
            <Route path="/dashboard" element={<DoctorDashboard />} />
          </Route>

          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </>
  );
}
