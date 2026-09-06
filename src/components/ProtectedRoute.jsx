import { Navigate } from "react-router-dom";

export default function ProtectedRoute({ allowedRole, children }) {
  const currentRole = localStorage.getItem("userRole");

  if (!currentRole || currentRole !== allowedRole) {
    alert("Bạn không có quyền truy cập trang này!");
    return <Navigate to="/login" replace />;
  }

  return children;
}