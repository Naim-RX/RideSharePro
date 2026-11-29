export function createAdminService(client, onDenied = () => {}) {
  async function rpc(name, args) {
    const { data, error } = await client.rpc(name, args);
    if (error?.code === "42501") {
      onDenied();
      throw new Error(
        "Administrator access is unavailable. Sign in with an active administrator account.",
      );
    }
    if (error) {
      if (error.code === "23514")
        throw new Error(
          "The record changed or the requested action is invalid. Refresh before retrying.",
        );
      throw new Error(
        "The request could not be completed. Check your connection and retry.",
      );
    }
    return data;
  }
  return {
    access: () => rpc("admin_access"),
    dashboard: () => rpc("admin_dashboard"),
    list: (page, filters, cursor) =>
      rpc(
        page === "Customers" || page === "Bikers"
          ? "admin_accounts"
          : page === "Rides"
            ? "admin_rides"
            : "admin_complaints",
        {
          ...(page === "Customers" || page === "Bikers"
            ? { p_role: page === "Customers" ? "customer" : "biker" }
            : {}),
          p_search: filters.search.trim(),
          p_status: filters.status || null,
          p_before: cursor?.created_at || null,
          p_before_id: cursor?.id || null,
        },
      ),
    detail: (id) => rpc("admin_ride_detail", { p_ride_id: id }),
    status: (id, status) =>
      rpc("admin_set_account_status", { p_user_id: id, p_status: status }),
    review: (id, status, note) =>
      rpc("admin_review_complaint", {
        p_complaint_id: id,
        p_status: status,
        p_note: note.trim(),
      }),
  };
}
