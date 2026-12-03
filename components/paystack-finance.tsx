"use client";
import RecordReference from "./record-reference";
type Data = Record<string, any>;
const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    value / 100,
  );
const label = (value: unknown) =>
  String(value || "Not provided")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (v) => v.toUpperCase());
export default function PaystackFinance({ data }: { data: Data }) {
  const config = data.paymentConfiguration;
  const paid = (data.transactions || []).filter(
    (row: Data) => row.provider === "paystack" && row.paidAt && row.choice !== "wallet",
  );
  const gross = paid.reduce((sum: number, row: Data) => sum + row.amountMinor, 0);
  const fees = paid.reduce(
    (sum: number, row: Data) => sum + (row.providerFeeKobo || 0),
    0,
  );
  const businessFees = paid.reduce(
    (sum: number, row: Data) =>
      sum + (row.feeBearer === "customer" ? 0 : row.providerFeeKobo || 0),
    0,
  );
  const unknown = paid.filter((row: Data) => row.providerFeeKobo == null).length;
  return (
    <>
      <section className="panel">
        <h2>Paystack configuration</h2>
        <div className="paystack-summary">
          {Object.entries({
            "Active provider": config?.provider,
            Environment: config?.environment,
            "Processing fees paid by": label(config?.feeBearer),
            "Server credentials": config?.credentialsConfigured
              ? "Configured"
              : "Not configured",
            "Wallet funding": config?.walletFundingEnabled
              ? "Enabled for this environment"
              : "Awaiting approval",
            "Partner bank payouts": config?.transfersEnabled
              ? "Enabled for approved withdrawals"
              : "Disabled",
            "Payment channels": config?.channels?.map(label).join(", "),
            "Webhook authentication": config?.webhookAuthentication,
            "Callback address": config
              ? config.publicOrigin + config.callbackPath
              : "Not configured",
            "Webhook address": config
              ? config.publicOrigin + config.webhookPath
              : "Not configured",
          }).map(([title, value]) => (
            <div key={title}>
              <small>{title}</small>
              <p>{String(value || "Not provided")}</p>
            </div>
          ))}
        </div>
        <p>
          Channel availability is controlled by the Paystack merchant account. OPay and
          PalmPay appear under Bank when enabled. Secret keys are managed on the server.
        </p>
      </section>
      <section className="panel">
        <h2>Collection reconciliation</h2>
        <div className="paystack-summary">
          <p>
            RushBox payment value (excluding extra customer fees):{" "}
            <strong>{money(gross)}</strong>
          </p>
          <p>
            Verified provider fees: <strong>{money(fees)}</strong>
          </p>
          <p>
            Expected processor proceeds:{" "}
            <strong>
              {unknown ? "Awaiting fee confirmation" : money(gross - businessFees)}
            </strong>
          </p>
          <p>
            Payments awaiting fee reconciliation: <strong>{unknown}</strong>
          </p>
          <p>
            Webhook events awaiting retry: <strong>{data.webhookBacklog || 0}</strong>
          </p>
        </div>
        <p>
          Customer-paid Paystack fees are retained by Paystack and do not reduce wallet
          credit or count as a RushBox expense. Expected proceeds are not proof of bank
          settlement. Confirm actual settlement funds against the ledger. Wallet funding
          and customer rounding balances are liabilities, not revenue.
        </p>
      </section>
      <section className="panel">
        <h2>Checkout sessions</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer / service</th>
                <th>Order total</th>
                <th>Wallet at quote</th>
                <th>Original funding</th>
                <th>Current funding</th>
                <th>Status</th>
                <th>Expires</th>
              </tr>
            </thead>
            <tbody>
              {(data.checkouts || []).map((row: Data) => (
                <tr key={row.id}>
                  <td>
                    {row.customer}
                    <br />
                    {label(row.service)}
                    <br />
                    <RecordReference value={row.id} />
                  </td>
                  <td>{money(row.totalKobo)}</td>
                  <td>{money(row.quotedWalletKobo)}</td>
                  <td>{money(row.quotedFundingKobo)}</td>
                  <td>{money(row.fundingKobo)}</td>
                  <td>
                    {label(row.status)}
                    <br />
                    {row.walletCreditStatus}
                    <br />
                    {row.orderPaymentStatus}
                  </td>
                  <td>{new Date(row.expiresAt).toLocaleString("en-NG")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.checkouts?.length && <p>No checkout sessions yet.</p>}
      </section>
      <section className="panel">
        <h2>Payment verification</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Provider / purpose</th>
                <th>Amount / fee</th>
                <th>Status / wallet credit</th>
                <th>Checkout</th>
              </tr>
            </thead>
            <tbody>
              {(data.transactions || []).map((row: Data) => (
                <tr key={row.id}>
                  <td>
                    <RecordReference value={row.reference} />
                  </td>
                  <td>
                    {row.choice === "wallet"
                      ? "RushBox Wallet"
                      : row.provider === "paystack"
                        ? "Paystack"
                        : "Flutterwave (historical)"}
                    <br />
                    {label(row.fundingKind || row.purpose)}
                    <br />
                    {label(row.method)}
                  </td>
                  <td>
                    {money(row.amountMinor)}
                    <br />
                    Fee:{" "}
                    {row.choice === "wallet"
                      ? "Not applicable"
                      : row.providerFeeKobo == null
                        ? "Not reconciled"
                        : money(row.providerFeeKobo)}
                  </td>
                  <td>
                    {label(row.status)}
                    <br />
                    {row.purpose === "funding"
                      ? row.paidAt
                        ? "Wallet credited"
                        : "Not credited"
                      : "Service payment"}
                  </td>
                  <td>
                    {row.checkoutSessionId ? (
                      <RecordReference value={row.checkoutSessionId} />
                    ) : (
                      "Not applicable"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
