import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Records from "./Records";

test("clear filters resets search, status and cursor for an accessible table", async () => {
  const list = vi.fn(async () => [{ id: "uid", full_name: "Customer", account_status: "active" }]);
  render(<Records page="Customers" service={{ list }} />);
  await screen.findByRole("region", { name: /Customers table/ });
  fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Customer" } });
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "active" } });
  await waitFor(() => expect(list).toHaveBeenLastCalledWith("Customers", { search: "Customer", status: "active" }, null));
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => expect(list).toHaveBeenLastCalledWith("Customers", { search: "", status: "" }, null));
  expect(screen.getByLabelText("Search")).toHaveValue("");
  expect(screen.getByLabelText("Status")).toHaveValue("");
  expect(screen.getByRole("region", { name: /Customers table/ })).toHaveAttribute("tabindex", "0");
});

test("loading hides empty state and failed management preserves a retryable dialog", async () => {
  let resolveList, rejectAction;
  const service = {
    list: () => new Promise(resolve => { resolveList = resolve; }),
    status: vi.fn(() => new Promise((_resolve, reject) => { rejectAction = reject; })),
  };
  render(<Records page="Customers" service={service} />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading customers");
  expect(screen.queryByText("No matching customers.")).not.toBeInTheDocument();
  await act(async () => { resolveList([{ id: "uid", full_name: "Customer", account_status: "active" }]); });
  fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  await act(async () => { rejectAction(new Error("Connection unavailable. Retry.")); });
  expect(screen.getByRole("alert")).toHaveTextContent("Connection unavailable");
  expect(screen.getByRole("button", { name: "Confirm change" })).toBeEnabled();
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(service.status).toHaveBeenCalledTimes(1);
});
test('closing pending ride details prevents a late response reopening the dialog',async()=>{
 let resolve;
 const service={list:async()=>[{id:'ride',customer_name:'Customer',pickup_label:'Gate',destination_label:'Library',status:'open',expected_fare:150,created_at:'2026-11-29T00:00:00Z'}],detail:()=>new Promise(done=>{resolve=done;})};
 render(<Records page="Rides" service={service}/>);fireEvent.click(await screen.findByRole('button',{name:'View details'}));fireEvent.click(screen.getByRole('button',{name:'Close'}));await act(async()=>{resolve({id:'ride',status:'open'});});expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
test("account search and suspension need confirmation, then refresh authoritative rows", async () => {
  let status = "active";
  const service = {
    list: vi.fn(async () => [
      {
        id: "uid",
        full_name: "Test Customer",
        email: "test@example.invalid",
        mobile: "01700000001",
        account_status: status,
        created_at: "2026-11-29T00:00:00Z",
      },
    ]),
    status: vi.fn(async () => {
      status = "suspended";
    }),
  };
  render(<Records page="Customers" service={service} />);
  fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
  expect(service.status).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(service.status).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  expect(
    await screen.findByRole("button", { name: "Reactivate" }),
  ).toBeVisible();
  expect(service.status).toHaveBeenCalledWith("uid", "suspended");
  fireEvent.change(screen.getByLabelText("Search"), {
    target: { value: "Test" },
  });
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "suspended" },
  });
  await waitFor(() =>
    expect(service.list).toHaveBeenLastCalledWith(
      "Customers",
      { search: "Test", status: "suspended" },
      null,
    ),
  );
});
test("complaint resolution validates note and uses restricted service action", async () => {
  let resolved = false;
  const service = {
    list: async () => [
      {
        id: "complaint",
        reporter_name: "Reporter",
        description: "Private complaint text.",
        status: resolved ? "resolved" : "pending",
        category: "fare",
        created_at: "2026-11-29T00:00:00Z",
      },
    ],
    review: vi.fn(async () => {
      resolved = true;
    }),
  };
  render(<Records page="Complaints" service={service} />);
  fireEvent.click(await screen.findByRole("button", { name: "Resolve" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("3–2000");
  expect(service.review).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Administrator note"), {
    target: { value: "Issue resolved." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  await waitFor(() =>
    expect(service.review).toHaveBeenCalledWith(
      "complaint",
      "resolved",
      "Issue resolved.",
    ),
  );
  expect(await screen.findByText("Change saved.")).toBeVisible();
});
test("empty and failed queries show distinct states", async () => {
  const service = {
    list: vi
      .fn()
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockResolvedValue([]),
  };
  render(<Records page="Rides" service={service} />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Network unavailable",
  );
  expect(screen.queryByText("No matching rides.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("No matching rides.")).toBeVisible();
});
test("Next and Previous use compound cursors and search resets pagination", async () => {
  const rows = Array.from({ length: 25 }, (_, index) => ({
    id: String(index),
    full_name: `Customer ${index}`,
    created_at: "2026-11-29T00:00:00Z",
    account_status: "active",
  }));
  const list = vi.fn(async (_page, _filter, cursor) =>
    cursor ? [{ ...rows[0], id: "next", full_name: "Next page" }] : rows,
  );
  render(<Records page="Customers" service={{ list }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
  expect(await screen.findByText("Next page")).toBeVisible();
  expect(list).toHaveBeenLastCalledWith(
    "Customers",
    { search: "", status: "" },
    rows[24],
  );
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(await screen.findByText("Customer 24")).toBeVisible();
  expect(list).toHaveBeenLastCalledWith(
    "Customers",
    { search: "", status: "" },
    null,
  );
});
