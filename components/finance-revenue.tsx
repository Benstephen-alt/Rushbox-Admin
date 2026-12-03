"use client";
import PaystackTreasury from "./paystack-treasury";
import ServicePaymentOperations from "./service-payment-operations";
import { useAdminAccess } from "./admin-access";
import FinancialApprovals from "./financial-approvals";
import PaystackFinance from "./paystack-finance";

import { useEffect, useRef, useState } from "react";
import RecordReference from "./record-reference";
import FinanceOperations from "./finance-operations";
import { displayHundredths, parseHundredths } from "./financial-inputs.mjs";

type Data = Record<string, any>;
const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    value / 100,
  );
const tabs = [
  ["overview", "Financial overview"],
  ["subscriptions", "Weekly subscriptions"],
  ["charges", "Service charges"],
  ["delivery", "Delivery pricing"],
  ["withdrawals", "Withdrawals"],
  ["payments", "Payment controls"],
  ["operations", "Reconciliation & operations"],
  ["history", "Ledger & history"],
];
const charges = [
  ["Taxi service charge", "taxi"],
  ["Package service charge", "package"],
  ["Errand service charge", "errand"],
  ["Food delivery service charge", "food.deliveryServiceCharge"],
];
const read = (value: Data | undefined, path: string) =>
  path.split(".").reduce((item, part) => item?.[part], value);
const assign = (value: Data, path: string, item: any) => {
  const parts = path.split(".");
  let target = value;
  for (const part of parts.slice(0, -1)) target = target[part] ||= {};
  target[parts.at(-1)!] = item;
};
const switchFields = [
  ["payments", "Enable financial pricing", "enabled"],
  ["delivery", "Enable food pricing", "food.enabled"],
  ["subscriptions", "Enable taxi subscription billing", "subscriptions.taxi.enabled"],
  [
    "subscriptions",
    "Enforce taxi subscriptions for new jobs",
    "subscriptions.taxi.enforcement",
  ],
  [
    "subscriptions",
    "Enable independent rider subscription billing",
    "subscriptions.rider.enabled",
  ],
  [
    "subscriptions",
    "Enforce rider subscriptions for new jobs",
    "subscriptions.rider.enforcement",
  ],
  ["withdrawals", "Enable withdrawal requests", "withdrawal.enabled"],
  ["payments", "Enable cash collections", "cash.enabled"],
  [
    "withdrawals",
    "Require cash debt reconciliation before withdrawals",
    "cash.blockWithdrawalsForDebt",
  ],
];
const numberFields = [
  ["charges", "Food order service charge (%)", "food.serviceRateBps", "percent"],
  ["charges", "Restaurant commission (%)", "food.restaurantCommissionBps", "percent"],
  ["delivery", "Price per started 5 km (₦)", "food.bandPriceKobo", "money"],
  ["delivery", "Maximum road distance (metres)", "food.maxDistanceMetres", "nullable"],
  [
    "subscriptions",
    "Taxi driver weekly fee (₦)",
    "subscriptions.taxi.amountKobo",
    "money",
  ],
  [
    "subscriptions",
    "Taxi grace period (hours)",
    "subscriptions.taxi.graceHours",
    "integer",
  ],
  [
    "subscriptions",
    "Taxi reminder window (hours)",
    "subscriptions.taxi.reminderHours",
    "integer",
  ],
  [
    "subscriptions",
    "Independent rider weekly fee (₦)",
    "subscriptions.rider.amountKobo",
    "money",
  ],
  [
    "subscriptions",
    "Rider grace period (hours)",
    "subscriptions.rider.graceHours",
    "integer",
  ],
  [
    "subscriptions",
    "Rider reminder window (hours)",
    "subscriptions.rider.reminderHours",
    "integer",
  ],
  ["withdrawals", "Minimum withdrawal (₦)", "withdrawal.minKobo", "money"],
  ["withdrawals", "Maximum withdrawal (₦)", "withdrawal.maxKobo", "nullable-money"],
  ["withdrawals", "Withdrawal processing fee (₦)", "withdrawal.feeKobo", "money"],
  ["withdrawals", "Daily withdrawal limit (₦)", "withdrawal.dailyLimitKobo", "money"],
];

