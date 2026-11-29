import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./auth/AuthProvider";
import { getClient } from "./services/supabase";
import "./styles.css";
const root = createRoot(document.getElementById("root"));
try {
  root.render(
    <AuthProvider client={getClient()}>
      <App />
    </AuthProvider>,
  );
} catch {
  root.render(
    <main className="login">
      <section>
        <h1>RideShare Pro Admin</h1>
        <p role="alert">
          Admin configuration is missing or invalid. Configure the public
          project URL and publishable key, then restart.
        </p>
      </section>
    </main>,
  );
}
