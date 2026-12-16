import { Navigate } from "react-router-dom";
import { getAuthUser, getDashboardPathByRole, isAuthenticated } from "../utils/auth";

/** Redirects unauthenticated or unauthorized users to login or their role dashboard. */
export default function RequireAuth({ children, allowedRoles }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />;

  if (allowedRoles?.length) {
    const user = getAuthUser();
    const role = String(user?.role || "").toLowerCase();
    if (!allowedRoles.includes(role)) {
      return <Navigate to={getDashboardPathByRole(role)} replace />;
    }
  }

  return children;
}
