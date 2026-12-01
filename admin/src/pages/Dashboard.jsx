import { useEffect, useState } from "react";
const labels = {
  customers: "Total customers",
  bikers: "Total bikers",
  rides: "Total rides",
  completed: "Completed rides",
  cancelled: "Cancelled rides",
  pending_complaints: "Pending complaints",
};
export default function Dashboard({ service }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    service
      .dashboard()
      .then((value) => {
        if (alive) {
          setData(value);
          setError("");
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [service, attempt]);
  return (
    <>
      <div className="page-heading">
        <h1>Dashboard</h1>
        <button disabled={loading} onClick={() => setAttempt(attempt + 1)}>
          Refresh statistics
        </button>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? <p role="status">{data ? "Refreshing statistics…" : "Loading statistics…"}</p> : null}
      <div className="stats" aria-busy={loading}>
        {data &&
          Object.entries(labels).map(([key, label]) => (
            <section key={key} className="stat">
              <p>{label}</p>
              <strong>{data[key]}</strong>
            </section>
          ))}
      </div>
    </>
  );
}
