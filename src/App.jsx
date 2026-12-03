import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/contexts";
import { FullScreenLoader } from "./components/Loader";
import AdminLayout from "./layouts/AdminLayout";
import SetupAdmin from "./pages/SetupAdmin";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import EmployeeDetail from "./pages/EmployeeDetail";
import Attendance from "./pages/Attendance";
import Payroll from "./pages/Payroll";
import Settings from "./pages/Settings";
import AuditLogs from "./pages/AuditLogs";
import Account from "./pages/Account";

export default function App() {
  const { status } = useAuth();

  if (status === "loading") return <FullScreenLoader />;

  if (status === "setup") {
    return (
      <Routes>
        <Route path="/setup" element={<SetupAdmin />} />
        <Route path="*" element={<Navigate to="/setup" replace />} />
      </Routes>
    );
  }

  if (status === "guest") {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="employees" element={<Employees />} />
        <Route path="employees/:id" element={<EmployeeDetail />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="payroll" element={<Payroll />} />
        <Route path="settings" element={<Settings />} />
        <Route path="audit-logs" element={<AuditLogs />} />
        <Route path="account" element={<Account />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
