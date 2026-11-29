# Admin application

Separate React/Vite/Supabase JavaScript application. Configure the public values in `admin/.env`, then run `npm run admin:dev` from the root. Use only an active, trusted-provisioned administrator account. No service-role key belongs in the browser.

See [setup, provisioning and verification](../docs/admin-web.md). Build with `npm run admin:build`; unit tests with `npm run test:admin`; browser tests with `npm run test:browser --workspace=@rideshare/admin`.
