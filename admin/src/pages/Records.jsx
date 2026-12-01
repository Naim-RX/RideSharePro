import { useEffect, useRef, useState } from "react";
import Dialog from "../components/Dialog";
const accountFilters = ["active", "suspended"],
  rideFilters = ["open", "assigned", "in_progress", "completed", "cancelled"],
  complaintFilters = ["pending", "reviewing", "resolved"];
const date = (value) => (value ? new Date(value).toLocaleString() : "—");
const fare = (row) =>
  `BDT ${Number(row.agreed_fare ?? row.expected_fare).toFixed(2)}`;
const label = (value) =>
  value?.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase()) || "—";
export default function Records({ page, service }) {
  const accounts = page === "Customers" || page === "Bikers";
  const [search, setSearch] = useState(""),
    [filters, setFilters] = useState({ search: "", status: "" }),
    [rows, setRows] = useState([]),
    [cursor, setCursor] = useState(null),
    [trail, setTrail] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [reload, setReload] = useState(0),
    [modal, setModal] = useState(null),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState("");
  const lock = useRef(false),
    alive = useRef(false),
    modalVersion = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);
    service
      .list(page, filters, cursor)
      .then((data) => {
        if (active) setRows(data || []);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, service, filters, cursor, reload]);
  async function details(row) {
    const current = ++modalVersion.current;
    setModal({ kind: "detail", title: "Ride details", data: null });
    setActionError("");
    try {
      const data = await service.detail(row.id);
      if (alive.current && current === modalVersion.current)
        setModal({ kind: "detail", title: "Ride details", data });
    } catch (e) {
      if (alive.current && current === modalVersion.current)
        setActionError(e.message);
    }
  }
  function manage(row, status) {
    modalVersion.current++;
    setNote(row.resolution_note || "");
    setActionError("");
    setModal({
      kind: accounts ? "account" : "complaint",
      title: accounts
        ? `${status === "suspended" ? "Suspend" : "Reactivate"} account?`
        : status === "reviewing"
          ? "Review complaint?"
          : "Resolve complaint?",
      row,
      status,
    });
  }
  async function confirm() {
    if (lock.current || !modal) return;
    if (
      modal.kind === "complaint" &&
      (note.trim().length < 3 || note.trim().length > 2000)
    ) {
      setActionError("Enter a note with 3–2000 characters.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setActionError("");
    try {
      if (modal.kind === "account")
        await service.status(modal.row.id, modal.status);
      else await service.review(modal.row.id, modal.status, note);
      if (alive.current) {
        setModal(null);
        setNotice("Change saved.");
        setReload((value) => value + 1);
      }
    } catch (e) {
      if (alive.current) setActionError(e.message);
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function filter(status) {
    setFilters({ search: search.trim(), status });
    setCursor(null);
    setTrail([]);
    setNotice("");
  }
  return (
    <>
      <div className="page-heading">
        <h1>{page}</h1>
        <button
          onClick={() => setReload(reload + 1)}
          disabled={loading || busy}
        >
          Refresh
        </button>
      </div>
      <form
        className="filters"
        onSubmit={(event) => {
          event.preventDefault();
          filter(filters.status);
        }}
      >
        <label>
          Search
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={100}
            placeholder={
              accounts
                ? "Name, email, mobile or ID"
                : page === "Rides"
                  ? "Route, participant or ride ID"
                  : "Reporter, category, description or ID"
            }
          />
        </label>
        <label>
          Status
          <select
            aria-label="Status"
            value={filters.status}
            onChange={(event) => filter(event.target.value)}
          >
            <option value="">All statuses</option>
            {(accounts
              ? accountFilters
              : page === "Rides"
                ? rideFilters
                : complaintFilters
            ).map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Search</button>
        <button type="button" disabled={busy || (!search && !filters.search && !filters.status)} onClick={() => {
          setSearch(""); setFilters({ search: "", status: "" }); setCursor(null); setTrail([]); setNotice("");
        }}>Clear filters</button>
      </form>
      {notice ? (
        <p role="status" className="success">
          {notice}
        </p>
      ) : null}
      {loading ? <p role="status">Loading {page.toLowerCase()}…</p> : null}
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
      {!loading && !error && !rows.length ? (
        <p className="empty">No matching {page.toLowerCase()}.</p>
      ) : null}
      {rows.length > 0 ? (
        <div className="table-wrap" role="region" aria-label={`${page} table, scroll horizontally for more columns`} tabIndex={0}>
          <table>
            <caption className="sr-only">{page}, newest first</caption>
            <thead>
              <tr>
                {(accounts
                  ? [
                      "Name",
                      "Email / mobile",
                      ...(page === "Bikers" ? ["Motorcycle"] : []),
                      "Status",
                      "Created",
                      "Action",
                    ]
                  : page === "Rides"
                    ? [
                        "Ride / participants",
                        "Route",
                        "Fare",
                        "Status",
                        "Created",
                        "Action",
                      ]
                    : [
                        "Reporter / category",
                        "Description",
                        "Status",
                        "Created",
                        "Action",
                      ]
                ).map((title) => (
                  <th key={title} scope="col">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {accounts ? (
                    <>
                      <td>
                        {row.full_name}
                        <small className="id">{row.id}</small>
                      </td>
                      <td>
                        {row.email}
                        <small>{row.mobile || "—"}</small>
                      </td>
                      {page === "Bikers" ? (
                        <td>
                          {row.motorcycle_model || "Not provided"}
                          <small>
                            {row.plate_number || "—"} ·{" "}
                            {row.is_online ? "Online" : "Offline"}
                          </small>
                        </td>
                      ) : null}
                      <td>
                        <span className={`badge ${row.account_status}`}>
                          {label(row.account_status)}
                        </span>
                      </td>
                      <td>{date(row.created_at)}</td>
                      <td>
                        <button
                          onClick={() =>
                            manage(
                              row,
                              row.account_status === "active"
                                ? "suspended"
                                : "active",
                            )
                          }
                        >
                          {row.account_status === "active"
                            ? "Suspend"
                            : "Reactivate"}
                        </button>
                      </td>
                    </>
                  ) : page === "Rides" ? (
                    <>
                      <td>
                        <span className="id">{row.id}</span>
                        <small>
                          {row.customer_name} / {row.biker_name || "Unassigned"}
                        </small>
                      </td>
                      <td>
                        {row.pickup_label}
                        <small>To: {row.destination_label}</small>
                      </td>
                      <td>{fare(row)}</td>
                      <td>
                        <span className={`badge ${row.status}`}>{label(row.status)}</span>
                      </td>
                      <td>{date(row.created_at)}</td>
                      <td>
                        <button
                          onClick={() => {
                            void details(row);
                          }}
                        >
                          View details
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        {row.reporter_name}
                        <small>{label(row.category)}</small>
                        <small className="id">{row.id}</small>
                      </td>
                      <td>
                        <span className="description">{row.description}</span>
                        {row.resolution_note ? (
                          <small>Response: {row.resolution_note}</small>
                        ) : null}
                        {row.ride_id ? (
                          <small className="id">Ride: {row.ride_id}</small>
                        ) : null}
                      </td>
                      <td>
                        <span className={`badge ${row.status}`}>{label(row.status)}</span>
                      </td>
                      <td>{date(row.created_at)}</td>
                      <td>
                        {row.status === "resolved" ? (
                          <span>Resolved {date(row.resolved_at)}</span>
                        ) : (
                          <div className="actions">
                            {row.status === "pending" ? (
                              <button onClick={() => manage(row, "reviewing")}>
                                Review
                              </button>
                            ) : null}
                            <button onClick={() => manage(row, "resolved")}>
                              Resolve
                            </button>
                          </div>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <div className="pagination">
        <button
          disabled={loading || !trail.length}
          onClick={() => {
            setCursor(trail.at(-1));
            setTrail(trail.slice(0, -1));
          }}
        >
          Previous
        </button>
        <span aria-live="polite">Page {trail.length + 1} · up to 25 records</span>
        <button
          disabled={loading || rows.length !== 25}
          onClick={() => {
            setTrail([...trail, cursor]);
            setCursor(rows.at(-1));
          }}
        >
          Next
        </button>
      </div>
      {modal ? (
        <Dialog
          title={modal.title}
          busy={busy}
          onClose={() => {
            if (!lock.current) {
              modalVersion.current++;
              setModal(null);
            }
          }}
        >
          {modal.kind === "detail" ? (
            modal.data ? (
              <dl>
                {Object.entries(modal.data).map(([key, value]) => (
                  <div key={key}>
                    <dt>{label(key)}</dt>
                    <dd>
                      {key.endsWith("_at")
                        ? date(value)
                        : key.endsWith("_fare") && value != null
                          ? `BDT ${Number(value).toFixed(2)}`
                          : key === "status"
                            ? label(value)
                            : (value ?? "—")}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : !actionError ? (
              <p role="status">Loading ride details…</p>
            ) : null
          ) : (
            <>
              <p>
                {modal.kind === "account"
                    ? `${modal.row.full_name} (${modal.row.email || modal.row.id}): ${label(modal.row.account_status)} → ${label(modal.status)}`
                  : modal.row.description}
              </p>
              {modal.kind === "account" && modal.status === "suspended" ? (
                <p className="muted">
                  Suspension denies protected operations and takes a biker
                  offline. Existing rides keep their current status.
                </p>
              ) : null}
              {modal.kind === "complaint" ? (
                <label>
                  Administrator note
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={2000}
                    disabled={busy}
                    rows={4}
                  />
                </label>
              ) : null}
              <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  void confirm();
                }}
              >
                {busy ? "Saving…" : "Confirm change"}
              </button>
            </>
          )}
          {actionError ? (
            <p className="error" role="alert">
              {actionError}
            </p>
          ) : null}
        </Dialog>
      ) : null}
    </>
  );
}
