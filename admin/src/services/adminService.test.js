import { expect, test, vi } from "vitest";
import { createAdminService } from "./adminService";
test("account search uses server role filter and bounded compound cursor", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: [] });
  await createAdminService({ rpc }).list(
    "Bikers",
    { search: " Rider ", status: "suspended" },
    { created_at: "time", id: "id" },
  );
  expect(rpc).toHaveBeenCalledWith("admin_accounts", {
    p_role: "biker",
    p_search: "Rider",
    p_status: "suspended",
    p_before: "time",
    p_before_id: "id",
  });
});
test("management forwards only the allowed RPC arguments", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: null });
  const service = createAdminService({ rpc });
  await service.status("id", "suspended");
  await service.review("id", "resolved", " Note ");
  expect(rpc.mock.calls).toEqual([
    ["admin_set_account_status", { p_user_id: "id", p_status: "suspended" }],
    [
      "admin_review_complaint",
      { p_complaint_id: "id", p_status: "resolved", p_note: "Note" },
    ],
  ]);
});
test("access denial clears the protected application and hides database details", async () => {
  const deny = vi.fn();
  await expect(
    createAdminService(
      {
        rpc: async () => ({
          error: { code: "42501", message: "private detail" },
        }),
      },
      deny,
    ).dashboard(),
  ).rejects.toThrow("Administrator access");
  expect(deny).toHaveBeenCalledOnce();
});
