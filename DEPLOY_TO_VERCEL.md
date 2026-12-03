# Deploy the standalone RushBox Admin to Vercel

This archive is the independent Next.js admin project. It includes its own package.json, package-lock.json, source, assets and Vercel configuration. It does not contain the Node backend, Flutter app, database, installed dependencies, real environment files, credentials or build caches. Admin authentication, MFA, roles, finances, bank verification and all business operations remain on the existing Railway backend.

Backend: https://rushbox-production.up.railway.app

Deploy the matching latest backend changes on Railway before using recently added admin features, such as automatic partner withdrawal policies and mobile-device session management. This ZIP does not update the Railway backend.

## Deploy from a separate repository

1. Extract the ZIP into a new folder. Its root must contain package.json and vercel.json. Upload these extracted contents to a new Git repository. Do not upload the ZIP itself as the application source.
2. In Vercel, create a project and import that repository. Select:

   | Setting | Value |
   | --- | --- |
   | Framework preset | Next.js |
   | Root directory | ./ (the extracted project root) |
   | Node.js | 24.x |
   | Install command | npm ci --include=dev |
   | Build command | npm run build |
   | Output directory | Leave the Next.js preset default; do not set out, public or .next/standalone |
   | Start command | None; Vercel manages Next.js routes/functions |

   If deploying the existing full RushBox repository instead, use root directory admin. Never deploy the backend or Flutter folder as this Vercel project.
3. Add this Vercel environment variable for Production before deploying:

       RUSHBOX_BACKEND_URL=https://rushbox-production.up.railway.app

   This is server-side configuration; do not rename it NEXT_PUBLIC_RUSHBOX_BACKEND_URL. Do not copy Railway's database, Paystack, Termii, session encryption or LiveKit server secrets into Vercel. No other application environment variable is required for the admin package. .env.example is a template, not a real loaded environment file.
4. Deploy. Note the stable production URL assigned to the project, for example https://your-rushbox-admin.vercel.app. This is an example, not a reserved hostname.
5. In the Railway BACKEND service, set the exact final admin origin and the backend socket origin:

       ADMIN_ORIGIN=https://your-rushbox-admin.vercel.app
       ADMIN_SOCKET_URL=https://rushbox-production.up.railway.app

   Use your actual stable Vercel URL for ADMIN_ORIGIN, including https:// and no path or trailing slash. Redeploy/restart the Railway backend to apply its environment changes. Do not change database, payment, mobile application or encryption configuration.
6. Open that exact stable admin URL and sign in with your existing authorized admin account and authenticator. No new admin account or default password is created by the ZIP.

## Deploy directly with the Vercel CLI

From the extracted project directory:

    npx vercel link
    npx vercel env add RUSHBOX_BACKEND_URL production
    npx vercel --prod

When prompted for the environment value, enter https://rushbox-production.up.railway.app. Complete Vercel sign-in/project selection yourself. Configure ADMIN_ORIGIN and ADMIN_SOCKET_URL in Railway as above. Commands may create a .vercel linking directory locally; that directory is not included in this archive.

## Live maps, messages and calls

The browser requests ordinary admin APIs through /api/backend on the Vercel site. The Next.js server route forwards the existing secure session cookie, Origin and CSRF headers to Railway; responses are not cached. MFA/session validity and role permissions remain authoritative on the backend.

Socket.IO connects directly to Railway at /admin-socket.io using the backend's short-lived, one-use socket ticket. Do not set ADMIN_SOCKET_URL to the Vercel site, and do not run scripts/local-server.mjs on Vercel. The local custom server is unnecessary in this package. Existing HTTP polling remains available if realtime connections fail. Voice media stays on the existing LiveKit infrastructure.

Google Maps browser configuration is obtained through the authenticated /api/maps/config route. Add the final admin HTTPS hostname to the HTTP-referrer restrictions of the backend-configured Google browser key, for example https://your-rushbox-admin.vercel.app/*. Keep server API keys server-only and retain the Railway static outbound-IP restrictions. Do not put the server key in this project.

## Domains and preview deployments

Use the exact production alias or custom domain configured in Railway. A unique deployment URL or preview branch URL is a different browser origin and can be rejected with 403. This is an intentional backend protection. Do not allow all *.vercel.app origins or disable origin checking. For authenticated preview testing, use a separate staging backend with that preview origin configured.

If you add a custom admin domain later, verify it in Vercel, update Railway ADMIN_ORIGIN to the chosen hostname, update the Google browser-key referrers and use that hostname consistently. Keep a single canonical admin origin for login. Environment changes on Vercel require a new deployment; Railway environment changes require a backend redeploy/restart.

## Local verification from this package only

Use Node 24 and run inside the extracted folder:

    npm ci
    npm test
    npm run build
    npm run check

For a local standalone preview, create .env.local containing only RUSHBOX_BACKEND_URL (or export that environment variable), then run npm run dev. Local public-backend authentication still requires the backend to explicitly accept the local admin origin. Do not temporarily weaken production origin rules to make a local preview work; use a staging backend for authenticated development.

On Windows, the included scripts/next.mjs uses the existing packaged SWC WebAssembly fallback. On Vercel/Linux it uses the standard Next.js compiler. Vercel uses its Next.js build output, while existing Linux Docker builds in the original repository retain their standalone-output behavior.

## Troubleshooting

- 403 at sign-in: open the exact ADMIN_ORIGIN URL, check Railway's origin setting, redeploy the backend and clear stale site login cookies if needed. Verify the authorized staff account is active.
- Backend unavailable / 502 / 503: verify RUSHBOX_BACKEND_URL is present in the correct Vercel environment, redeploy, and confirm Railway is online. Do not use a laptop/LAN/old tunnel address. Vercel deliberately refuses an unset or insecure production backend URL.
- Page loads but no live updates: verify ADMIN_SOCKET_URL points to Railway, browser WebSocket access to Railway is allowed, and ADMIN_ORIGIN matches the browser hostname. Socket tickets and role checks remain required.
- Map error: check the Google Maps browser key's HTTP-referrer allowlist and enabled APIs. The admin package does not include Google server credentials.
- Upload too large: existing admin image uploads are limited to 1 MB; fleet documents to 3 MB before base64 encoding. Keep those current UI limits. Vercel's default function request-body limit is 4.5 MB. Larger imports need a separate reviewed upload architecture, not relaxed backend authentication.
- Long operation: proxy fetches retain their 30-second timeout and functions allow up to 60 seconds here. Review the durable backend result before retrying a financial operation; do not assume a timed-out browser request means no action happened.

The backend and its database/storage must remain online independently. This ZIP is a Next.js application with server routes, not a static single HTML file. No Vercel deployment, DNS change, backend environment change or real financial transaction is performed by preparing the archive.

References: [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs), [environment variables](https://vercel.com/docs/environment-variables), [Vercel function limits](https://vercel.com/docs/functions/limitations).

