"use client";
import { humanStatus, moneyText } from "../lib/detail-formatters.mjs";
import { SmallReference } from "./record-details-drawer";
import { useState } from "react";
export default function VendorOrders({
  record,
  csrf,
  done,
}: {
  record: Record<string, any>;
  csrf: string;
  done: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="action-form">
      <h3>Vendor orders</h3>
      {!(record.orders || []).length && (
        <p className="form-note">This vendor has no orders yet.</p>
      )}
      {(record.orders || []).map((order: any) => {
        const action = !order.vendorStatus
          ? "vendor-accept"
          : order.vendorStatus === "ACCEPTED"
            ? "preparing"
            : order.vendorStatus === "PREPARING"
              ? "ready"
              : null;
        return (
          <article className="vendor-order-summary" key={order.id}>
            <div>
              <strong>{order.number || <SmallReference value={order.id} />}</strong>
              <p>
                {humanStatus(order.status)} ·{" "}
                {order.vendorStatus
                  ? humanStatus(order.vendorStatus)
                  : "Awaiting vendor acceptance"}
              </p>
              <small>Order value: {moneyText(order.total)}</small>
            </div>
            {action &&
              !["completed", "cancelled", "in_progress"].includes(order.status) && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      const response = await fetch("/api/backend/orders/action", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "X-CSRF-Token": csrf,
                        },
                        body: JSON.stringify({
                          id: order.id,
                          action,
                          reason: `Vendor preparation update: ${action}`,
                        }),
                      });
                      const result = await response.json();
                      if (!response.ok) throw new Error(result.error);
                      done();
                    } catch (error) {
                      setError((error as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {action === "vendor-accept"
                    ? "Accept order"
                    : action === "preparing"
                      ? "Start preparation"
                      : "Ready for pickup"}
                </button>
              )}
          </article>
        );
      })}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
