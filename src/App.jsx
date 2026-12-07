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
import InventoryDashboard from "./pages/inventory/InventoryDashboard";
import Products from "./pages/inventory/Products";
import ProductDetail from "./pages/inventory/ProductDetail";
import Categories from "./pages/inventory/Categories";
import Suppliers from "./pages/inventory/Suppliers";
import SupplierDetail from "./pages/inventory/SupplierDetail";
import Purchases from "./pages/inventory/Purchases";
import PurchaseDetail from "./pages/inventory/PurchaseDetail";
import StockInward from "./pages/inventory/StockInward";
import StockManagement from "./pages/inventory/StockManagement";
import BatchesExpiry from "./pages/inventory/BatchesExpiry";
import InventoryReports from "./pages/inventory/InventoryReports";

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
        <Route path="inventory" element={<InventoryDashboard />} />
        <Route path="inventory/products" element={<Products />} />
        <Route path="inventory/products/:id" element={<ProductDetail />} />
        <Route path="inventory/categories" element={<Categories />} />
        <Route path="inventory/suppliers" element={<Suppliers />} />
        <Route path="inventory/suppliers/:id" element={<SupplierDetail />} />
        <Route path="inventory/purchases" element={<Purchases />} />
        <Route path="inventory/purchases/:id" element={<PurchaseDetail />} />
        <Route path="inventory/inward" element={<StockInward />} />
        <Route path="inventory/stock" element={<StockManagement key="stock" initialTab="stock" />} />
        <Route path="inventory/adjustments" element={<StockManagement key="adjustments" initialTab="adjustments" />} />
        <Route path="inventory/transfers" element={<StockManagement key="transfers" initialTab="transfers" />} />
        <Route path="inventory/batches" element={<BatchesExpiry key="batches" initialTab="batches" />} />
        <Route path="inventory/expiry" element={<BatchesExpiry key="expiry" initialTab="expiry" />} />
        <Route path="inventory/reports" element={<InventoryReports />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
