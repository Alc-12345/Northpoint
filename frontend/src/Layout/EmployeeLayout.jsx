import { Link } from "react-router-dom";
import EmployeeSidebar from "../Components/EmployeeSidebar";
import RequireAuth from "../Components/RequireAuth";

const EmployeeLayout = ({ children }) => {
  return (
    <RequireAuth allowedRoles={["employee", "student", "admin", "superadmin"]}>
      <EmployeeSidebar>
        <Link className="block p-3 text-blue-600" to="/employee-activity">Attendance & activity controls</Link>
        {children}
      </EmployeeSidebar>
    </RequireAuth>
  );
};

export default EmployeeLayout;
