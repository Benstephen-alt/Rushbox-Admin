"use client";
import { useState } from "react";
import { useAdminAccess } from "./admin-access";
import { parseHundredths } from "./financial-inputs.mjs";
type Data = Record<string, any>;
const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    (value || 0) / 100,
  );
const label = (value: string) =>
  String(value || "Not provided")
    .toLowerCase()
    .replaceAll("_", " ");

export default function ServicePaymentOperations({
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
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [receipt, setReceipt] = useState("");
  async function action(operation: string, body: Data) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api("finance-v2/" + operation, body, csrf);
      if (operation === "shopping-receipt") setReceipt(result.data);
      else {
        setMessage("Operation recorded in the financial audit trail.");
        done();
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const budgets = data.budgets || [];
  const expenses = data.shoppingExpenses || [];
  return (
    <section className="finance-workspace">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <section className="panel">
        <h2>Service payment queues</h2>
        <p>
          Taxi fares become payable after verified destination arrival. Package payments
          become payable at pickup. Unpaid errands and food orders remain outside
          fulfilment queues.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Service</th>
                <th>Journey</th>
                <th>Stage</th>
                <th>Estimated or final amount</th>
              </tr>
            </thead>
            <tbody>
              {(data.unpaidJourneys || []).map((row: Data) => (
                <tr key={row.id}>
                  <td>{row.customer}</td>
                  <td>{label(row.service)}</td>
                  <td>
                    {row.pickup || "Pickup"} → {row.destination || "Destination"}
                    <small className="muted"> · {row.id}</small>
                  </td>
                  <td>{label(row.status)}</td>
                  <td>{money(row.amountKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.unpaidJourneys?.length && <p>No unpaid active journeys.</p>}
      </section>
      {(can("taxi.disputes.resolve") || can("delivery.disputes.resolve")) && (
        <details className="panel">
          <summary>Review arrival or corrected destination</summary>
          <p>
            Use only for a verified GPS inaccuracy or a legitimate destination change.
            This unlocks customer checkout; it never marks the journey paid.
          </p>
          <form
            className="action-form"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = Object.fromEntries(new FormData(event.currentTarget));
              const row = (data.unpaidJourneys || []).find(
                (row: Data) => row.id === fields.id,
              );
              if (!row) return;
              const destination =
                fields.latitude !== "" && fields.longitude !== ""
                  ? {
                      latitude: Number(fields.latitude),
                      longitude: Number(fields.longitude),
                      label: fields.destinationLabel,
                    }
                  : undefined;
              void action("service-arrival-exception", {
                id: row.id,
                service: row.service,
                reason: fields.reason,
                destination,
              });
            }}
          >
            <label>
              Journey
              <select name="id" required>
                <option value="">Select journey</option>
                {(data.unpaidJourneys || [])
                  .filter((row: Data) =>
                    row.service === "taxi"
                      ? can("taxi.disputes.resolve")
                      : can("delivery.disputes.resolve"),
                  )
                  .map((row: Data) => (
                    <option key={row.id} value={row.id}>
                      {row.customer} · {label(row.service)} · {label(row.status)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Corrected destination latitude (taxi only, optional)
              <input name="latitude" type="number" step="any" min="-90" max="90" />
            </label>
            <label>
              Corrected destination longitude
              <input name="longitude" type="number" step="any" min="-180" max="180" />
            </label>
            <label>
              Destination label
              <input name="destinationLabel" maxLength={160} />
            </label>
            <label>
              Verified reason
              <input name="reason" minLength={10} maxLength={1000} required />
            </label>
            <button className="primary" disabled={busy}>
              Record reviewed arrival
            </button>
          </form>
        </details>
      )}
      {can("taxi.disputes.resolve") && can("finance.cash.reconcile") && (
        <details className="panel">
          <summary>Resolve an uncollectible taxi fare</summary>
          <p>
            A write-off closes the outstanding fare without fabricating payment, revenue
            or driver earnings. Review payment recovery and the dispute first.
          </p>
          <form
            className="action-form"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = Object.fromEntries(new FormData(event.currentTarget));
              const row = (data.unpaidJourneys || []).find(
                (row: Data) => row.id === fields.id,
              );
              if (
                row &&
                confirm(
                  "Write off this exact unpaid fare? No driver earnings or successful payment will be created.",
                )
              )
                void action("unpaid-taxi-writeoff", {
                  id: row.id,
                  amountKobo: row.amountKobo,
                  confirmWriteOff: fields.confirm === "on",
                  reason: fields.reason,
                });
            }}
          >
            <label>
              Unpaid trip
              <select name="id" required>
                {(data.unpaidJourneys || [])
                  .filter(
                    (row: Data) =>
                      row.service === "taxi" && row.status === "ARRIVED_AWAITING_PAYMENT",
                  )
                  .map((row: Data) => (
                    <option key={row.id} value={row.id}>
                      {row.customer} · {money(row.amountKobo)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Resolution reason
              <input name="reason" minLength={10} required />
            </label>
            <label>
              <input name="confirm" type="checkbox" required />I authorize this fare
              write-off after reviewing the dispute and payment records
            </label>
            <button disabled={busy}>Record write-off</button>
          </form>
        </details>
      )}
      {can("finance.cash.reconcile") && (
        <section className="panel">
          <h2>Reserved shopping funds</h2>
          <p>
            Shopping budgets remain separate from rider earnings and service revenue. Bank
            disbursements require independently verified evidence; these controls do not
            initiate a provider transfer.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Budget reference</th>
                  <th>Custody</th>
                  <th>Reserved</th>
                  <th>Reviewed expenses</th>
                  <th>Unused funds returned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {budgets.map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{label(row.custody)}</td>
                    <td>{money(row.reservedKobo ?? row.declaredKobo)}</td>
                    <td>{money(row.spentKobo)}</td>
                    <td>{money(row.returnedKobo)}</td>
                    <td>{label(row.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!budgets.length && <p>No shopping budgets yet.</p>}
          <h3>Purchase receipts and expenses</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Purchase</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((row: Data) => (
                  <tr key={row.id}>
                    <td>{row.reason}</td>
                    <td>{money(row.amountKobo)}</td>
                    <td>{label(row.status)}</td>
                    <td>
                      <button
                        disabled={busy}
                        onClick={() => action("shopping-receipt", { id: row.receiptId })}
                      >
                        View receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!expenses.length && <p>No purchase receipts submitted.</p>}
          <h3>Additional budget requests</h3>
          {(data.shoppingRequests || []).map((row: Data) => (
            <p key={row.id}>
              {row.reason} · {money(row.amountKobo)} · {label(row.status)}
            </p>
          ))}
          <h3>Shopping disbursement history</h3>
          {(data.shoppingDisbursements || []).map((row: Data) => (
            <p key={row.id}>
              {label(row.action)} · {money(row.amountKobo)} · {row.evidenceReference}
            </p>
          ))}
          <details>
            <summary>Record a reviewed shopping finance operation</summary>
            <form
              className="action-form"
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const fields = Object.fromEntries(new FormData(event.currentTarget));
                  void action("shopping-finance", {
                    ...fields,
                    amountKobo: parseHundredths(fields.amount),
                  });
                } catch (failure) {
                  setError((failure as Error).message);
                }
              }}
            >
              <label>
                Budget
                <select name="id" required>
                  {budgets
                    .filter(
                      (row: Data) =>
                        row.custody === "WALLET_RESERVED" && row.status !== "RECONCILED",
                    )
                    .map((row: Data) => (
                      <option value={row.id} key={row.id}>
                        {row.id} · {money(row.reservedKobo)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Operation
                <select name="action">
                  <option value="disburse">Confirmed shopping funds disbursement</option>
                  <option value="return-cash">
                    Confirmed unused advance returned to business
                  </option>
                  <option value="approve-expense">Approve and reconcile receipt</option>
                  <option value="reject-expense">Reject purchase expense</option>
                </select>
              </label>
              <label>
                Purchase expense (for receipt review)
                <select name="expenseId">
                  <option value="">Choose when reviewing a receipt</option>
                  {expenses
                    .filter((row: Data) => row.status === "AWAITING_REVIEW")
                    .map((row: Data) => (
                      <option value={row.id} key={row.id}>
                        {row.reason} · {money(row.amountKobo)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Exact amount (₦)
                <input name="amount" type="number" step="0.01" min="0.01" required />
              </label>
              <label>
                Unique operation reference
                <input
                  name="reference"
                  minLength={16}
                  maxLength={100}
                  pattern="[A-Za-z0-9_-]+"
                  required
                />
              </label>
              <label>
                Verified bank/receipt evidence reference
                <input name="evidenceReference" minLength={10} required />
              </label>
              <label>
                Documented reason
                <input name="reason" minLength={10} maxLength={1000} required />
              </label>
              <button className="primary" disabled={busy}>
                Record authorized evidence
              </button>
            </form>
          </details>
        </section>
      )}
      {receipt && (
        <section className="panel" role="dialog" aria-label="Purchase receipt">
          <h2>Purchase receipt</h2>
          {receipt.startsWith("data:image/") ? (
            <img
              src={receipt}
              alt="Submitted purchase receipt"
              style={{ maxWidth: "100%", maxHeight: 600, objectFit: "contain" }}
            />
          ) : (
            <a href={receipt} download="purchase-receipt.pdf">
              Download purchase receipt PDF
            </a>
          )}
          <button onClick={() => setReceipt("")}>Close receipt</button>
        </section>
      )}
    </section>
  );
}
