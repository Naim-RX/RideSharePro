import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_"),
    key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (
    Object.keys(env).some(
      (name) =>
        !["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"].includes(name),
    )
  )
    throw new Error(
      "Only the public Supabase URL and publishable key may use the VITE_ prefix in this application.",
    );
  if (key && !key.startsWith("sb_publishable_")) {
    let role;
    try {
      role = JSON.parse(
        Buffer.from(key.split(".")[1], "base64url").toString(),
      ).role;
    } catch {
      /* Invalid keys are rejected below. */
    }
    if (role !== "anon")
      throw new Error(
        "Admin configuration must use a publishable or legacy anon key, never a secret/service-role key.",
      );
  }
  return {
    plugins: [react()],
    server: { host: "127.0.0.1" },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.js"],
      include: ["src/**/*.test.{js,jsx}"],
    },
  };
});
