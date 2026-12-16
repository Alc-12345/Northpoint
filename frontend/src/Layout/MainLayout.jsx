import Sidebar from "../Components/Sidebar";
import RequireAuth from "../Components/RequireAuth";

const MainLayout = ({ children }) => {
  return (
    <RequireAuth allowedRoles={["admin", "superadmin", "hr"]}>
      <Sidebar>{children}</Sidebar>
    </RequireAuth>
  );
};

export default MainLayout;
