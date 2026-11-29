import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthProvider";
function Probe() {
  const auth = useAuth();
  return (
    <>
      <span>{auth.phase}</span>
      <span>{auth.error}</span>
      <button onClick={() => void auth.logout()}>Logout</button>
      {auth.admin ? <span>{auth.admin.name}</span> : null}
    </>
  );
}
function client(allowed = true) {
  return {
    auth: {
      getSession: async () => ({
        data: {
          session: { user: { id: "uid", user_metadata: { role: "admin" } } },
        },
      }),
      getUser: async () => ({ data: { user: { id: "uid" } } }),
      signOut: vi.fn(async () => ({ error: null })),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
    rpc: vi.fn(async () =>
      allowed
        ? { data: { id: "uid", name: "Verified Admin" } }
        : { error: { code: "42501" } },
    ),
    channel: () => ({
      on() {
        return this;
      },
      subscribe() {
        return this;
      },
    }),
    removeChannel: vi.fn(),
  };
}
test("editable metadata cannot authorize a customer as administrator", async () => {
  const sdk = client(false);
  render(
    <AuthProvider client={sdk}>
      <Probe />
    </AuthProvider>,
  );
  expect(
    await screen.findByText(
      "Access denied. An active administrator account is required.",
    ),
  ).toBeVisible();
  expect(screen.queryByText("Verified Admin")).not.toBeInTheDocument();
  expect(sdk.auth.signOut).toHaveBeenCalled();
});

test("logout blocks late profile events while sign-out is pending", async () => {
  const sdk = client();
  let changed, finish;
  sdk.channel = () => ({
    on(_event, _filter, callback) { changed = callback; return this; },
    subscribe() { return this; },
  });
  sdk.auth.signOut.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<AuthProvider client={sdk}><Probe /></AuthProvider>);
  await screen.findByText("Verified Admin");
  fireEvent.click(screen.getByRole("button", { name: "Logout" }));
  await act(async () => { changed(); });
  expect(screen.getByText("signedOut")).toBeVisible();
  expect(sdk.removeChannel).toHaveBeenCalled();
  await act(async () => { finish({ error: null }); });
});
test("verified identity and successful database gate unlock the application", async () => {
  const sdk = client();
  render(
    <AuthProvider client={sdk}>
      <Probe />
    </AuthProvider>,
  );
  expect(await screen.findByText("Verified Admin")).toBeVisible();
  await waitFor(() => expect(screen.getByText("ready")).toBeVisible());
  expect(sdk.rpc).toHaveBeenCalledWith("admin_access");
});
