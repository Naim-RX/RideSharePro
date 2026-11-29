import { createContext, useContext, useEffect, useRef, useState } from "react";
import { storageKey } from "../services/supabase";
const Context = createContext(null);
export function AuthProvider({ client, children }) {
  const [state, setState] = useState({
    phase: "checking",
    admin: null,
    error: "",
  });
  const generation = useRef(0),
    verifyRef = useRef(null),
    stopRef = useRef(null),
    signingOut = useRef(false);
  async function logout() {
    signingOut.current = true;
    stopRef.current?.();
    generation.current++;
    setState({ phase: "signedOut", admin: null, error: "" });
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`${storageKey}-code-verifier`);
      window.location.reload();
    }
  }
  useEffect(() => {
    let disposed = false,
      timer,
      channel;
    function stopMonitoring() {
      clearTimeout(timer);
      if (channel) void client.removeChannel(channel);
      channel = null;
    }
    stopRef.current = stopMonitoring;
    async function verify() {
      if (disposed || signingOut.current) return;
      const current = ++generation.current;
      setState({ phase: "checking", admin: null, error: "" });
      try {
        const session = await client.auth.getSession();
        if (session.error) throw new Error("Could not restore the session.");
        if (!session.data.session) {
          if (!disposed && current === generation.current)
            setState({ phase: "signedOut", admin: null, error: "" });
          return;
        }
        const identity = await client.auth.getUser();
        if (identity.error || !identity.data.user)
          throw new Error("Your session could not be verified. Sign in again.");
        const { data, error } = await client.rpc("admin_access");
        if (disposed || current !== generation.current) return;
        if (error && error.code !== "42501")
          throw new Error(
            "Could not verify administrator access. Check your connection and sign in again.",
          );
        if (error || !data || data.id !== identity.data.user.id) {
          signingOut.current = true;
          stopMonitoring();
          if (!disposed && current === generation.current)
            setState({
              phase: "signedOut",
              admin: null,
              error:
                "Access denied. An active administrator account is required.",
            });
          await client.auth.signOut({ scope: "local" });
          return;
        }
        if (disposed || current !== generation.current) return;
        setState({ phase: "ready", admin: data, error: "" });
        if (channel) void client.removeChannel(channel);
        channel = client
          .channel(`admin-account-${data.id}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "profiles",
              filter: `id=eq.${data.id}`,
            },
            () => {
              void verify();
            },
          )
          .subscribe();
      } catch (error) {
        if (!disposed && current === generation.current)
          setState({ phase: "signedOut", admin: null, error: error.message });
      }
    }
    verifyRef.current = verify;
    void verify();
    const subscription = client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        signingOut.current = true;
        stopMonitoring();
        generation.current++;
        setState((old) => ({
          phase: "signedOut",
          admin: null,
          error: old.error,
        }));
      } else if (event !== "INITIAL_SESSION" && !signingOut.current) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          void verify();
        }, 0);
      }
    }).data.subscription;
    const focus = () => {
      if (document.visibilityState === "visible") void verify();
    };
    document.addEventListener("visibilitychange", focus);
    return () => {
      disposed = true;
      generation.current++;
      stopMonitoring();
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", focus);
      verifyRef.current = null;
      stopRef.current = null;
    };
  }, [client]);
  async function login(email, password) {
    signingOut.current = false;
    setState({ phase: "checking", admin: null, error: "" });
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setState({
        phase: "signedOut",
        admin: null,
        error:
          error.code === "invalid_credentials"
            ? "Email or password is incorrect."
            : "Sign-in failed. Check your connection and credentials.",
      });
      return;
    }
    await verifyRef.current?.();
  }
  const deny = () => {
    signingOut.current = true;
    stopRef.current?.();
    generation.current++;
    setState({
      phase: "signedOut",
      admin: null,
      error: "Administrator access was revoked. Sign in again.",
    });
    void client.auth.signOut({ scope: "local" });
  };
  return (
    <Context.Provider value={{ ...state, client, login, logout, deny }}>
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
