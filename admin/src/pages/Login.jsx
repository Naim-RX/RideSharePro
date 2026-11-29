import { useState } from "react";
import { useAuth } from "../auth/AuthProvider";
export default function Login() {
  const auth = useAuth(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [error, setError] = useState("");
  return (
    <main className="login">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
            setError("Enter a valid email and password.");
            return;
          }
          setError("");
          void auth.login(email, password);
        }}
      >
        <h1>RideShare Pro</h1>
        <p className="muted">Administrator sign in</p>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
            maxLength={254}
          />
        </label>
        <div>
          <label htmlFor="password">Password</label>
          <div className="password">
            <input
              id="password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              maxLength={128}
            />
            <button
              type="button"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow(!show)}
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </div>
        {(error || auth.error) && (
          <p role="alert" className="error">
            {error || auth.error}
          </p>
        )}
        <button className="primary" type="submit">
          Sign in
        </button>
        <p className="muted small">
          Access is limited to active administrators.
        </p>
      </form>
    </main>
  );
}
