"use client";
import { useEffect, useRef, useState } from "react";
import { useAdminTheme } from "../../components/workspace-navigation";
import { readAdminResponse } from "../../lib/api-response.mjs";

export default function AdministratorActivation() {
  const { dark } = useAdminTheme();
  const initialized = useRef(false);
  const [token, setToken] = useState("");
  const [challenge, setChallenge] = useState<Record<string, any> | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const secret =
      new URLSearchParams(window.location.hash.slice(1)).get("invitation") || "";
    setToken(secret);
    window.history.replaceState(null, "", "/activate");
  }, []);
  useEffect(() => {
    const timer = setInterval(
      () =>
        setRemaining(
          Math.max(0, Math.ceil(((challenge?.resendAt || 0) - Date.now()) / 1000)),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, [challenge]);
  async function post(operation: string, body: Record<string, any>) {
    const response = await fetch("/api/backend/activation/" + operation, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitationToken: token, ...body }),
    });
    return readAdminResponse(response);
  }
  async function sendCode() {
    setBusy(true);
    setError("");
    try {
      const next = await post("start", {});
      setChallenge(next);
      setRemaining(60);
      setCode("");
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`portal ${dark ? "dark" : ""}`}>
      <main className="login-shell">
        <section className="panel rbac-dialog" aria-labelledby="activation-heading">
          <div className="official-logo" role="img" aria-label="RushBox" />
          <h1 id="activation-heading">
            {complete
              ? "Administrator account activated"
              : "Activate your administrator account"}
          </h1>
          {complete ? (
            <>
              <p>
                Sign in with your new password. You must enroll an authenticator and
                complete MFA before accessing the portal.
              </p>
              <a className="primary" href="/">
                Back to sign in
              </a>
            </>
          ) : !token ? (
            <p className="error">
              Open the private invitation supplied by your Super Admin. It may have
              expired or been revoked. Reloading this page clears the private invitation
              for your security.
            </p>
          ) : (
            <>
              <p>
                Verify the invited phone number, choose your own password and then enroll
                an authenticator. Never share your invitation or verification code.
              </p>
              {!challenge ? (
                <button className="primary" disabled={busy} onClick={sendCode}>
                  {busy ? "Sending…" : "Send verification code"}
                </button>
              ) : (
                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    setError("");
                    if (
                      password.length < 12 ||
                      password.length > 200 ||
                      password !== confirmation
                    ) {
                      setError("Use matching passwords of 12–200 characters.");
                      return;
                    }
                    setBusy(true);
                    try {
                      await post("finish", {
                        challengeId: challenge.challengeId,
                        code,
                        password,
                        confirmPassword: confirmation,
                      });
                      setToken("");
                      setCode("");
                      setPassword("");
                      setConfirmation("");
                      setComplete(true);
                    } catch (failure) {
                      setError((failure as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <p>
                    Verification code sent to {challenge.maskedPhone}. It expires in five
                    minutes.
                  </p>
                  {challenge.existingAccount && (
                    <p>
                      This activates access for your existing RushBox account and replaces
                      its password. Your customer/partner identity and financial records
                      are retained.
                    </p>
                  )}
                  <label>
                    Six-digit verification code
                    <input
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    />
                  </label>
                  <label>
                    Create password
                    <input
                      type={show ? "text" : "password"}
                      minLength={12}
                      maxLength={200}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <label>
                    Confirm password
                    <input
                      type={show ? "text" : "password"}
                      minLength={12}
                      maxLength={200}
                      required
                      autoComplete="new-password"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={show}
                      onChange={(e) => setShow(e.target.checked)}
                    />
                    Show passwords
                  </label>
                  <button className="primary" disabled={busy}>
                    {busy ? "Activating…" : "Verify and activate account"}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || remaining > 0}
                    onClick={sendCode}
                  >
                    {remaining ? `Resend in ${remaining}s` : "Resend verification code"}
                  </button>
                </form>
              )}
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
