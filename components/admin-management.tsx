"use client";
import { useMemo, useState } from "react";
import { parseHundredths, displayHundredths } from "./financial-inputs.mjs";
type Data = Record<string, any>;
type Props = {
  section: string;
  data: Data;
  csrf: string;
  userId: string;
  api: (path: string, body?: Data, csrf?: string) => Promise<any>;
  done: () => void;
};
const date = (value: unknown) =>
  value ? new Date(value as number).toLocaleString() : "Not recorded";
function PermissionPicker({
  catalog,
  selected,
  change,
  disabled = false,
}: {
  catalog: Data[];
  selected: string[];
  change: (values: string[]) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const groups = useMemo(
    () => [
      ...new Set(
        catalog
          .filter(
            (p) =>
              !p.id.startsWith("administration.") &&
              (p.label + " " + p.module).toLowerCase().includes(query.toLowerCase()),
          )
          .map((p) => p.module),
      ),
    ],
    [catalog, query],
  );
  return (
    <section className="rbac-permissions">
      <label>
        Search permissions
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search responsibilities…"
        />
      </label>
      <p>{selected.length} permissions selected</p>
      {groups.map((group) => {
        const entries = catalog.filter(
          (p) =>
            p.module === group &&
            !p.id.startsWith("administration.") &&
            (p.label + " " + p.module).toLowerCase().includes(query.toLowerCase()),
        );
        const all = entries.every((p) => selected.includes(p.id));
        return (
          <fieldset key={group}>
            <legend>{group}</legend>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() =>
                change(
                  all
                    ? selected.filter((id) => !entries.some((p) => p.id === id))
                    : [...new Set([...selected, ...entries.map((p) => p.id)])],
                )
              }
            >
              {all ? "Deselect group" : "Select group"}
            </button>
            <div className="rbac-checks">
              {entries.map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    disabled={disabled}
                    onChange={(e) =>
                      change(
                        e.target.checked
                          ? [...selected, p.id]
                          : selected.filter((id) => id !== p.id),
                      )
                    }
                  />
                  {p.label}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </section>
  );
}
export default function AdminManagement({
  section,
  data,
  csrf,
  userId,
  api,
  done,
}: Props) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<Data | null>(null);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invitation, setInvitation] = useState("");
  const [detail, setDetail] = useState<Data | null>(null);
  const accounts: Data[] = data.accounts || [];
  const roles: Data[] = data.roles || [];
  const catalog: Data[] = data.permissions || [];
  async function action(route: string, body: Data) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(route, body, csrf);
      done();
      return result;
    } catch (failure) {
      setError((failure as Error).message);
      throw failure;
    } finally {
      setBusy(false);
    }
  }
  function edit(record: Data | null, kind: string) {
    setEditor(record ? { ...record, editorKind: kind } : { editorKind: kind });
    setRoleIds(record?.roleIds || ["CUSTOM_ADMIN"]);
    setPermissions(
      record?.individualPermissions || (kind === "role" ? record?.permissions || [] : []),
    );
    setError("");
  }
  const filtered = accounts.filter(
    (a) =>
      (a.name + " " + a.email + " " + a.phone)
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!roleFilter || a.roleIds.includes(roleFilter)) &&
      (!status || a.status === status),
  );
  const effective = [
    ...new Set([
      ...roles.filter((r) => roleIds.includes(r.id)).flatMap((r) => r.permissions),
      ...permissions,
    ]),
  ];
  return (
    <div className="admin-management">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="success-notice" role="status">
          {notice}
        </p>
      )}
      {section === "rbac-accounts" && (
        <>
          <div className="metrics">
            {[
              ["Total administrators", accounts.length],
              [
                "Active administrators",
                accounts.filter((a) => a.status === "Active").length,
              ],
              [
                "Suspended administrators",
                accounts.filter((a) => a.status === "Suspended").length,
              ],
              [
                "Pending invitations",
                (data.invitations || []).filter((i: Data) => i.status === "PENDING")
                  .length,
              ],
            ].map(([label, value]) => (
              <article className="metric" key={String(label)}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
          </div>
          <section className="panel">
            <div className="save-row">
              <h2>Administrator accounts</h2>
              <button className="primary" onClick={() => edit(null, "invite")}>
                Create Admin
              </button>
            </div>
            <div className="settings-grid">
              <label>
                Search administrators
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, email or phone"
                />
              </label>
              <label>
                Role
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="">All roles</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  <option>Active</option>
                  <option>Suspended</option>
                </select>
              </label>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      "Administrator",
                      "Contact",
                      "Roles",
                      "Status",
                      "Last login",
                      "Created",
                      "Actions",
                    ].map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr key={a.userId}>
                      <td>
                        <span className="rbac-avatar">
                          {a.profileImageId ? (
                            <img
                              src={`/api/backend/rbac/avatar/${a.profileImageId}`}
                              alt=""
                            />
                          ) : (
                            a.name
                              .split(" ")
                              .map((part: string) => part[0])
                              .slice(0, 2)
                              .join("")
                          )}
                        </span>
                        <strong>{a.name}</strong>
                        {a.primary && <small> · Protected owner</small>}
                      </td>
                      <td>
                        {a.email || "Not provided"}
                        <br />
                        {a.phone || "Not provided"}
                      </td>
                      <td>
                        {a.roleNames.map((name: string) => (
                          <span className="rbac-badge" key={name}>
                            {name}
                          </span>
                        ))}
                      </td>
                      <td>
                        <span className="rbac-badge">{a.status}</span>
                      </td>
                      <td>{date(a.lastLoginAt)}</td>
                      <td>{date(a.createdAt)}</td>
                      <td>
                        <details className="rbac-actions">
                          <summary>Manage</summary>
                          <button onClick={() => setDetail(a)}>View details</button>
                          <button onClick={() => edit(a, "account")}>
                            Edit profile & permissions
                          </button>
                          <button
                            disabled={busy || a.primary || a.userId === userId}
                            onClick={async () => {
                              if (
                                !confirm(
                                  `${a.status === "Active" ? "Suspend" : "Reactivate"} ${a.name}? Access changes take effect immediately.`,
                                )
                              )
                                return;
                              try {
                                await action("rbac/accounts", {
                                  userId: a.userId,
                                  active: a.status !== "Active",
                                });
                              } catch {}
                            }}
                          >
                            {a.status === "Active" ? "Suspend" : "Reactivate"}
                          </button>
                          <button
                            disabled={busy || a.primary}
                            onClick={() => edit({ ...a, recovery: true }, "invite")}
                          >
                            Initiate secure recovery
                          </button>
                          <button
                            disabled={busy}
                            onClick={async () => {
                              if (!confirm(`Revoke all portal sessions for ${a.name}?`))
                                return;
                              try {
                                await action("rbac/revoke-sessions", {
                                  userId: a.userId,
                                });
                              } catch {}
                            }}
                          >
                            Revoke sessions
                          </button>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filtered.length && <p>No administrators match these filters.</p>}
            </div>
          </section>
          <section className="panel">
            <h2>Invitations</h2>
            <p>
              Invitations expire after 24 hours. Identity verification and authenticator
              enrollment are required before portal access.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th>Expires</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.invitations || []).map((i: Data) => (
                    <tr key={i.id}>
                      <td>
                        {i.firstName} {i.lastName}
                        {i.recovery && " · Account recovery"}
                      </td>
                      <td>
                        {i.email}
                        <br />
                        {i.phone}
                      </td>
                      <td>{String(i.status).toLowerCase().replaceAll("_", " ")}</td>
                      <td>{date(i.expiresAt)}</td>
                      <td>
                        {i.status === "PENDING" && (
                          <button
                            disabled={busy}
                            onClick={async () => {
                              if (!confirm("Revoke this invitation?")) return;
                              try {
                                await action("rbac/invitations/revoke", { id: i.id });
                              } catch {}
                            }}
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {section === "rbac-roles" && (
        <section className="panel">
          <div className="save-row">
            <h2>Roles & Permissions</h2>
            <button className="primary" onClick={() => edit(null, "role")}>
              Create custom role
            </button>
          </div>
          <p>
            Permissions are combined across assigned roles and individual grants.
            Unassigned actions are denied.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Description</th>
                  <th>Permissions</th>
                  <th>Administrators</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      {r.protected && <small> · Protected</small>}
                    </td>
                    <td>{r.description || "Not provided"}</td>
                    <td>{r.permissions.length}</td>
                    <td>
                      {r.administrators.length
                        ? accounts
                            .filter((a) => r.administrators.includes(a.userId))
                            .map((a) => a.name)
                            .join(", ")
                        : "Not assigned"}
                    </td>
                    <td>{r.archived ? "Archived" : "Available"}</td>
                    <td>
                      <button
                        onClick={() =>
                          setDetail({ name: r.name, permissions: r.permissions })
                        }
                      >
                        View permissions
                      </button>
                      {!r.protected && (
                        <button onClick={() => edit(r, "role")}>Edit</button>
                      )}
                      <button
                        onClick={() =>
                          edit(
                            {
                              name: r.name + " copy",
                              description: r.description,
                              permissions: r.permissions.filter(
                                (p: string) => !p.startsWith("administration."),
                              ),
                            },
                            "role",
                          )
                        }
                      >
                        Duplicate
                      </button>
                      {!r.protected && !r.archived && !r.administrators.length && (
                        <button
                          disabled={busy}
                          onClick={async () => {
                            if (!confirm(`Archive ${r.name}?`)) return;
                            try {
                              await action("rbac/roles", { ...r, archived: true });
                            } catch {}
                          }}
                        >
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {section === "rbac-security" && (
        <>
          <section className="panel">
            <h2>Security & Sessions</h2>
            <p>
              All portal accounts require an authenticator. Sensitive financial actions
              require authentication verified within five minutes.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Administrator</th>
                    <th>Signed in</th>
                    <th>Expires</th>
                    <th>Address</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.sessions || []).map((s: Data) => (
                    <tr key={s.id}>
                      <td>{s.account}</td>
                      <td>{date(s.issuedAt)}</td>
                      <td>{date(s.expiresAt)}</td>
                      <td>{s.ip}</td>
                      <td>{s.active ? "Active" : "Expired or revoked"}</td>
                      <td>
                        <button
                          disabled={busy || !s.active}
                          onClick={async () => {
                            if (!confirm("Revoke this administrator session?")) return;
                            try {
                              await action("rbac/session/revoke", { id: s.id });
                            } catch {}
                          }}
                        >
                          Revoke session
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Mobile device sessions</h2>
            <p>
              Biometric device credentials are enrolled by the user on their phone.
              Revocation ends both ordinary and biometric sessions on that installation.
              No tokens or biometric data are displayed.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Credential</th>
                    <th>Mode</th>
                    <th>Session window begins</th>
                    <th>Last renewed</th>
                    <th>Expires</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.mobileSessions || []).map((s: Data) => (
                    <tr key={s.id}>
                      <td>{s.account}</td>
                      <td>{s.kind}</td>
                      <td>{s.mode}</td>
                      <td>{date(s.issuedAt)}</td>
                      <td>{date(s.lastUsedAt)}</td>
                      <td>{date(s.expiresAt)}</td>
                      <td>{s.active ? "Active" : "Expired or revoked"}</td>
                      <td>
                        <button
                          disabled={busy || !s.active}
                          onClick={async () => {
                            if (
                              !confirm(
                                "Revoke this phone's RushBox sessions? The user will need to sign in with their password.",
                              )
                            )
                              return;
                            try {
                              await action("rbac/mobile-session/revoke", { id: s.id });
                            } catch {}
                          }}
                        >
                          Revoke device
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Financial approval policy</h2>
            <p>
              Single-admin operation remains available. When dual approval is enabled,
              actions at or above the configured thresholds require a different authorized
              reviewer. This does not enable payouts or change Paystack verification.
            </p>
            <form
              key={data.approvalPolicy.revision}
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                try {
                  const thresholdsKobo = Object.fromEntries(
                    [
                      "withdrawals",
                      "settlements",
                      "refunds",
                      "walletAdjustments",
                      "highValuePayouts",
                    ].map((key) => [key, parseHundredths(form.get(key))]),
                  );
                  if (
                    !confirm(
                      "Save this financial approval policy? Existing payment and payout approval flags remain unchanged.",
                    )
                  )
                    return;
                  await action("rbac/approval-policy", {
                    enabled: form.get("enabled") === "on",
                    revision: data.approvalPolicy.revision,
                    thresholdsKobo,
                    reason: form.get("reason"),
                  });
                  setNotice("Financial approval policy saved.");
                } catch (failure) {
                  setError((failure as Error).message);
                }
              }}
            >
              <label>
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={data.approvalPolicy.enabled}
                />
                Require dual approval at the thresholds below
              </label>
              <div className="settings-grid">
                {[
                  ["withdrawals", "Driver and rider withdrawals"],
                  ["settlements", "Restaurant settlements"],
                  ["refunds", "Refunds"],
                  ["walletAdjustments", "Manual wallet adjustments"],
                  ["highValuePayouts", "High-value payouts"],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label} threshold (₦)
                    <input
                      type="number"
                      name={key}
                      min="0"
                      step="0.01"
                      required
                      defaultValue={displayHundredths(
                        data.approvalPolicy.thresholdsKobo[key],
                      )}
                    />
                  </label>
                ))}
              </div>
              <label>
                Reason
                <input name="reason" required minLength={10} maxLength={1000} />
              </label>
              <button className="primary" disabled={busy}>
                Save approval policy
              </button>
            </form>
          </section>
        </>
      )}
      {editor && (
        <div className="rbac-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="rbac-editor-heading"
            className="panel rbac-dialog"
          >
            <div className="save-row">
              <h2 id="rbac-editor-heading">
                {editor.editorKind === "role"
                  ? editor.id
                    ? "Edit role"
                    : "Create role"
                  : editor.editorKind === "account"
                    ? "Edit administrator"
                    : editor.recovery
                      ? "Secure administrator recovery"
                      : "Create administrator invitation"}
              </h2>
              <button disabled={busy} onClick={() => setEditor(null)}>
                Close
              </button>
            </div>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                const fields = Object.fromEntries(new FormData(event.currentTarget));
                const roleEditor = editor.editorKind === "role";
                if (
                  !confirm(
                    `Save ${roleEditor ? permissions.length : effective.length} effective permissions? Review the selected responsibilities before continuing.`,
                  )
                )
                  return;
                try {
                  let photo: string | undefined;
                  const file = fields.photo as File | undefined;
                  if (file?.size) {
                    if (
                      file.size > 1000000 ||
                      !["image/jpeg", "image/png"].includes(file.type)
                    )
                      throw new Error("Choose a JPEG or PNG profile photo below 1 MB.");
                    photo = await new Promise<string>((resolve, reject) => {
                      const reader = new FileReader();
                      reader.onload = () => resolve(String(reader.result));
                      reader.onerror = reject;
                      reader.readAsDataURL(file);
                    });
                  }
                  const body = roleEditor
                    ? {
                        id: editor.id,
                        revision: editor.revision,
                        name: fields.name,
                        description: fields.description,
                        permissions,
                      }
                    : {
                        userId: editor.userId,
                        firstName: fields.firstName,
                        lastName: fields.lastName,
                        email: fields.email,
                        phone: fields.phone,
                        photo,
                        recovery: editor.recovery,
                        ...(editor.userId === userId ? {} : { roleIds, permissions }),
                      };
                  const route = roleEditor
                    ? "rbac/roles"
                    : editor.editorKind === "account"
                      ? "rbac/accounts"
                      : "rbac/invitations";
                  const result = await action(route, body);
                  if (result.activationUrl) setInvitation(result.activationUrl);
                  setEditor(null);
                  setNotice(
                    roleEditor
                      ? "Role saved. Assigned administrators must sign in again."
                      : "Administrator change saved.",
                  );
                } catch (failure) {
                  setError((failure as Error).message);
                }
              }}
            >
              {editor.editorKind === "role" ? (
                <>
                  <label>
                    Role name
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={80}
                      defaultValue={editor.name}
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      required
                      maxLength={500}
                      defaultValue={editor.description}
                    />
                  </label>
                </>
              ) : (
                <>
                  <div className="settings-grid">
                    <label>
                      First name
                      <input
                        name="firstName"
                        required
                        maxLength={80}
                        defaultValue={editor.firstName}
                      />
                    </label>
                    <label>
                      Last name
                      <input
                        name="lastName"
                        required
                        maxLength={80}
                        defaultValue={editor.lastName}
                      />
                    </label>
                  </div>
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      required
                      maxLength={254}
                      defaultValue={editor.email}
                    />
                  </label>
                  {editor.editorKind === "invite" && (
                    <>
                      <label>
                        Nigerian phone
                        <input
                          type="tel"
                          name="phone"
                          required
                          defaultValue={editor.phone}
                          placeholder="0801 234 5678"
                        />
                      </label>
                      <label>
                        Profile photograph (optional)
                        <input type="file" name="photo" accept="image/jpeg,image/png" />
                      </label>
                      <p>
                        No plaintext password is sent. The invited administrator verifies
                        their phone, chooses a password and enrolls an authenticator.
                      </p>
                    </>
                  )}
                  {editor.editorKind === "account" && (
                    <label>
                      Profile photograph (optional)
                      <input type="file" name="photo" accept="image/jpeg,image/png" />
                    </label>
                  )}
                  <fieldset>
                    <legend>Assigned roles</legend>
                    {roles
                      .filter((r) => !r.archived)
                      .map((r) => (
                        <label key={r.id}>
                          <input
                            type="checkbox"
                            disabled={editor.userId === userId}
                            checked={roleIds.includes(r.id)}
                            onChange={(e) =>
                              setRoleIds(
                                e.target.checked
                                  ? [...roleIds, r.id]
                                  : roleIds.filter((id) => id !== r.id),
                              )
                            }
                          />
                          {r.name}
                        </label>
                      ))}
                  </fieldset>
                  <h3>Additional individual permissions</h3>
                </>
              )}
              <PermissionPicker
                catalog={catalog}
                selected={permissions}
                change={setPermissions}
                disabled={editor.userId === userId}
              />
              <h3>Permission preview</h3>
              <p>
                {editor.editorKind === "role" ? permissions.length : effective.length}{" "}
                effective permissions
              </p>
              <div className="rbac-preview">
                {catalog
                  .filter((p) =>
                    (editor.editorKind === "role" ? permissions : effective).includes(
                      p.id,
                    ),
                  )
                  .map((p) => (
                    <span className="rbac-badge" key={p.id}>
                      {p.label}
                    </span>
                  ))}
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="save-row">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setEditor(null)}
                >
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  {busy
                    ? "Saving…"
                    : editor.editorKind === "invite"
                      ? "Create secure invitation"
                      : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {invitation && (
        <div className="rbac-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Private administrator invitation"
            className="panel rbac-dialog"
          >
            <h2>Private activation invitation</h2>
            <p>
              Copy this link now and share it securely with the intended administrator. It
              expires in 24 hours and is shown only once. Phone verification and MFA are
              still required.
            </p>
            <label>
              Private invitation link
              <input readOnly value={invitation} />
            </label>
            <div className="save-row">
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(invitation);
                    setNotice(
                      "Invitation copied. Share it only with the intended administrator.",
                    );
                  } catch {
                    setError("Copy the invitation link from the field above.");
                  }
                }}
              >
                Copy invitation
              </button>
              <button className="secondary" onClick={() => setInvitation("")}>
                Close and clear link
              </button>
            </div>
          </section>
        </div>
      )}
      {detail && (
        <div className="rbac-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Administrator permission details"
            className="panel rbac-dialog"
          >
            <h2>{detail.name}</h2>
            {detail.email && (
              <p>
                {detail.email} · {detail.phone}
              </p>
            )}
            {detail.status && (
              <p>
                {detail.status} · Last sign-in {date(detail.lastLoginAt)}
              </p>
            )}
            <h3>Effective permissions</h3>
            <div className="rbac-preview">
              {catalog
                .filter((p) => detail.permissions?.includes(p.id))
                .map((p) => (
                  <span key={p.id} className="rbac-badge">
                    {p.label}
                  </span>
                ))}
            </div>
            <button className="primary" onClick={() => setDetail(null)}>
              Close
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
