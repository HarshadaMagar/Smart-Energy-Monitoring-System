import AdminDashboard from "./AdminDashboard";
import DomesticDashboard from "./DomesticDashboard";
import EnterpriseDashboard from "./EnterpriseDashboard";

export default function DashboardPage({ user, onLogout }) {
  if (user.role === "Enterprise") return <EnterpriseDashboard user={user} onLogout={onLogout} />;
  if (user.role === "System Admin") return <AdminDashboard user={user} onLogout={onLogout} />;
  return <DomesticDashboard user={user} onLogout={onLogout} />;
}
