import { useEffect, useState } from "react";
import AuthModal from "../features/auth/AuthModal";
import DashboardPage from "../pages/DashboardPage";
import LandingPage from "../pages/LandingPage";
import { api } from "../services/api";

export default function App() {
  const [modal, setModal] = useState(() => (
    new URLSearchParams(window.location.hash.slice(1)).has("reset_token") ? "forgot" : null
  ));
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  function syncRoute(authenticatedUser) {
    if (!authenticatedUser) {
      window.history.replaceState({}, "", "/");
      return;
    }
    const route = authenticatedUser.role === "Enterprise"
      ? "/enterprise"
      : authenticatedUser.role === "System Admin"
        ? "/admin"
        : "/domestic";
    window.history.replaceState({}, "", route);
  }

  useEffect(() => {
    api("/api/auth/me")
      .then((authenticatedUser) => {
        setUser(authenticatedUser);
        syncRoute(authenticatedUser);
      })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!modal) return undefined;
    function escape(event) {
      if (event.key === "Escape") setModal(null);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    setUser(null);
    syncRoute(null);
  }

  function onAuth(authenticatedUser) {
    setUser(authenticatedUser);
    setModal(null);
    syncRoute(authenticatedUser);
  }

  if (checking) return <div className="loading">Loading VoltWise…</div>;

  return (
    <>
      {user
        ? <DashboardPage user={user} onLogout={logout} />
        : <LandingPage openModal={setModal} api={api} />}
      {modal && (
        <AuthModal mode={modal} setMode={setModal} close={() => setModal(null)} onAuth={onAuth} />
      )}
    </>
  );
}
