"use client";
import { useEffect, useState } from "react";
import { useAdminAccess } from "./admin-access";
type Data = Record<string, any>;
export default function FinancialApprovals({
  api,
  csrf,
  done,
}: {
  api: (path: string, body?: Data, csrf?: string) => Promise<any>;
  csrf: string;
  done: () => void;
}) {
  const { can } = useAdminAccess();
  const [rows, setRows] = useState<Data[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const visible = can(
    "finance.withdrawals.approve",
    "finance.refunds.approve",
    "finance.wallet_adjustments.approve",
    "finance.wallet_adjustments.execute",
    "finance.payouts.execute",
    "finance.refunds.execute",
    "finance.refunds.initiate",
    "finance.settlements.manage",
  );
  async function refresh() {
    try {
      const result = await api("rbac/financial-approvals");
      setRows(result.rows);
    } catch (failure) {
      setError((failure as Error).message);
    }
  }
  useEffect(() => {
    if (visible) void refresh();
  }, [visible]);
  if (!visible) return null;
  return (
    <section className="panel">
      <div className="save-row">
        <h2>Financial approval requests</h2>
        <button disabled={busy} onClick={refresh}>
          Refresh requests
        </button>
      </div>
      <p>
        Dual approval applies only when enabled by the Super Admin. The initiator cannot
        approve their own request. Approving a request does not itself send a payment.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Responsibility</th>
              <th>Amount</th>
              <th>Requested by</th>
              <th>Status</th>
              <th>Requested</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  {String(row.group)
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, (c) => c.toUpperCase())}
                </td>
                <td>
                  {new Intl.NumberFormat("en-NG", {
                    style: "currency",
                    currency: "NGN",
                  }).format(row.amountKobo / 100)}
                </td>
                <td>{row.maker}</td>
                <td>{String(row.status).replaceAll("_", " ").toLowerCase()}</td>
                <td>{new Date(row.createdAt).toLocaleString()}</td>
                <td>
                  {row.status === "PENDING" &&
                    row.canApprove &&
                    ["APPROVED", "REJECTED"].map((decision) => (
                      <button
                        key={decision}
                        disabled={busy}
                        onClick={async () => {
                          const reason = prompt(
                            "Record your review reason (at least 10 characters).",
                          );
                          if (!reason) return;
                          setBusy(true);
                          setError("");
                          try {
                            await api(
                              "rbac/financial-approvals/review",
                              { id: row.id, decision, reason },
                              csrf,
                            );
                            await refresh();
                            done();
                          } catch (failure) {
                            setError((failure as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {decision === "APPROVED" ? "Approve" : "Reject"}
                      </button>
                    ))}
                  {row.status === "APPROVED" && row.canExecute && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !confirm(
                            "Execute this approved financial action? Existing payout and provider verification safeguards still apply.",
                          )
                        )
                          return;
                        setBusy(true);
                        setError("");
                        try {
                          await api(row.execution.route, row.execution.body, csrf);
                          await refresh();
                          done();
                        } catch (failure) {
                          setError((failure as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Execute approved action
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>No financial approval requests are available.</p>}
    </section>
  );
}
