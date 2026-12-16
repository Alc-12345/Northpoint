export const PANEL_ROLE_OPTIONS = [
  { value: "admin", label: "Admin Panel", path: "/" },
  { value: "employee", label: "Employee Panel", path: "/employee-dashboard" },
  { value: "client", label: "Client Panel", path: "/client/dashboard" },
  { value: "trainer", label: "Training Panel", path: "/training" },
  { value: "student", label: "Student Practice Panel", path: "/student/practice-lab" },
];

export const getDashboardPathByRole = (role) => {
  const normalized = String(role || "").toLowerCase();
  if (normalized === "superadmin" || normalized === "hr") return "/";
  return PANEL_ROLE_OPTIONS.find((item) => item.value === normalized)?.path || "/employee-dashboard";
};

export const isAuthenticated = () => Boolean(localStorage.getItem("authToken"));

export const getAuthUser = () => {
  try {
    return JSON.parse(localStorage.getItem("authUser") || "null");
  } catch {
    return null;
  }
};

export const isPanelPreview = () => sessionStorage.getItem("panelPreview") === "true";

export const startPanelPreview = (role) => {
  clearAuthSession();
  sessionStorage.setItem("panelPreview", "true");
  localStorage.setItem("authUser", JSON.stringify({ role }));
};

export const clearAuthSession = () => {
  sessionStorage.removeItem("panelPreview");
  sessionStorage.removeItem("northpoint.preview.interns");
  sessionStorage.removeItem("northpoint.preview.offerEmployees");
  sessionStorage.removeItem("northpoint.preview.invoices");
  sessionStorage.removeItem("northpoint.preview.invoiceSettings");
  localStorage.removeItem("authToken");
  localStorage.removeItem("authUser");
};

export const logout = async (navigate) => {
  const token = localStorage.getItem("authToken");
  if (token && !isPanelPreview()) {
    try {
      const rawUrl = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").trim().replace(/\/+$/, "");
      const apiUrl = rawUrl.endsWith("/api") ? rawUrl : `${rawUrl}/api`;
      const response = await fetch(`${apiUrl}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}" });
      if (!response.ok && ![401, 403].includes(response.status)) throw new Error("Logout could not be finalized. Please retry.");
    } catch (error) { window.alert(error.message); return; }
  }
  clearAuthSession();
  navigate("/login", { replace: true });
};