export default function FinanceRevenue({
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
  const { can, session } = useAdminAccess();
  const configPermissions: Record<string, string> = {
    taxi: "finance.config.taxi",
    package: "finance.config.package",
    errand: "finance.config.errand",
    "food.deliveryServiceCharge": "finance.config.delivery",
    "food.serviceRateBps": "finance.config.food",
    "food.restaurantCommissionBps": "finance.config.food",
    "food.enabled": "finance.config.food",
    "food.bandPriceKobo": "finance.config.distance",
    "food.maxDistanceMetres": "finance.config.distance",
  };
  const canField = (path: string): boolean => {
    if (path === "enabled")
      return [
        "taxi",
        "delivery",
        "package",
        "errand",
        "food",
        "distance",
        "taxi_subscription",
        "rider_subscription",
        "withdrawals",
      ].every((key) => can("finance.config." + key));
    const permission = path.startsWith("subscriptions.taxi")
      ? "finance.config.taxi_subscription"
      : path.startsWith("subscriptions.rider")
        ? "finance.config.rider_subscription"
        : path.startsWith("withdrawal") || path.startsWith("cash")
          ? "finance.config.withdrawals"
          : configPermissions[path];
    return !!permission && can(permission);
  };
  const tabAllowed = (id: string) => {
    if (id === "overview")
      return can(
        "finance.ledger.view",
        "finance.revenue.view",
        "analytics.financial.view",
      );
    if (id === "history") return can("finance.ledger.view");
    if (id === "operations")
      return (
        !!session?.permissions.some(
          (p) => p.startsWith("finance.") && !p.startsWith("finance.config."),
        ) || !session
      );
    if (id === "payments")
      return (
        can(
          "finance.payments.view",
          "finance.reconciliation.view",
          "finance.activation.manage",
        ) || canField("enabled")
      );
    return (
      switchFields.some(([section, , path]) => section === id && canField(path)) ||
      numberFields.some(([section, , path]) => section === id && canField(path)) ||
      (id === "charges" && charges.some(([, path]) => canField(path)))
    );
  };
  const allowedTabs = tabs.filter(([id]) => tabAllowed(id));
  const [tab, setTab] = useState(allowedTabs[0]?.[0] || "operations");
  useEffect(() => {
    if (!tabAllowed(tab)) setTab(allowedTabs[0]?.[0] || "operations");
  }, [session, tab]);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirmation, setConfirmation] = useState<Data | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const configuration = data.pricing?.config;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (confirmation) dialog.current?.showModal();
  }, [confirmation]);
  const journals = (data.journals || []).filter(
    (row: Data) =>
      (!from || row.created_at >= Date.parse(from)) &&
      (!to || row.created_at < Date.parse(to) + 86400000),
  );
  const lines = journals.flatMap((row: Data) => row.lines);
  const net = (kinds: string[]) =>
    lines
      .filter((line: Data) => kinds.includes(line.kind))
      .reduce((sum: number, line: Data) => sum + line.credit_kobo - line.debit_kobo, 0);
  const revenue = data.revenueSummary
    ? data.revenueSummary
        .filter(
          (row: Data) =>
            (!from || row.createdAt >= Date.parse(from)) &&
            (!to || row.createdAt < Date.parse(to) + 86400000),
        )
        .reduce((total: number, row: Data) => total + row.amountKobo, 0)
    : net(["PLATFORM_REVENUE", "SUBSCRIPTION_REVENUE"]);
  const liability = (pattern: RegExp) =>
    (data.trialBalance || [])
      .filter((row: Data) => pattern.test(row.kind))
      .reduce((sum: number, row: Data) => sum + row.creditKobo - row.debitKobo, 0);
  const pendingWithdrawals = (data.withdrawals || [])
    .filter((row: Data) =>
      ["PENDING", "APPROVED", "PROCESSING", "AWAITING_FUNDS", "REQUIRES_REVIEW"].includes(
        row.status,
      ),
    )
    .reduce((sum: number, row: Data) => sum + row.amountKobo, 0);
  const changeTab = (id: string) => setTab(id);
  const settingsTabs = [
    "subscriptions",
    "charges",
    "delivery",
    "withdrawals",
    "payments",
  ];
  return (
    <div className="finance-workspace">
      <div className="finance-context">
        <span className="badge blue">{data.environment} environment</span>
        <span className={`badge ${data.active ? "green" : "amber"}`}>
          {data.active ? "Ledger active" : "Activation pending"}
        </span>
        <span>Published settings apply to future quotes.</span>
      </div>
      <div
        className="section-tabs"
        role="tablist"
        aria-label="Finance sections"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const index = allowedTabs.findIndex(([id]) => id === tab);
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? allowedTabs.length - 1
                : (index + (event.key === "ArrowRight" ? 1 : -1) + allowedTabs.length) %
                  allowedTabs.length;
          setTab(allowedTabs[next][0]);
          document.getElementById(`finance-tab-${allowedTabs[next][0]}`)?.focus();
        }}
      >
        {allowedTabs.map(([id, label]) => (
          <button
            type="button"
            role="tab"
            id={`finance-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`finance-panel-${settingsTabs.includes(id) ? "settings" : id}`}
            tabIndex={tab === id ? 0 : -1}
            key={id}
            onClick={() => changeTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "payments" && <PaystackFinance data={data} />}
      <section
        className="finance-overview"
        id="finance-panel-overview"
        role="tabpanel"
        aria-labelledby="finance-tab-overview"
        hidden={tab !== "overview" || !tabAllowed("overview")}
      >
        <div className="panel finance-intro">
          <h2>Financial overview</h2>
          <p>
            Recognized revenue from posted journals. Customer collections, restaurant
            sales and partner earnings are separate from platform revenue.
          </p>
          <div className="filter-row">
            <label>
              From (UTC)
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label>
              Through (UTC)
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                min={from || undefined}
              />
            </label>
          </div>
        </div>
        <div className="metrics finance-kpis">
          {[
            ["Platform revenue", revenue],
            ["Subscription revenue", net(["SUBSCRIPTION_REVENUE"])],
            ["Other platform revenue", net(["PLATFORM_REVENUE"])],
            ["Customer wallet liabilities", liability(/^CUSTOMER_WALLET$/)],
            ["Driver earnings payable", liability(/^DRIVER_(PENDING|AVAILABLE)$/)],
            ["Rider earnings payable", liability(/^RIDER_(PENDING|AVAILABLE)$/)],
            ["Payment processing expenses", -net(["PAYMENT_FEES"])],
            ["Transfer expenses", -net(["TRANSFER_EXPENSE"])],
            ["Refund expenses", -net(["REFUND_EXPENSE"])],
            ["Pending withdrawals", pendingWithdrawals],
            [
              "Partner earnings liabilities",
              liability(/^(DRIVER|RIDER)_(PENDING|AVAILABLE)$/),
            ],
            [
              "Restaurant settlement liabilities",
              liability(/^RESTAURANT_(PENDING|AVAILABLE)$/),
            ],
          ]
            .filter(
              ([label]) => label === "Platform revenue" || can("finance.ledger.view"),
            )
            .map(([label, value], index) => (
              <article className="metric" key={String(label)}>
                <span>{String(label)}</span>
                <strong>{money(Number(value))}</strong>
                <small>
                  {index < 3
                    ? "Posted journals · selected period"
                    : "Current ledger snapshot · all dates"}
                </small>
              </article>
            ))}
        </div>
        <div className="panel">
          <h2>
            {configuration ? "Pricing is configured" : "Configure your business pricing"}
          </h2>
          <p>
            {configuration
              ? "Review weekly subscriptions and service pricing before publishing a new version."
              : "No example business rates are prefilled. Configure all pricing sections, then publish one complete version."}
          </p>
          <button
            hidden={!tabAllowed("subscriptions")}
            className="secondary"
            onClick={() => setTab("subscriptions")}
          >
            Review pricing settings →
          </button>
          <button className="secondary" onClick={() => setTab("operations")}>
            Open reconciliation & operations →
          </button>
        </div>
      </section>
      <section
        className="panel finance-settings"
        id="finance-panel-settings"
        role="tabpanel"
        aria-labelledby={`finance-tab-${tab}`}
        hidden={
          !settingsTabs.includes(tab) ||
          (!switchFields.some(([section, , path]) => section === tab && canField(path)) &&
            !numberFields.some(
              ([section, , path]) => section === tab && canField(path),
            ) &&
            !(tab === "charges" && charges.some(([, path]) => canField(path))))
        }
      >
        <h2>{tabs.find(([id]) => id === tab)?.[1]}</h2>
        <p>
          Amounts are in naira and rates in percent. Saving publishes the complete
          configuration as an audited, immutable version; existing booking snapshots keep
          their agreed pricing.
        </p>
        <form
          key={data.pricing?.id || "unconfigured"}
          className="action-form pricing-form"
          noValidate
          onChange={() => {
            setDirty(true);
            setSaved("");
          }}
          onInvalidCapture={(event) => {
            const input = event.target as HTMLInputElement;
            const group = input.closest<HTMLElement>("[data-settings-tab]");
            if (group) {
              setTab(group.dataset.settingsTab!);
              requestAnimationFrame(() => input.focus());
            }
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const invalid = Array.from(event.currentTarget.elements).find(
              (element) => element instanceof HTMLInputElement && !element.validity.valid,
            ) as HTMLInputElement | undefined;
            if (invalid) {
              const group = invalid.closest<HTMLElement>("[data-settings-tab]");
              if (group) setTab(group.dataset.settingsTab!);
              requestAnimationFrame(() => {
                invalid.focus();
                invalid.reportValidity();
              });
              return;
            }
            if (busy) return;
            setError("");
            setSaved("");
            try {
              const values = new FormData(event.currentTarget);
              const config: Data = structuredClone(
                configuration || { currency: "NGN", withdrawal: { mode: "MANUAL" } },
              );
              for (const [, , path] of switchFields)
                if (canField(path)) assign(config, path, values.get(path) === "on");
              for (const [, , path, type] of numberFields)
                if (canField(path))
                  assign(
                    config,
                    path,
                    type.includes("money") || type === "percent"
                      ? parseHundredths(values.get(path), type.startsWith("nullable"))
                      : type === "nullable" && values.get(path) === ""
                        ? null
                        : Number(values.get(path)),
                  );
              for (const [, path] of charges) {
                if (!canField(path)) continue;
                assign(config, `${path}.enabled`, values.get(`${path}.enabled`) === "on");
                assign(config, `${path}.type`, values.get(`${path}.type`));
                for (const key of ["fixedKobo", "rateBps", "minKobo", "maxKobo"])
                  assign(
                    config,
                    `${path}.${key}`,
                    parseHundredths(values.get(`${path}.${key}`), key === "maxKobo"),
                  );
              }
              setConfirmation({
                config,
                effectiveAt: values.get("effectiveAt")
                  ? new Date(String(values.get("effectiveAt"))).toISOString()
                  : "now",
                reason: values.get("reason"),
              });
            } catch (failure) {
              setError((failure as Error).message);
            }
          }}
        >
          {settingsTabs.map((id) => (
            <div key={id} data-settings-tab={id} hidden={tab !== id}>
              <div className="settings-grid">
                {switchFields
                  .filter(([section]) => section === id)
                  .map(([, label, path]) => (
                    <label className="switch-field" key={path} hidden={!canField(path)}>
                      <input
                        type="checkbox"
                        name={path}
                        defaultChecked={read(configuration, path) === true}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
              </div>
              {id === "subscriptions" && (
                <p className="form-note">
                  Billing covers seven days. Company delivery riders retain their existing
                  exemption. Enforcement and grace periods affect eligibility for new
                  jobs.
                </p>
              )}
              {id === "charges" && (
                <div className="settings-grid">
                  {charges.map(([title, path]) => (
                    <fieldset key={path} hidden={!canField(path)}>
                      <legend>{title}</legend>
                      <label className="switch-field">
                        <input
                          type="checkbox"
                          name={`${path}.enabled`}
                          defaultChecked={read(configuration, `${path}.enabled`) === true}
                        />
                        Charge enabled
                      </label>
                      <label>
                        Calculation
                        <select
                          name={`${path}.type`}
                          defaultValue={read(configuration, `${path}.type`) || "fixed"}
                        >
                          <option value="fixed">Fixed amount</option>
                          <option value="percentage">Percentage</option>
                        </select>
                      </label>
                      <div className="settings-grid">
                        {[
                          ["Fixed amount (₦)", "fixedKobo"],
                          ["Percentage (%)", "rateBps"],
                          ["Minimum (₦)", "minKobo"],
                          ["Maximum (₦)", "maxKobo"],
                        ].map(([label, field]) => (
                          <label key={field}>
                            {label}
                            <input
                              type="number"
                              min="0"
                              max={field === "rateBps" ? 100 : undefined}
                              step="0.01"
                              name={`${path}.${field}`}
                              required={field !== "maxKobo"}
                              defaultValue={displayHundredths(
                                read(configuration, `${path}.${field}`),
                              )}
                            />
                            {field === "maxKobo" && (
                              <small>Leave blank for no maximum.</small>
                            )}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}
              <div className="settings-grid">
                {numberFields
                  .filter(([section]) => section === id)
                  .map(([, label, path, type]) => (
                    <label key={path} hidden={!canField(path)}>
                      {label}
                      <input
                        type="number"
                        min="0"
                        max={type === "percent" ? 100 : undefined}
                        step={type.includes("money") || type === "percent" ? "0.01" : "1"}
                        name={path}
                        required={!type.startsWith("nullable")}
                        defaultValue={
                          type.includes("money") || type === "percent"
                            ? displayHundredths(read(configuration, path))
                            : (read(configuration, path) ?? "")
                        }
                      />
                      {type.startsWith("nullable") && (
                        <small>Leave blank for no limit.</small>
                      )}
                    </label>
                  ))}
              </div>
              {id === "delivery" && (
                <p className="form-note">
                  Road distance is verified by the existing routing service. Each started
                  5 km band uses the configured price. No minimum distance setting exists
                  in the current schema.
                </p>
              )}
              {id === "withdrawals" && (
                <p className="form-note">
                  Payouts support approved Paystack transfers or manual bank settlement.
                  Existing bank verification, administrator approval and evidence
                  requirements still apply. Cash reconciliation controls are in
                  Reconciliation & operations.
                </p>
              )}
              {id === "payments" && (
                <p className="form-note">
                  Paystack credentials, provider environment and wallet-funding approvals
                  remain server-managed. This page does not expose secrets or introduce
                  unsupported wallet switches. Existing Paystack Payments and Customer
                  Wallets pages remain in the Finance navigation.
                </p>
              )}
            </div>
          ))}
          <div className="publish-footer">
            <div className="settings-grid">
              <label>
                Effective date (local time)
                <input type="datetime-local" name="effectiveAt" />
                <small>Leave blank to apply from publication.</small>
              </label>
              <label>
                Reason for change
                <input
                  name="reason"
                  required
                  minLength={10}
                  maxLength={1000}
                  placeholder="Explain this pricing change"
                />
              </label>
            </div>
            <div className="save-row">
              <span role="status">
                {dirty ? "Unsaved changes" : "No unpublished changes"}
              </span>
              <button className="primary" disabled={busy}>
                {busy ? "Publishing…" : "Review & publish version"}
              </button>
            </div>
          </div>
        </form>
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="success-notice" role="status">
          {saved}
        </p>
      )}
      <div
        id="finance-panel-operations"
        role="tabpanel"
        aria-labelledby="finance-tab-operations"
        hidden={tab !== "operations"}
      >
        <PaystackTreasury data={data} csrf={csrf} api={api} done={done} />
        <ServicePaymentOperations data={data} csrf={csrf} api={api} done={done} />
        <FinancialApprovals csrf={csrf} api={api} done={done} />
        <FinanceOperations data={data} csrf={csrf} api={api} done={done} />
      </div>
      <div
        id="finance-panel-history"
        role="tabpanel"
        aria-labelledby="finance-tab-history"
        hidden={tab !== "history" || !tabAllowed("history")}
      >
        <section className="panel">
          <h2>Pricing history</h2>
          <table>
            <thead>
              <tr>
                <th>Version</th>
                <th>Effective</th>
                <th>Administrator</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {data.pricingHistory.map((row: Data) => (
                <tr key={row.id}>
                  <td>
                    <RecordReference value={row.id} />
                  </td>
                  <td>{new Date(row.effective_at).toLocaleString()}</td>
                  <td>{row.actor_id}</td>
                  <td>{row.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Historical reconciliation</h2>
          <p>{data.migration.note}</p>
          <table>
            <thead>
              <tr>
                <th>Environment</th>
                <th>Original record kind</th>
                <th>Count</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.migration.groups.map((row: Data) => (
                <tr key={`${row.environment}:${row.kind}`}>
                  <td>{row.environment}</td>
                  <td>{row.kind}</td>
                  <td>{row.count}</td>
                  <td>
                    {money(row.amountKobo)}{" "}
                    {row.invalidCount ? `(${row.invalidCount} invalid records)` : ""}
                  </td>
                  <td>{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Double-entry journals</h2>
          <button
            onClick={() => {
              const cells = (value: unknown) => {
                const text = String(value ?? "");
                return `"${(/^[=+\-@\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`;
              };
              const rows = [
                [
                  "Reference",
                  "Time (UTC)",
                  "Account",
                  "Owner",
                  "Debit kobo",
                  "Credit kobo",
                ],
                ...journals.flatMap((row: Data) =>
                  row.lines.map((line: Data) => [
                    row.reference,
                    new Date(row.created_at).toISOString(),
                    line.kind,
                    line.owner_id,
                    line.debit_kobo,
                    line.credit_kobo,
                  ]),
                ),
              ];
              const url = URL.createObjectURL(
                new Blob([rows.map((row) => row.map(cells).join(",")).join("\r\n")], {
                  type: "text/csv;charset=utf-8",
                }),
              );
              const link = document.createElement("a");
              link.href = url;
              link.download = `rushbox-${data.environment}-journals.csv`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Export filtered journals (kobo)
          </button>
          {!journals.length && <p>No posted journals in this period.</p>}
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Date</th>
                <th>Account / owner</th>
                <th>Debit</th>
                <th>Credit</th>
              </tr>
            </thead>
            <tbody>
              {journals.flatMap((row: Data) =>
                row.lines.map((line: Data, index: number) => (
                  <tr key={`${row.id}:${index}`}>
                    <td>
                      <RecordReference value={row.reference} />
                    </td>
                    <td>{new Date(row.created_at).toLocaleString()}</td>
                    <td>
                      {line.kind} / {line.owner_id}
                    </td>
                    <td>{money(line.debit_kobo)}</td>
                    <td>{money(line.credit_kobo)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </section>
      </div>
      {confirmation && (
        <dialog
          className="confirm-dialog"
          ref={dialog}
          aria-labelledby="publish-title"
          onCancel={() => {
            if (!busy) setConfirmation(null);
          }}
        >
          <h2 id="publish-title">Publish this pricing version?</h2>
          <p>
            This publishes all pricing sections together. Confirm the amounts, effective
            date and reason before continuing. Existing quotes and booking snapshots are
            preserved.
          </p>
          <div className="confirmation-summary">
            {numberFields
              .filter(([, , , type]) => type.includes("money") || type === "percent")
              .map(([, label, path, type]) => (
                <p key={path}>
                  <span>{label}</span>
                  <strong>
                    {type === "percent"
                      ? displayHundredths(read(confirmation.config, path)) + "%"
                      : read(confirmation.config, path) === null
                        ? "No limit"
                        : money(read(confirmation.config, path))}
                  </strong>
                </p>
              ))}
          </div>
          <details className="confirmation-summary">
            <summary>Review service charges and controls</summary>
            {charges.map(([title, path]) => (
              <div key={path}>
                <h3>{title}</h3>
                <p>
                  {read(confirmation.config, path + ".enabled") ? "Enabled" : "Disabled"}{" "}
                  · {read(confirmation.config, path + ".type")}
                </p>
                {["fixedKobo", "rateBps", "minKobo", "maxKobo"].map((field) => (
                  <p key={field}>
                    <span>
                      {
                        (
                          {
                            fixedKobo: "Fixed amount",
                            rateBps: "Rate",
                            minKobo: "Minimum",
                            maxKobo: "Maximum",
                          } as Data
                        )[field]
                      }
                    </span>
                    <strong>
                      {read(confirmation.config, path + "." + field) === null
                        ? "No limit"
                        : field === "rateBps"
                          ? displayHundredths(
                              read(confirmation.config, path + "." + field),
                            ) + "%"
                          : money(read(confirmation.config, path + "." + field))}
                    </strong>
                  </p>
                ))}
              </div>
            ))}
            {switchFields.map(([, label, path]) => (
              <p key={path}>
                <span>{label}</span>
                <strong>{read(confirmation.config, path) ? "On" : "Off"}</strong>
              </p>
            ))}
          </details>
          <p>
            <strong>Effective:</strong>{" "}
            {confirmation.effectiveAt === "now"
              ? "On publication"
              : new Date(confirmation.effectiveAt).toLocaleString()}
          </p>
          <p>
            <strong>Reason:</strong> {confirmation.reason}
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="save-row">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Back to editing
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (busy) return;
                setBusy(true);
                setError("");
                try {
                  await api("finance-v2/pricing", confirmation, csrf);
                  setConfirmation(null);
                  setDirty(false);
                  setSaved(
                    "Pricing version published. Existing booking snapshots retain their agreed pricing.",
                  );
                  done();
                } catch (failure) {
                  setError((failure as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Publishing…" : "Confirm & publish"}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
