# Staging setup status

Cloudflare account: the currently available owner account. Created a new D1 database named magical-housee-staging (7c7d079b-a46b-47fd-a888-a559aaf4e133). Applied the schema to that empty database and verified the nine base game tables. No production data was imported.

The staging Worker config worker/wrangler.staging.json binds only this D1 database, disables legacy Sites identity header trust and leaves Supabase authentication disabled until a new test project is configured. The Pages gateway requires an explicitly configured backend origin. Do not change production or Hostinger DNS.

Next: authenticate the intended GitHub account, create a private staging repository, upload only sanitized source, connect the repo to Cloudflare Pages, and configure the separately authorized test Supabase project and staging Worker secrets. Enable auth only after verifying the staging URL and separate DB binding. No production secrets or credentials should be copied.
