import { test, expect } from "@playwright/test";
async function backend(page, { allowed = true } = {}) {
  const user = {
    id: "93000000-0000-4000-8000-000000000001",
    email: "admin@example.invalid",
    aud: "authenticated",
    role: "authenticated",
    user_metadata: { role: allowed ? "customer" : "admin" },
  };
  let status = "active",
    complaintStatus = "pending";
  const calls = [];
  const token = `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: user.id, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.test-signature`;
  await page.routeWebSocket("**/realtime/v1/websocket*", (socket) =>
    socket.close(),
  );
  await page.route("**/auth/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({
      json: path.endsWith("/user")
        ? user
        : path.endsWith("/logout")
          ? {}
          : {
              access_token: token,
              refresh_token: "browser-test-refresh-token",
              expires_in: 3600,
              token_type: "bearer",
              user,
            },
    });
  });
  await page.route("**/rest/v1/rpc/**", async (route) => {
    const rpc = new URL(route.request().url()).pathname.split("/").at(-1),
      args = route.request().postDataJSON();
    calls.push({ rpc, args });
    if (!allowed)
      return route.fulfill({
        status: 403,
        json: { code: "42501", message: "Active administrator required" },
      });
    let data;
    if (rpc === "admin_access")
      data = { id: user.id, name: "Browser Test Administrator" };
    else if (rpc === "admin_dashboard")
      data = {
        customers: 2,
        bikers: 2,
        rides: 2,
        completed: 1,
        cancelled: 1,
        pending_complaints: complaintStatus === "pending" ? 1 : 0,
      };
    else if (rpc === "admin_accounts")
      data =
        args.p_search === "missing"
          ? []
          : [
              {
                id: "10000000-0000-4000-8000-000000000001",
                full_name:
                  args.p_role === "customer"
                    ? "Browser Customer"
                    : "Browser Biker",
                email: "person@example.invalid",
                mobile: "01700000001",
                account_status: status,
                created_at: "2026-11-29T00:00:00Z",
                motorcycle_model: "Honda",
                plate_number: "TEST-001",
                is_online: false,
              },
            ];
    else if (rpc === "admin_set_account_status") {
      status = args.p_status;
      data = null;
    } else if (rpc === "admin_rides")
      data = [
        {
          id: "40000000-0000-4000-8000-000000000001",
          customer_name: "Browser Customer",
          biker_name: "Browser Biker",
          pickup_label: "Campus gate",
          destination_label: "Library",
          status: "completed",
          expected_fare: 180,
          agreed_fare: 150,
          created_at: "2026-11-29T00:00:00Z",
        },
      ];
    else if (rpc === "admin_ride_detail")
      data = {
        id: args.p_ride_id,
        status: "completed",
        customer: "Browser Customer",
        biker: "Browser Biker",
        pickup: "Campus gate",
        destination: "Library",
        agreed_fare: 150,
      };
    else if (rpc === "admin_complaints")
      data = [
        {
          id: "70000000-0000-4000-8000-000000000001",
          reporter_name: "Browser Customer",
          category: "fare",
          description: "The fare needs review.",
          status: complaintStatus,
          created_at: "2026-11-29T00:00:00Z",
        },
      ];
    else if (rpc === "admin_review_complaint") {
      complaintStatus = args.p_status;
      data = null;
    }
    return route.fulfill({ json: data });
  });
  calls.deny = () => {
    allowed = false;
  };
  return calls;
}
async function login(page) {
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("TestPassword123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("Midnight Blue layouts remain readable at desktop and narrow widths", async ({ page }) => {
  await backend(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toHaveCSS("background-color", "rgb(23, 59, 103)");
  await login(page);
  for (const width of [1365, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ["Dashboard", "Customers", "Bikers", "Rides", "Complaints"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
      if (name === "Dashboard") await expect(page.locator(".stat")).toHaveCount(6);
      else await expect(page.locator("tbody tr")).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.getByRole("button", { name: "Logout", exact: true }).evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
      await page.screenshot({ path: `.expo/verification/admin-browser/midnight-${name.toLowerCase()}-${width}.png`, fullPage: true });
    }
  }
});
test("complete administrator table/confirmation/filter/detail/logout flow in browser", async ({
  page,
}) => {
  const calls = await backend(page);
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Pending complaints", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Browser Customer", exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  expect(
    calls.filter((c) => c.rpc === "admin_set_account_status"),
  ).toHaveLength(0);
  await page.getByRole("button", { name: "Suspend", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm change", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reactivate", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Status", { exact: true }).selectOption("suspended");
  await page.getByRole("button", { name: "Bikers", exact: true }).click();
  await expect(page.getByText("Honda", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Rides", exact: true }).click();
  await page.getByLabel("Search", { exact: true }).fill("Library");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: "View details", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("BDT 150.00");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Complaints", exact: true }).click();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByLabel("Administrator note").fill("Review in progress.");
  await page.getByRole("button", { name: "Confirm change" }).click();
  await page.getByRole("button", { name: "Resolve", exact: true }).click();
  await page.getByLabel("Administrator note").fill("Fare complaint resolved.");
  await page.getByRole("button", { name: "Confirm change" }).click();
  await expect(
    page.getByRole("button", { name: "Resolve", exact: true }),
  ).not.toBeVisible();
  await page.screenshot({
    path: ".expo/verification/admin-browser/complaints.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
test("forged administrator metadata cannot unlock any management page", async ({
  page,
}) => {
  await backend(page, { allowed: false });
  await login(page);
  await expect(page.getByRole("alert")).toContainText("active administrator");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).not.toBeVisible();
});
test("revoked administrator access clears protected data on the next operation", async ({
  page,
}) => {
  const calls = await backend(page);
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  calls.deny();
  await page.getByRole("button", { name: "Refresh statistics" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).not.toBeVisible();
});
test("invalid credentials show a clear login error", async ({ page }) => {
  await backend(page);
  await page.route("**/auth/v1/token*", (route) =>
    route.fulfill({
      status: 400,
      json: {
        code: "invalid_credentials",
        error_code: "invalid_credentials",
        msg: "Invalid login credentials",
      },
    }),
  );
  await login(page);
  await expect(page.getByRole("alert")).toContainText(
    "Email or password is incorrect.",
  );
});
