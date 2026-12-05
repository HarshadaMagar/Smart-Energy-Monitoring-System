import VoltWiseLogo from "./VoltWiseLogo";

export default function DashboardNav({ onLogout }) {
  return (
    <nav className="nav dashboard-nav">
      <VoltWiseLogo />
      <button className="text-button" type="button" onClick={onLogout}>Sign out</button>
    </nav>
  );
}
