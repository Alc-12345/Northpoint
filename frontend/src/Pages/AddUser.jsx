import { useEffect, useState } from "react";
import { FiEye, FiEyeOff, FiTrash2, FiUserPlus } from "react-icons/fi";
import { userApi } from "../services/api";
import { PANEL_ROLE_OPTIONS } from "../utils/auth";
import { hasFinanceAccess } from "../utils/financeAccess";

export default function AddUser() {
  const [form, setForm] = useState({
    name: "",
    userId: "",
    email: "",
    password: "",
    role: "employee",
  });
  const authUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("authUser") || "{}");
    } catch {
      return {};
    }
  })();

  const isAdmin = hasFinanceAccess(authUser);

  const [showPassword, setShowPassword] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(isAdmin);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdInfo, setCreatedInfo] = useState(null);

  const refreshUsers = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await userApi.getAll();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    userApi
      .getAll()
      .then((data) => {
        if (!cancelled) setUsers(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Failed to load users");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="p-8 text-gray-800 dark:text-white" role="alert">
        <h1 className="text-xl font-semibold">Access denied</h1>
        <p className="mt-2">User management is available only to administrators.</p>
      </div>
    );
  }

  const handleChange = (e) => {
    setError("");
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError("");
      setCreatedInfo(null);
      setSubmitting(true);

      const created = await userApi.create(form);
      const selectedRole = PANEL_ROLE_OPTIONS.find((item) => item.value === created.role);

      setCreatedInfo({
        userId: created.username || created.email,
        password: form.password,
        roleLabel: selectedRole?.label || created.role,
        path: selectedRole?.path || "/",
      });

      setForm({
        name: "",
        userId: "",
        email: "",
        password: "",
        role: "employee",
      });
      await refreshUsers();
    } catch (err) {
      setError(err.message || "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setError("");
      await userApi.remove(id);
      setUsers((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || "Failed to delete user");
    }
  };

  const roleLabelFor = (role) =>
    PANEL_ROLE_OPTIONS.find((item) => item.value === role)?.label || role;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-gray-200 dark:border-[#243244] p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-[#18a8e6]/15 text-[#18a8e6]">
            <FiUserPlus size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-white">
              Add User & Panel Access
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Create a login ID, password, and select which panel/dashboard opens on login.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        )}

        {createdInfo && (
          <div className="mb-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <p className="font-semibold">User created successfully!</p>
            <p className="mt-1">
              Login ID: <span className="font-mono font-semibold">{createdInfo.userId}</span> | Password:{" "}
              <span className="font-mono font-semibold">{createdInfo.password}</span> | Panel:{" "}
              <span className="font-semibold">{createdInfo.roleLabel}</span> ({createdInfo.path})
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              User ID *
            </label>
            <input
              type="text"
              name="userId"
              value={form.userId}
              onChange={handleChange}
              placeholder="e.g. rahul01"
              required
              className="w-full border border-gray-200 dark:border-[#243244] bg-white dark:bg-[#0b1220] text-gray-800 dark:text-white px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#18a8e6]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              Password *
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Minimum 6 characters"
                minLength={6}
                required
                className="w-full border border-gray-200 dark:border-[#243244] bg-white dark:bg-[#0b1220] text-gray-800 dark:text-white px-4 py-2.5 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#18a8e6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              Panel Role *
            </label>
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              className="w-full border border-gray-200 dark:border-[#243244] bg-white dark:bg-[#0b1220] text-gray-800 dark:text-white px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#18a8e6]"
            >
              {PANEL_ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              Name (Optional)
            </label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Rahul Sharma"
              className="w-full border border-gray-200 dark:border-[#243244] bg-white dark:bg-[#0b1220] text-gray-800 dark:text-white px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#18a8e6]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              Email (Optional)
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Optional — leave blank to login with User ID"
              className="w-full border border-gray-200 dark:border-[#243244] bg-white dark:bg-[#0b1220] text-gray-800 dark:text-white px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#18a8e6]"
            />
          </div>

          <div className="md:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-lg bg-[#18a8e6] hover:bg-[#1493ca] text-white font-semibold transition disabled:opacity-60 flex items-center gap-2"
            >
              <FiUserPlus size={18} />
              {submitting ? "Creating User..." : "Create User"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-gray-200 dark:border-[#243244] p-4 sm:p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
          Existing Users
        </h2>

        {loading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No users found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-[#243244] text-gray-500 dark:text-gray-400">
                  <th className="py-2.5 pr-4">User ID</th>
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Panel / Role</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isProtected =
                    user._id === authUser?._id || user.role === "superadmin";
                  return (
                    <tr
                      key={user._id}
                      className="border-b border-gray-100 dark:border-[#1e293b] text-gray-700 dark:text-gray-200"
                    >
                      <td className="py-2.5 pr-4 font-mono">{user.username || "-"}</td>
                      <td className="py-2.5 pr-4">{user.name}</td>
                      <td className="py-2.5 pr-4">{user.email}</td>
                      <td className="py-2.5 pr-4">
                        <span className="inline-block rounded-md bg-[#18a8e6]/15 text-[#18a8e6] px-2.5 py-0.5 text-xs font-semibold">
                          {roleLabelFor(user.role)}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {!isProtected && (
                          <button
                            type="button"
                            onClick={() => handleDelete(user._id)}
                            className="text-red-500 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-500/10"
                            title="Delete user"
                          >
                            <FiTrash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
