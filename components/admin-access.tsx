"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
type Access = {
  permissions: string[];
  access?: {
    modules: string[];
    actions: string[];
    requirements?: Record<string, string[]>;
  };
};
const Context = createContext<Access | null>(null);
export function AdminAccessProvider({
  session,
  children,
}: {
  session: Access;
  children: ReactNode;
}) {
  return <Context.Provider value={session}>{children}</Context.Provider>;
}
export function useAdminAccess() {
  const session = useContext(Context);
  const can = (...permissions: string[]) =>
    !session || permissions.some((p) => session.permissions.includes(p));
  const canAction = (route: string, body: Record<string, any> = {}) => {
    if (!session) return true;
    const rules = session.access?.requirements || {};
    const suffix = body.action || body.status || body.kind || body.decision;
    const exact = suffix && rules[route + ":" + suffix];
    if (exact) return can(...exact);
    const requirements = rules[route];
    if (requirements) return can(...requirements);
    return Object.entries(rules).some(
      ([key, value]) => key.startsWith(route + ":") && can(...value),
    );
  };
  return { can, canAction, session };
}
export function StepUpAuthentication({ csrf, done }: { csrf: string; done: () => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const show = () => {
      setCode("");
      setError("");
      setOpen(true);
    };
    window.addEventListener("rushbox:step-up", show);
    return () => window.removeEventListener("rushbox:step-up", show);
  }, []);
  if (!open) return null;
  return (
    <div className="rbac-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="step-up-heading"
        className="panel rbac-dialog"
      >
        <h2 id="step-up-heading">Confirm this sensitive action</h2>
        <p>
          Enter a fresh code from your authenticator. This confirmation lasts five
          minutes. Your original action has not executed; submit it again after
          verification.
        </p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            try {
              const response = await fetch("/api/backend/step-up", {
                method: "POST",
                headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
                body: JSON.stringify({ code }),
              });
              const result = await response.json();
              if (!response.ok)
                throw new Error(result.error || "Unable to confirm authentication.");
              setOpen(false);
              setCode("");
              done();
            } catch (failure) {
              setError((failure as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Authenticator code
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            />
          </label>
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
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy ? "Verifying…" : "Verify identity"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
