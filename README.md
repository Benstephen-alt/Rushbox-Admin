# RushBox Admin

For the independent Vercel ZIP deployment, follow [DEPLOY_TO_VERCEL.md](DEPLOY_TO_VERCEL.md).

Independent Next.js / TypeScript administration frontend. It uses the existing
RushBox Node backend through a same-origin server proxy. It has no independent
database and never exposes backend credentials to the browser.

## Local deployment

From the repository root:

```powershell
npm install
npm install --prefix admin
npm run build:admin
npm run start:https
```

In another terminal:

```powershell
npm run start:admin
```

Open **http://127.0.0.1:3200** on this computer. The launcher trusts only the
existing RushBox test CA for the backend connection and connects to
`https://localhost:3443`. It does not disable TLS verification. Without a local
CA it defaults to the HTTP backend at port 3000; start `npm start` in that case.
Use `RUSHBOX_BACKEND_URL` to select another backend explicitly.

Sign in using an existing authorized admin account. On first login, scan the
QR code in an authenticator and enter its current code. The account owner must
complete enrollment. There is no public admin signup. New staff access is granted
to an existing account by a super admin in **Team & access**. Staff roles do not
duplicate customer accounts or grant mobile-app admin privileges.

The local website binds only to loopback. When using the default HTTP loopback
admin origin, the backend also refuses admin API requests from non-loopback
addresses. Customer/partner Android HTTPS testing continues at the existing
port 3443. The admin website is independent of that application.

## Configuration

- `RUSHBOX_BACKEND_URL`: private server-side backend URL, in the Next process.
- `ADMIN_ORIGIN`: exact admin website origin, in the backend process. Defaults
  to `http://127.0.0.1:3200`; non-loopback origins require HTTPS.
- `ADMIN_SOCKET_URL`: browser-reachable socket origin, in the backend. Set it
  to `http://127.0.0.1:3200` for the local same-origin WebSocket proxy. Public
  deployments may use their HTTPS backend socket origin instead.
- `NODE_EXTRA_CA_CERTS`: optional trusted local CA path, set automatically by
  the local launcher. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

Production cookies are Secure whenever `ADMIN_ORIGIN` is HTTPS. Local loopback
HTTP is an explicit development exception. No wildcard CORS is enabled. Socket
connections require the configured origin and a one-use, fifteen-second ticket
obtained through the authenticated proxy. Socket access is revoked when staff
access or sessions expire. HTTP polling remains available if WebSockets fail.

## Build and deploy

```powershell
npm run check --prefix admin
npm run build:admin
npm test
npm run check
```

Windows builds use the packaged WebAssembly SWC compiler and webpack because
Windows Application Control blocks native SWC here. Linux uses the normal native
compiler. The local launcher runs a custom Next server with a WebSocket proxy;
Linux Docker builds produce Next's
standalone output. The Docker build context must be `admin/`.

Vercel may use `admin/` as the project root with the standard Next.js preset.
Set the private backend URL there, and configure the backend's exact HTTPS
admin origin and public socket URL. The backend still needs persistent storage
and its encryption key; do not deploy its SQLite database onto ephemeral storage.
Replace demo account credentials before any public exposure. This repository
does not provision a production domain, payment gateway, TURN service, monitoring
account or cloud hosting automatically.

See [the architecture and implementation status](../docs/admin-portal.md).
