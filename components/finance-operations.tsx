"use client";
import { useAdminAccess } from "./admin-access";
import { ReadableFields } from "./record-details-drawer";
import { useState } from "react";
import { parseHundredths } from "./financial-inputs.mjs";

type Data = Record<string, any>;
type Field = {
  name: string;
  label: string;
  type?: string;
  options?: [string, string][];
  optional?: boolean;
};
type Props = {
  data: Data;
  csrf: string;
  api: (path: string, body?: Data, csrf?: string) => Promise<any>;
  done: () => void;
};
const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    amount / 100,
  );

function Operation({
  title,
  operation,
  fields,
  csrf,
  api,
  done,
}: Omit<Props, "data"> & { title: string; operation: string; fields: Field[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Data | null>(null);
  return (
    <details className="panel">
      <summary>{title}</summary>
      <form
        className="action-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          setResult(null);
          try {
            const form = new FormData(event.currentTarget);
            const body: Data = {};
            for (const field of fields) {
              const raw = form.get(field.name);
              if (field.optional && !raw) continue;
              if (field.type === "file") {
                const file = raw as File;
                if (file.size > 5 * 1024 * 1024)
                  throw new Error("Maximum evidence size is 5 MB");
                const base64 = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result).split(",")[1]);
                  reader.onerror = reject;
                  reader.readAsDataURL(file);
                });
                Object.assign(body, { base64, mime: file.type });
              } else
                body[field.name] =
                  field.type === "number"
                    ? field.name.endsWith("Kobo")
                      ? parseHundredths(raw)
                      : Number(raw)
                    : field.type === "datetime-local"
                      ? new Date(String(raw)).getTime()
                      : field.type === "checkbox"
                        ? raw === "on"
                        : raw;
            }
            const value = await api(`finance-v2/${operation}`, body, csrf);
            setResult(value);
            done();
          } catch (failure) {
            setError((failure as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {fields.map((field) => (
          <label key={field.name}>
            {field.name.endsWith("Kobo")
              ? field.label.replace(/kobo/gi, "₦")
              : field.label}
            {field.options ? (
              <select required={!field.optional} name={field.name}>
                <option value="">Choose…</option>
                {field.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={field.name}
                type={field.type || "text"}
                required={!field.optional}
                min={field.type === "number" ? 0 : undefined}
                step={
                  field.type === "number"
                    ? field.name.endsWith("Kobo")
                      ? "0.01"
                      : "1"
                    : undefined
                }
                minLength={field.name === "reason" ? 10 : undefined}
                maxLength={field.type ? undefined : 1000}
                accept={field.type === "file" ? ".pdf,.png,.jpg,.jpeg" : undefined}
              />
            )}
          </label>
        ))}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button disabled={busy}>{busy ? "Processing…" : title}</button>
        {result && (
          <div role="status">
            <p>
              {result.approvalRequired
                ? "Approval requested. No financial action has executed."
                : "Operation recorded."}
            </p>
            {result.document ? (
              <a
                download="settlement-evidence"
                href={`data:${result.document.mime};base64,${result.document.base64}`}
              >
                Download bank evidence for review
              </a>
            ) : (
              <ReadableFields value={result} finance />
            )}
          </div>
        )}
      </form>
    </details>
  );
}

export default function FinanceOperations(props: Props) {
  const { data } = props;
  const { canAction, can } = useAdminAccess();
  const reason: Field = { name: "reason", label: "Documented reason" };
  const reference: Field = {
    name: "evidenceReference",
    label: "Verified evidence reference",
  };
  const bankOptions: [string, string][] = (data.banks || []).map((row: Data) => [
    row.id,
    `${row.ownerId} · ${row.bankName} · ••••${row.lastFour} · ${row.status}`,
  ]);
  const withdrawals: [string, string][] = (data.withdrawals || []).map((row: Data) => [
    row.id,
    `${row.ownerId} · ${money(row.amountKobo)} · ${row.status}`,
  ]);
  const subscriptions: [string, string][] = (data.subscriptions || [])
    .filter((row: Data) => row.paymentStatus === "UNPAID")
    .map((row: Data) => [
      row.id,
      `${row.ownerId} · ${row.group} · ${money(row.amountKobo)} · ${row.status}`,
    ]);
  const input = (name: string, label: string, type?: string): Field => ({
    name,
    label,
    type,
  });
  const select = (name: string, label: string, options: [string, string][]): Field => ({
    name,
    label,
    options,
  });
  const show = (title: string, operation: string, fields: Field[]) =>
    canAction("finance-v2/" + operation) ? (
      <Operation
        key={operation}
        {...props}
        title={title}
        operation={operation}
        fields={fields.map((field) =>
          field.name === "status" && field.options && operation === "withdrawal-review"
            ? {
                ...field,
                options: field.options.filter(([value]) =>
                  canAction("finance-v2/withdrawal-review", { status: value }),
                ),
              }
            : field,
        )}
      />
    ) : null;
  return (
    <>
      {(data.authorizedBalances || []).length > 0 && (
        <section className="panel">
          <h2>Authorized earnings & settlements</h2>
          <table>
            <thead>
              <tr>
                <th>Account holder</th>
                <th>Account category</th>
                <th>Current balance</th>
              </tr>
            </thead>
            <tbody>
              {data.authorizedBalances.map((row: Data) => (
                <tr key={row.kind + row.ownerId}>
                  <td>{row.ownerName}</td>
                  <td>{String(row.kind).toLowerCase().replaceAll("_", " ")}</td>
                  <td>{money(row.creditKobo - row.debitKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {can(
        "finance.withdrawals.view",
        "finance.withdrawals.review",
        "finance.withdrawals.approve",
        "finance.withdrawals.reject",
        "finance.payouts.execute",
      ) && (
        <section className="panel">
          <h2>Withdrawal requests</h2>
          {!(data.withdrawals || []).length ? (
            <p>No withdrawal requests.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Partner</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.withdrawals.map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.ownerId}</td>
                    <td>{money(row.amountKobo)}</td>
                    <td>{String(row.status).toLowerCase().replaceAll("_", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      {data.active &&
        show("Documented wallet adjustment", "wallet-adjustment", [
          input("ownerId", "Customer account reference"),
          select("direction", "Adjustment direction", [
            ["CREDIT", "Credit wallet"],
            ["DEBIT", "Debit wallet"],
          ]),
          input("amountKobo", "Adjustment amount (₦)", "number"),
          input("requestId", "Unique request reference"),
          reference,
          reason,
        ])}
      <section className="panel">
        <h2>Rollout control</h2>
        <p>
          {data.active
            ? "New finance ledger is active for new payments and bookings."
            : "Cutover awaits configured pricing, reconciliation evidence and administrator approval."}
        </p>
        {data.active && (
          <section className="panel">
            <h2>Paystack transfers</h2>
            <p>
              Only approved withdrawals can be sent. An unconfirmed transfer is reconciled
              by its original reference, never submitted again.
            </p>
            {show("Send approved Paystack withdrawal", "paystack-transfer", [
              select("id", "Approved withdrawal", withdrawals),
              reason,
            ])}
            {show("Check Paystack transfer", "paystack-transfer-check", [
              select("id", "Withdrawal", withdrawals),
              reason,
            ])}
            {show("Authorize Paystack transfer with OTP", "paystack-transfer-otp", [
              select("id", "Withdrawal", withdrawals),
              input("otp", "Paystack transfer OTP", "password"),
              reason,
            ])}
          </section>
        )}
        {data.active && (
          <section className="panel">
            <h2>External wallet-funding refund</h2>
            <p>
              Only verified Paystack funding with enough unspent wallet funds can be
              refunded. The amount is reserved before contacting Paystack.
            </p>
            {show("Authorize funding refund", "funding-refund", [
              select(
                "paymentId",
                "Verified funding receipt",
                (data.transactions || [])
                  .filter(
                    (row: Data) =>
                      row.provider === "paystack" &&
                      row.purpose === "funding" &&
                      row.paidAt,
                  )
                  .map((row: Data) => [
                    row.id,
                    row.reference + " · " + money(row.amountMinor),
                  ]),
              ),
              reason,
            ])}
          </section>
        )}
        {!data.active && (
          <>
            <p>{data.activationSnapshot?.blockers?.join(". ")}</p>
            <h3>Proposed opening balances</h3>
            {data.activationSnapshot?.accounts?.map((row: Data) => (
              <p key={`${row.kind}:${row.owner}`}>
                {row.kind} · {row.owner}: {money(row.amountKobo)}
              </p>
            ))}
          </>
        )}
      </section>
      {!data.active && (
        <>
          {show("Propose reconciled activation", "activation-propose", [
            reference,
            reason,
          ])}
          {show("Approve reconciled activation", "activation-approve", [
            select(
              "id",
              "Opening-balance proposal",
              (data.activations || [])
                .filter((row: Data) => row.status === "PENDING")
                .map((row: Data) => [
                  row.id,
                  `${row.id} · proposed by ${row.proposedBy}`,
                ]),
            ),
            reason,
          ])}
        </>
      )}
      {data.active && (
        <>
          <section className="panel">
            <h2>Partner and restaurant balances</h2>
            <table>
              <thead>
                <tr>
                  <th>Owner</th>
                  <th>Account</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {data.trialBalance
                  .filter((row: Data) =>
                    /AVAILABLE|PENDING|RESERVED|RECEIVABLE|DEBT/.test(row.kind),
                  )
                  .map((row: Data) => (
                    <tr key={`${row.kind}:${row.owner_id}`}>
                      <td>{row.owner_id}</td>
                      <td>{row.kind}</td>
                      <td>
                        {money(
                          row.normal_side === "DEBIT"
                            ? row.debitKobo - row.creditKobo
                            : row.creditKobo - row.debitKobo,
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
          {show("Review bank ownership", "bank-approve", [
            select("id", "Bank account", bankOptions),
            reference,
            reason,
          ])}
          {show("View protected payout bank details", "bank-details", [
            select("id", "Bank account", bankOptions),
            reason,
          ])}
          {show("Propose restaurant bank account", "bank-save", [
            input("ownerId", "Restaurant ID"),
            input("bankCode", "Bank code"),
            input("bankName", "Bank name"),
            input("accountNumber", "10-digit account number"),
            input("accountName", "Verified account holder name"),
            reference,
            reason,
          ])}
          {show("Request restaurant settlement", "restaurant-withdraw", [
            input("ownerId", "Restaurant ID"),
            select("bankId", "Verified bank account", bankOptions),
            input("amountKobo", "Settlement amount (kobo)", "number"),
            input("requestId", "Unique request ID (16–100 letters, numbers or hyphens)"),
            reason,
          ])}
          {show("Review withdrawal or settlement", "withdrawal-review", [
            select("id", "Withdrawal", withdrawals),
            select(
              "status",
              "Next status",
              ["APPROVED", "PROCESSING", "PAID", "FAILED", "REJECTED"].map((value) => [
                value,
                value,
              ]),
            ),
            {
              ...reference,
              label: "Evidence upload ID (required for paid/failed)",
              optional: true,
            },
            {
              name: "confirmBankEvidence",
              label:
                "I checked the final bank outcome, exact amount and destination account",
              type: "checkbox",
              optional: true,
            },
            reason,
          ])}
          {show("Upload bank settlement evidence", "evidence-upload", [
            select("withdrawalId", "Withdrawal", withdrawals),
            input("document", "Bank confirmation PDF or image (maximum 5 MB)", "file"),
            input("bankReference", "Unique bank settlement reference"),
            select("outcome", "Confirmed bank outcome", [
              ["SUCCESS", "Success"],
              ["FAILURE", "Failure"],
            ]),
            reason,
          ])}
          {show("Read protected bank evidence", "evidence-read", [
            select(
              "id",
              "Evidence record",
              (data.evidence || []).map((row: Data) => [
                row.id,
                `${row.id} · ${row.outcome} · uploaded by ${row.uploadedBy}`,
              ]),
            ),
            reason,
          ])}
          {show("Review subscription waiver or deadline", "subscription-review", [
            select("id", "Unpaid period", subscriptions),
            select("action", "Action", [
              ["WAIVE", "Waive this period"],
              ["EXTEND", "Extend payment deadline"],
            ]),
            {
              ...input(
                "graceUntil",
                "Extended deadline (required for extension)",
                "datetime-local",
              ),
              optional: true,
            },
            reason,
          ])}
          {show("Reconcile cash collection", "cash-reconcile", [
            select(
              "id",
              "Cash booking",
              (data.cash || [])
                .filter((row: Data) => row.status !== "SETTLED")
                .map((row: Data) => [row.id, `${row.id} · ${row.ownerId}`]),
            ),
            input("amountKobo", "Confirmed remittance (kobo)", "number"),
            input("reference", "Unique verified bank receipt reference"),
            reason,
          ])}
          {show("Authorize allocation refund", "refund-authorize", [
            select(
              "paymentId",
              "Payment allocation",
              (data.allocations || [])
                .filter((row: Data) => ["HELD", "ELIGIBLE"].includes(row.status))
                .map((row: Data) => [
                  row.id,
                  `${row.id} · ${row.ownerId} · ${money(row.facts.snapshot.totalKobo)}`,
                ]),
            ),
            input("amountKobo", "Refund amount (kobo)", "number"),
            reason,
          ])}
          <section className="panel">
            <h2>Subscription monitoring</h2>
            <table>
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Group</th>
                  <th>Period</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.subscriptions.map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.ownerId}</td>
                    <td>{row.group}</td>
                    <td>
                      {new Date(row.startAt).toLocaleDateString()} —{" "}
                      {new Date(row.endAt).toLocaleDateString()}
                    </td>
                    <td>{money(row.amountKobo)}</td>
                    <td>{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel">
            <h2>Withdrawal and restaurant settlement history</h2>
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Owner</th>
                  <th>Account</th>
                  <th>Amount</th>
                  <th>Fee</th>
                  <th>Status</th>
                  <th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                {data.withdrawals.map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.ownerId}</td>
                    <td>{row.kind}</td>
                    <td>{money(row.amountKobo)}</td>
                    <td>{money(row.feeKobo)}</td>
                    <td>{row.status}</td>
                    <td>{row.evidenceReference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      {data.active && (
        <>
          {show("Accrue configured company compensation", "company-compensation", [
            input("ownerId", "Company partner user ID"),
            input("startAt", "Completed period starts", "datetime-local"),
            input("endAt", "Completed period ends", "datetime-local"),
            reason,
          ])}
          {show("Reconcile separately supplied errand budget", "budget-reconcile", [
            select(
              "id",
              "Errand payment / budget",
              (data.budgets || []).map((row: Data) => [
                row.id,
                `${row.ownerId} · ${money(row.declaredKobo)} · ${row.status}`,
              ]),
            ),
            input("spentKobo", "Authorized purchases (kobo)", "number"),
            input("returnedKobo", "Change returned to customer (kobo)", "number"),
            input(
              "receiptReference",
              "Reviewed purchase and change-return receipt references",
            ),
            reason,
          ])}
          <section className="panel">
            <h2>Errand purchase budgets</h2>
            <p>
              These funds are supplied outside RushBox. They are excluded from service
              revenue, customer wallet receipts and rider earnings.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Declared</th>
                  <th>Purchases</th>
                  <th>Returned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(data.budgets || []).map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{money(row.declaredKobo)}</td>
                    <td>{money(row.spentKobo)}</td>
                    <td>{money(row.returnedKobo)}</td>
                    <td>{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {show("Upload final provider dispute evidence", "evidence-upload", [
            select(
              "paymentId",
              "Disputed payment",
              (data.transactions || [])
                .filter((row: Data) => row.status === "REVERSAL_REVIEW")
                .map((row: Data) => [
                  row.id,
                  `${row.reference} · ${money(row.amountMinor)}`,
                ]),
            ),
            input("document", "Provider confirmation PDF or image", "file"),
            input("bankReference", "Unique final provider case reference"),
            select("outcome", "Provider's final decision", [
              ["SUCCESS", "Dispute cleared; funds retained"],
              ["FAILURE", "Dispute lost; funds reversed"],
            ]),
            reason,
          ])}
          {show("Independently resolve provider dispute", "dispute-resolve", [
            input("paymentId", "Disputed payment ID"),
            reference,
            {
              name: "confirmBankEvidence",
              label: "I verified the final provider decision and exact amount",
              type: "checkbox",
            },
            reason,
          ])}
          <section className="panel">
            <h2>Gateway and wallet transactions</h2>
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Purpose</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(data.transactions || []).map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.reference}</td>
                    <td>{row.purpose}</td>
                    <td>{row.method || row.choice}</td>
                    <td>{money(row.amountMinor)}</td>
                    <td>{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      <section className="panel" hidden={!can("finance.ledger.view")}>
        <h2>Financial audit trail</h2>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Reference</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {(data.audit || []).map((row: Data) => (
              <tr key={row.id}>
                <td>{new Date(row.createdAt).toLocaleString()}</td>
                <td>{row.actorId}</td>
                <td>{row.action}</td>
                <td>{row.reference}</td>
                <td>{row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
