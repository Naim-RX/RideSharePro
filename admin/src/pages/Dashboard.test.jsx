import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Dashboard from "./Dashboard";
test("renders the six authorized counts without charts", async () => {
  render(
    <Dashboard
      service={{
        dashboard: async () => ({
          customers: 12,
          bikers: 8,
          rides: 40,
          completed: 30,
          cancelled: 5,
          pending_complaints: 2,
        }),
      }}
    />,
  );
  expect(await screen.findByText("40")).toBeVisible();
  expect(screen.getByText("Pending complaints")).toBeVisible();
  expect(screen.getByText("2")).toBeVisible();
});

test("refresh retains statistics and blocks duplicate requests while showing progress", async () => {
  let finish;
  const stats = { customers: 12, bikers: 8, rides: 40, completed: 30, cancelled: 5, pending_complaints: 2 };
  const dashboard = vi.fn().mockResolvedValueOnce(stats).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<Dashboard service={{ dashboard }} />);
  await screen.findByText("40");
  fireEvent.click(screen.getByRole("button", { name: "Refresh statistics" }));
  expect(screen.getByRole("status")).toHaveTextContent("Refreshing statistics");
  expect(screen.getByText("40")).toBeVisible();
  expect(screen.getByRole("button", { name: "Refresh statistics" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Refresh statistics" }));
  expect(dashboard).toHaveBeenCalledTimes(2);
  await act(async () => { finish(stats); });
  expect(screen.getByRole("button", { name: "Refresh statistics" })).toBeEnabled();
});
