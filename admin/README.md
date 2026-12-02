# Admin application

Separate React/Vite/Supabase JavaScript application. Configure the public values in `admin/.env`, then run `npm run admin:dev` from the root. Use only an active, trusted-provisioned administrator account. No service-role key belongs in the browser.

See [setup, provisioning and verification](../docs/admin-web.md). Build with `npm run admin:build`; unit tests with `npm run test:admin`; browser tests with `npm run test:browser --workspace=@rideshare/admin`.

## Vercel deployment

Deploy the `admin` directory as the Vercel project root. `vercel.json` sets Vite's `dist` output, provides the SPA fallback required for browser routes, and sends restrictive browser security headers. It does not proxy Supabase or hold server credentials.

1. In Vercel, import this repository and set **Root Directory** to `admin`. Use `npm run build` and `dist` if Vercel does not detect the Vite defaults.
2. In Vercel → Settings → Environment Variables, create these values for **Production** and, if needed, Preview:
   - `VITE_SUPABASE_URL`: the HTTPS URL of the existing Supabase project.
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable client key (`sb_publishable_...`).
3. Do not add any other `VITE_` variable. The production build rejects unknown public names and service-role or secret keys.
4. Deploy, then add the exact Vercel production URL to Supabase Dashboard → Authentication → URL Configuration as the Site URL and an Additional Redirect URL. Add preview URLs only if their authentication flow is needed.

The dashboard uses password authentication and deliberately disables session detection from URLs. The redirect allowlist is prepared for a future password-reset or email-link flow; ordinary administrator login does not use it. Test the deployed site with a dedicated active administrator and then customer and biker accounts. Those non-admin accounts must be denied before any management records load.
