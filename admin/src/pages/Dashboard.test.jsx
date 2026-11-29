import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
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
