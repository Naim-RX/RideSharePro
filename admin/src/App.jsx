import { useMemo, useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import { createAdminService } from "./services/adminService";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Records from "./pages/Records";
const pages = ["Dashboard", "Customers", "Bikers", "Rides", "Complaints"];
export default function App() {
  const auth = useAuth(),
    [page, setPage] = useState("Dashboard");
  const service = useMemo(
    () => createAdminService(auth.client, auth.deny),
    [auth.client, auth.admin],
  );
  if (auth.phase === "checking")
    return (
      <main className="loading" role="status">
        Verifying administrator access…
      </main>
    );
  if (auth.phase !== "ready") return <Login />;
  return (
    <div className="app">
      <aside>
        <div className="wordmark">
          RideShare Pro<small>Administration</small>
        </div>
        <nav aria-label="Main navigation">
          {pages.map((name) => (
            <button
              key={name}
              aria-current={page === name ? "page" : undefined}
              className={page === name ? "active" : ""}
              onClick={() => setPage(name)}
            >
              {name}
            </button>
          ))}
        </nav>
      </aside>
      <div className="workspace">
        <header>
          <span>{auth.admin.name}</span>
          <div className="actions">
            <span className="muted">Administrator</span>
            <button
              onClick={() => {
                void auth.logout();
              }}
            >
              Logout
            </button>
          </div>
        </header>
        <main>
          {page === "Dashboard" ? (
            <Dashboard service={service} />
          ) : (
            <Records key={page} page={page} service={service} />
          )}
        </main>
      </div>
    </div>
  );
}
