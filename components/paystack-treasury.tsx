"use client";
import { useState } from "react";
import { useAdminAccess } from "./admin-access";
import { parseHundredths, displayHundredths } from "./financial-inputs.mjs";
type Data = Record<string, any>;
const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    amount / 100,
  );
const state = (value: string) =>
  String(value || "Not recorded")
    .toLowerCase()
    .replaceAll("_", " ");
export default function PaystackTreasury({
  data,
  csrf,
  api,
  done,
}: {
  data: Data;
  csrf: string;
  api: (path: string, body?: Data, csrf?: string) => Promise<any>;
  done: () => void;
}) {
  const { can } = useAdminAccess();
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const pt = data.treasury;
  if (!pt) return null;
  const policy = pt.policy;
  async function action(operation: string, body: Data = {}) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("finance-v2/pt-" + operation, body, csrf);
      setNotice(
        "Financial operation recorded. Provider balances are never increased by this screen.",
      );
      done();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const superAdmin = can("administration.approvals.configure");
  return (
    <section className="finance-workspace">
      <div className="panel">
        <div className="save-row">
          <h2>Paystack PT account</h2>
          {can("finance.reconciliation.view") && (
            <button className="primary" disabled={busy} onClick={() => action("sync")}>
              {busy ? "Synchronizing…" : "Refresh balance & history"}
            </button>
          )}
        </div>
        <p>
          Business disbursement funds. Customer wallets, provider settlements and RushBox
          revenue are separate.
        </p>
        {can("finance.reconciliation.view") && (
          <div className="filter-row">
            <span>
              Provider history page {pt.historyPage || "not loaded"} · up to 100 records
              per source per page
            </span>
            <button
              disabled={busy || pt.historyPage <= 1}
              onClick={() => action("sync", { page: pt.historyPage - 1 })}
            >
              Previous history page
            </button>
            <button
              disabled={busy}
              onClick={() => action("sync", { page: (pt.historyPage || 0) + 1 })}
            >
              Next history page
            </button>
          </div>
        )}
        <div className="metrics">
          <article className="metric">
            <span>Available transfer balance</span>
            <strong>
              {pt.balance ? money(pt.balance.balanceKobo) : "Not synchronized"}
            </strong>
            <small>
              {pt.balance
                ? new Date(pt.balance.syncedAt).toLocaleString()
                : "No provider balance has been fetched"}
            </small>
          </article>
          <article className="metric">
            <span>Local transfer commitments</span>
            <strong>{money(pt.heldKobo)}</strong>
            <small>Retained while provider outcomes are uncertain</small>
          </article>
          <article className="metric">
            <span>Recorded business top-ups</span>
            <strong>
              {money(
                pt.topups.reduce((sum: number, row: Data) => sum + row.amountKobo, 0),
              )}
            </strong>
            <small>Evidence records, not a provider balance</small>
          </article>
          <article className="metric">
            <span>Synchronized successful transfers</span>
            <strong>
              {money(
                pt.transfers
                  .filter((row: Data) => row.status === "success")
                  .reduce((sum: number, row: Data) => sum + (row.amount || 0), 0),
              )}
            </strong>
            <small>Observed history only</small>
          </article>
          <article className="metric">
            <span>Restaurant / existing request approval</span>
            <strong>{state(policy.mode)}</strong>
            <small>
              {policy.emergencyPaused
                ? "Emergency pause active"
                : "Configured security checks apply"}
            </small>
          </article>
          <article className="metric">
            <span>New driver / rider withdrawal requests</span>
            <strong>{state(policy.partnerMode || "AUTOMATIC")}</strong>
            <small>Eligibility, activation and bank security checks apply</small>
          </article>
        </div>
        {pt.account ? (
          <p>
            {pt.account.bankName} · {pt.account.businessName} · ••••{pt.account.lastFour}
          </p>
        ) : (
          <p>Business PT account details have not been configured.</p>
        )}
        <details>
          <summary>View funding instructions</summary>
          <p>{policy.fundingInstructions}</p>
          <a href="https://dashboard.paystack.com" target="_blank" rel="noreferrer">
            Open Paystack business dashboard ↗
          </a>
          <p>
            Funding does not count as new revenue. Collections are not assumed to
            replenish this balance.
          </p>
        </details>
        {pt.alerts.slice(-5).map((row: Data) => (
          <p className="form-note" key={row.id}>
            {row.title} · {new Date(row.createdAt).toLocaleString()}
          </p>
        ))}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
      </div>
      {superAdmin && (
        <details className="panel">
          <summary>Withdrawal policy & emergency controls</summary>
          <form
            className="action-form"
            key={policy.revision}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const fields = Object.fromEntries(form);
              const next: Data = {
                ...policy,
                ...fields,
                revision: policy.revision,
                emergencyPaused: fields.emergencyPaused === "on",
                bankChangeHoldHours: Number(fields.bankChangeHoldHours),
                notificationRecipients: form.getAll("notificationRecipients"),
              };
              for (const key of [
                "automaticThresholdKobo",
                "operationalReserveKobo",
                "lowBalanceKobo",
                "criticalBalanceKobo",
              ])
                next[key] = parseHundredths(fields[key]);
              next.providerFeeReserveKobo =
                fields.providerFeeReserveKobo === ""
                  ? null
                  : parseHundredths(fields.providerFeeReserveKobo);
              if (
                confirm(
                  "Save this withdrawal policy? Live activation approvals remain separately required.",
                )
              )
                void action("policy", next);
            }}
          >
            <label>
              Restaurant / existing request approval mode
              <select name="mode" defaultValue={policy.mode}>
                <option value="MANUAL">Manual approval</option>
                <option value="AUTOMATIC">Automatic, eligible requests only</option>
                <option value="HYBRID">Hybrid, by threshold and risk checks</option>
              </select>
            </label>
            <label>
              New driver and rider withdrawal requests
              <select name="partnerMode" defaultValue={policy.partnerMode || "AUTOMATIC"}>
                <option value="AUTOMATIC">Automatic, eligible requests only</option>
                <option value="MANUAL">Manual approval</option>
                <option value="HYBRID">Automatic below threshold</option>
              </select>
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                name="emergencyPaused"
                defaultChecked={policy.emergencyPaused}
              />
              Pause all new withdrawals
            </label>
            {Object.entries({
              automaticThresholdKobo: "Automatic approval maximum (₦)",
              operationalReserveKobo: "Minimum operational reserve (₦)",
              lowBalanceKobo: "Low-balance warning (₦)",
              criticalBalanceKobo: "Critical balance warning (₦)",
              providerFeeReserveKobo: "Provider transfer fee reserve per payout (₦)",
            }).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  type="number"
                  min="0"
                  step="0.01"
                  required={key !== "providerFeeReserveKobo"}
                  defaultValue={
                    policy[key] === null ? "" : displayHundredths(policy[key])
                  }
                />
              </label>
            ))}
            <label>
              Bank change restriction (hours)
              <input
                name="bankChangeHoldHours"
                type="number"
                min="1"
                max="720"
                defaultValue={policy.bankChangeHoldHours}
                required
              />
            </label>
            <label>
              Balance alert recipients (account references, one per selected
              administrator)
              <select
                name="notificationRecipients"
                multiple
                defaultValue={policy.notificationRecipients}
              >
                {(data.notificationCandidates || []).map((account: Data) => (
                  <option key={account.id} value={account.id}>
                    {account.name || account.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Approved business funding instructions
              <textarea
                name="fundingInstructions"
                maxLength={1500}
                defaultValue={policy.fundingInstructions}
              />
            </label>
            <label>
              Reason
              <input name="reason" minLength={10} maxLength={1000} required />
            </label>
            <p>
              Automatic live withdrawals:{" "}
              {pt.automaticLiveApproved
                ? "Separately approved"
                : "Disabled pending provider and owner approval"}
              . Provider OTP controls are never changed here.
            </p>
            <button className="primary" disabled={busy}>
              Save withdrawal policy
            </button>
          </form>
        </details>
      )}
      {superAdmin && (
        <details className="panel">
          <summary>Business PT account details</summary>
          <form
            className="action-form"
            onSubmit={(event) => {
              event.preventDefault();
              void action(
                "account",
                Object.fromEntries(new FormData(event.currentTarget)),
              );
            }}
          >
            {[
              ["bankName", "Bank name"],
              ["businessName", "Business account name"],
              ["accountNumber", "PT account number"],
              ["reason", "Reason for configuration"],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  required
                  minLength={name === "reason" ? 10 : 2}
                  maxLength={name === "accountNumber" ? 10 : 150}
                />
              </label>
            ))}
            <button className="primary" disabled={busy}>
              Save masked account details
            </button>
          </form>
        </details>
      )}
      {can("finance.cash.reconcile") && (
        <details className="panel">
          <summary>Record verified business funding evidence</summary>
          <form
            className="action-form"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = Object.fromEntries(new FormData(event.currentTarget));
              void action("funding", {
                ...fields,
                amountKobo: parseHundredths(fields.amountKobo),
              });
            }}
          >
            <p>
              This records a bank-to-PT asset movement only. It cannot fund or increase
              Paystack's balance.
            </p>
            {[
              ["amountKobo", "Confirmed bank funding (₦)"],
              ["reference", "Unique bank funding reference"],
              ["evidenceReference", "Verified bank statement reference"],
              ["reason", "Documented reason"],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  required
                  minLength={name === "amountKobo" ? undefined : 12}
                />
              </label>
            ))}
            <button className="primary" disabled={busy}>
              Record bank funding evidence
            </button>
          </form>
        </details>
      )}
      <section className="panel">
        <h2>Settlement monitoring</h2>
        <p>
          Provider settlement reports do not prove a Union Bank deposit or a live bank
          balance.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Provider status</th>
                <th>Settlement date</th>
                <th>Amount</th>
                <th>Bank confirmation</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pt.settlements.map((row: Data) => (
                <tr key={row.id}>
                  <td>{row.reference}</td>
                  <td>{state(row.status)}</td>
                  <td>
                    {row.createdAt
                      ? new Date(row.createdAt).toLocaleString()
                      : "Not provided"}
                  </td>
                  <td>
                    {money(
                      row.effective_amount ??
                        row.net_amount ??
                        row.total_amount ??
                        row.amount ??
                        0,
                    )}
                  </td>
                  <td>
                    {row.bankDepositConfirmed ? "Evidence confirmed" : "Not confirmed"}
                  </td>
                  <td>
                    {can("finance.reconciliation.view") && !row.bankDepositConfirmed && (
                      <button
                        onClick={() => {
                          const evidenceReference = prompt(
                            "Verified bank statement/deposit reference",
                          );
                          const received = evidenceReference
                            ? prompt("Actual amount received in bank (₦)")
                            : null;
                          if (evidenceReference && received) {
                            try {
                              void action("settlement-confirm", {
                                id: row.id,
                                amountKobo: parseHundredths(received),
                                evidenceReference,
                                reason: "Bank statement deposit independently reviewed",
                              });
                            } catch (failure) {
                              setError((failure as Error).message);
                            }
                          }
                        }}
                      >
                        Record bank evidence
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!pt.settlements.length && <p>No synchronized settlements.</p>}
      </section>
      <section className="panel">
        <h2>Daily reconciliation</h2>
        <p>
          UTC days, based on synchronized history and independently confirmed bank
          evidence. Timing differences require review.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Business funding</th>
                <th>Provider outgoing</th>
                <th>Internally paid</th>
                <th>Bank deposits confirmed</th>
              </tr>
            </thead>
            <tbody>
              {pt.reconciliation.daily.map((row: Data) => (
                <tr key={row.date}>
                  <td>{row.date}</td>
                  <td>{money(row.fundingKobo)}</td>
                  <td>{money(row.providerOutgoingKobo)}</td>
                  <td>{money(row.internalPaidKobo)}</td>
                  <td>{money(row.confirmedDepositsKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!pt.reconciliation.daily.length && <p>No synchronized daily activity.</p>}
        {pt.reconciliation.differences.map((row: Data, index: number) => (
          <p className="form-note" key={index}>
            {row.reference} · {row.message}
            {row.amountKobo === null ? "" : " · " + money(row.amountKobo)}
          </p>
        ))}
      </section>
      {can("finance.settlements.manage") && can("finance.payouts.execute") && (
        <section className="panel">
          <h2>Bulk restaurant settlements</h2>
          <p>
            Each existing approved request is processed independently, using its original
            reference. Requests requiring individual approval remain protected.
          </p>
          <form
            className="action-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              if (confirm("Submit the selected approved restaurant withdrawals?"))
                void action("bulk", {
                  ids: form.getAll("ids"),
                  reason: form.get("reason"),
                });
            }}
          >
            {(data.withdrawals || [])
              .filter(
                (row: Data) =>
                  row.kind === "RESTAURANT_AVAILABLE" &&
                  ["APPROVED", "AWAITING_FUNDS"].includes(row.status),
              )
              .map((row: Data) => (
                <label className="checkbox-field" key={row.id}>
                  <input name="ids" type="checkbox" value={row.id} />
                  {row.ownerId} · {money(row.amountKobo)} · {state(row.status)}
                </label>
              ))}
            <label>
              Reason
              <input name="reason" minLength={10} required />
            </label>
            <button className="primary" disabled={busy}>
              Process selected settlements
            </button>
          </form>
        </section>
      )}
      <section className="panel">
        <h2>Provider transfer history</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {pt.transfers.map((row: Data) => (
                <tr key={row.id}>
                  <td>{row.reference}</td>
                  <td>{money(row.amount || 0)}</td>
                  <td>{state(row.status)}</td>
                  <td>
                    {row.createdAt
                      ? new Date(row.createdAt).toLocaleString()
                      : "Not recorded"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!pt.transfers.length && <p>No synchronized transfers.</p>}
      </section>
    </section>
  );
}
