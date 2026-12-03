"use client";
import { useAdminAccess } from "./admin-access";
import { humanStatus } from "../lib/detail-formatters.mjs";
import { useState, useRef } from "react";
import RestaurantManager from "./restaurant-manager";

type Field = {
  name: string;
  label: string;
  type?: string;
  options?: string[];
  value?: any;
  required?: boolean;
};
type Definition = {
  title: string;
  endpoint: string;
  fields: Field[];
  convert?: (values: Record<string, any>) => Record<string, any>;
};
export default function AdminActions({
  module,
  record,
  csrf,
  permissions,
  done,
}: {
  module: string;
  record?: Record<string, any>;
  csrf: string;
  permissions: string[];
  done: () => void;
}) {
  const { canAction } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [financialKind, setFinancialKind] = useState(
    canAction("finance/request", { kind: "WALLET_ADJUSTMENT" })
      ? "WALLET_ADJUSTMENT"
      : canAction("finance/request", { kind: "REFUND" })
        ? "REFUND"
        : "PARTNER_PAYOUT",
  );
  const requestId = useRef("");
  if (module === "vendors" && permissions.includes("vendors"))
    return <RestaurantManager record={record} csrf={csrf} done={done} />;
  const definitions: Definition[] = [];
  if (module === "payments" && record && permissions.includes("finance")) {
    for (const [title, endpoint] of [
      ["Reconcile with Paystack", "payments/reconcile"],
      ["Refund eligible booking amount", "payments/refund"],
      ["Check refund status", "payments/refund-check"],
    ])
      definitions.push({
        title,
        endpoint,
        fields: [],
        convert: () => ({ id: record.id }),
      });
  }

  if (module === "fleet" && permissions.includes("fleet"))
    definitions.push({
      title: "Configure company dispatch priority",
      endpoint: "partners/settings",
      fields: [
        {
          name: "taxi",
          label: "Taxi dispatch priority",
          options: ["ROAD_ETA", "COMPANY_FLEET_FIRST"],
        },
        {
          name: "delivery",
          label: "Delivery dispatch priority",
          options: ["ROAD_ETA", "COMPANY_FLEET_FIRST"],
        },
      ],
      convert: (values) => ({
        prioritizeCompanyTaxi: values.taxi === "COMPANY_FLEET_FIRST",
        prioritizeCompanyDelivery: values.delivery === "COMPANY_FLEET_FIRST",
      }),
    });
  if (module === "fleet" && record && permissions.includes("fleet"))
    definitions.push({
      title: "Manage vehicle maintenance",
      endpoint: "fleet/maintenance",
      fields: [
        {
          name: "status",
          label: "Vehicle operational status",
          options: ["ACTIVE", "MAINTENANCE", "INACTIVE"],
          value: record.status,
        },
        {
          name: "nextServiceAt",
          label: "Next service date",
          type: "date",
          value: record.nextServiceAt,
          required: false,
        },
        { name: "reason", label: "Maintenance / status change reason" },
      ],
      convert: (values) => ({ ...values, id: record.id }),
    });
  if (
    module === "cash" &&
    record &&
    permissions.includes("finance") &&
    record.amountCollected > 0 &&
    record.outstandingRemittance > 0
  )
    definitions.push({
      title: "Reconcile collected cash",
      endpoint: "cash/reconcile",
      fields: [{ name: "reason", label: "Verified remittance reference and reason" }],
      convert: (values) => ({ ...values, id: record.id, service: record.service }),
    });
  if (module === "support" && record && permissions.includes("support"))
    definitions.push({
      title: "Assign support ticket",
      endpoint: "support/update",
      fields: [
        {
          name: "assignee",
          label: "Support staff account ID",
          value: record.assignee,
          required: false,
        },
        {
          name: "priority",
          label: "Priority",
          options: ["LOW", "NORMAL", "HIGH", "URGENT"],
          value: record.priority || "NORMAL",
        },
        { name: "note", label: "Internal staff note", required: false },
      ],
      convert: (values) => ({ ...values, id: record.id }),
    });
  const number = (values: Record<string, any>, keys: string[]) => {
    for (const key of keys) values[key] = Number(values[key]);
    return values;
  };
  if (module === "vendors" && permissions.includes("vendors")) {
    definitions.push({
      title: record ? "Edit vendor" : "Add vendor",
      endpoint: "vendors/save",
      fields: [
        { name: "name", label: "Vendor name", value: record?.name },
        { name: "category", label: "Category", value: record?.category },
        { name: "address", label: "Pickup address", value: record?.address },
        {
          name: "eta",
          label: "Preparation time (minutes)",
          type: "number",
          value: record?.eta || 30,
        },
        {
          name: "active",
          label: "Availability",
          options: ["ACTIVE", "SUSPENDED"],
          value: record?.active === false ? "SUSPENDED" : "ACTIVE",
        },
      ],
      convert: (values) => ({
        ...number(values, ["eta"]),
        id: record?.id,
        active: values.active === "ACTIVE",
      }),
    });
    if (record)
      definitions.push({
        title: "Add menu product",
        endpoint: "vendors/product",
        fields: [
          { name: "name", label: "Product name" },
          { name: "price", label: "Price (NGN)", type: "number" },
        ],
        convert: (values) => ({ ...number(values, ["price"]), vendorId: record.id }),
      });
  }
  if (module === "customers" && record && permissions.includes("customers"))
    definitions.push({
      title: "Change account status",
      endpoint: "customers/status",
      fields: [
        {
          name: "status",
          label: "Account status",
          options: ["ACTIVE", "SUSPENDED"],
          value: record.status,
        },
        { name: "reason", label: "Recorded reason" },
      ],
      convert: (values) => ({ ...values, id: record.id }),
    });
  if (module === "fleet" && permissions.includes("fleet")) {
    definitions.push({
      title: "Register company vehicle",
      endpoint: "partners/vehicle",
      fields: [
        { name: "registration", label: "Registration number" },
        { name: "label", label: "Make, model and plate" },
        { name: "type", label: "Vehicle type", options: ["CAR", "MOTORCYCLE"] },
        { name: "companyId", label: "Company ID" },
      ],
    });
    definitions.push({
      title: "Invite company fleet member",
      endpoint: "partners/invite",
      fields: [
        { name: "phone", label: "Existing customer phone", type: "tel" },
        { name: "companyId", label: "Company ID" },
        { name: "service", label: "Service", options: ["TAXI_DRIVER", "DELIVERY_RIDER"] },
      ],
      convert: (values) => ({ ...values, services: [values.service] }),
    });
  }
  if (module === "partners" && record && permissions.includes("fleet"))
    definitions.push({
      title: "Update partner operations",
      endpoint: "partners/member",
      fields: [
        {
          name: "status",
          label: "Operational status",
          options: ["ACTIVE", "SUSPENDED", "INACTIVE"],
          value: record.status,
        },
        {
          name: "payoutPolicy",
          label: "Payout policy",
          options: ["MANUAL", "WEEKLY", "MONTHLY"],
          value: record.payoutPolicy,
        },
        {
          name: "commissionRate",
          label: "Independent commission rate (0–0.5)",
          type: "number",
          value: record.commissionRate,
        },
        {
          name: "compensationType",
          label: "Company compensation",
          options: ["PER_JOB", "REVENUE_SHARE", "FIXED_PERIOD"],
          value: record.compensation?.type,
        },
        {
          name: "compensationAmount",
          label: "Company fixed amount (NGN)",
          type: "number",
          value: record.compensation?.amount || 0,
        },
        {
          name: "compensationShare",
          label: "Company revenue share (0–1)",
          type: "number",
          value: record.compensation?.share || 0,
        },
        { name: "vehicleId", label: "Company vehicle ID", required: false },
        { name: "reason", label: "Recorded reason" },
      ],
      convert: (values) => ({
        ...number(values, ["commissionRate", "compensationAmount", "compensationShare"]),
        userId: record.userId,
      }),
    });
  if (module === "staff" && permissions.includes("staff"))
    definitions.push({
      title: "Grant or change staff access",
      endpoint: "staff",
      fields: [
        { name: "userId", label: "Existing account ID", value: record?.id },
        {
          name: "role",
          label: "Admin role",
          options: [
            "SUPER_ADMIN",
            "OPERATIONS_ADMIN",
            "DISPATCH_ADMIN",
            "FINANCE_ADMIN",
            "SUPPORT_ADMIN",
            "FLEET_MANAGER",
            "VENDOR_MANAGER",
          ],
          value: record?.role,
        },
        { name: "active", label: "Access", options: ["ACTIVE", "DISABLED"] },
      ],
      convert: (values) => ({ ...values, active: values.active === "ACTIVE" }),
    });
  if (module === "settlements" && permissions.includes("finance")) {
    if (!record)
      definitions.push({
        title: "Request financial adjustment",
        endpoint: "finance/request",
        fields: [
          {
            name: "kind",
            label: "Request type",
            options: [
              "WALLET_ADJUSTMENT",
              "REFUND",
              "PARTNER_PAYOUT",
              "VENDOR_PAYOUT",
              "COMPANY_COMPENSATION",
              "FLEET_COST",
            ],
          },
          {
            name: "direction",
            label: "Adjustment direction (refunds always credit)",
            options: ["CREDIT", "DEBIT"],
          },
          { name: "userId", label: "Customer or partner account ID" },
          { name: "vendorId", label: "Vendor ID" },
          { name: "vehicleId", label: "Company vehicle ID" },
          {
            name: "reference",
            label: "Compensation period or verified invoice reference",
          },
          { name: "amount", label: "Amount (NGN)", type: "number" },
          {
            name: "captureKey",
            label: "Original capture key (refunds)",
            required: false,
          },
          { name: "reason", label: "Documented reason (at least 10 characters)" },
        ],
        convert: (values) => ({
          ...number(values, ["amount"]),
          requestId: requestId.current || (requestId.current = crypto.randomUUID()),
        }),
      });
    if (record?.status === "PENDING")
      definitions.push({
        title: "Review financial request",
        endpoint: "finance/review",
        fields: [
          { name: "decision", label: "Decision", options: ["APPROVED", "REJECTED"] },
          { name: "reason", label: "Review reason (at least 10 characters)" },
        ],
        convert: (values) => ({ ...values, id: record.id }),
      });
  }
  if (module === "notifications" && permissions.includes("notifications"))
    definitions.push({
      title: "Send in-app announcement",
      endpoint: "notifications/send",
      fields: [
        {
          name: "segment",
          label: "Recipients",
          options: [
            "CUSTOMERS",
            "SELECTED_CUSTOMERS",
            "TAXI_DRIVER",
            "DELIVERY_RIDER",
            "COMPANY_FLEET",
            "INDEPENDENT_PARTNER",
          ],
        },
        { name: "message", label: "Announcement message" },
        {
          name: "userIds",
          label:
            "Selected customer account IDs (comma separated; only needed for selected customers)",
          required: false,
        },
      ],
      convert: (values) => ({
        ...values,
        userIds: String(values.userIds || "")
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean),
      }),
    });
  if (
    module === "settings" &&
    record?.id === "business" &&
    permissions.includes("settings")
  )
    definitions.push({
      title: "Update business profile",
      endpoint: "settings/business",
      fields: [
        {
          name: "businessName",
          label: "Business name",
          value: record.businessName || "RushBox",
        },
        {
          name: "supportEmail",
          label: "Support email",
          type: "email",
          value: record.supportEmail,
          required: false,
        },
        {
          name: "supportPhone",
          label: "Support phone",
          type: "tel",
          value: record.supportPhone,
          required: false,
        },
        {
          name: "address",
          label: "Business address",
          value: record.address,
          required: false,
        },
      ],
    });
  if (
    module === "settings" &&
    record &&
    ["taxi", "packages", "food"].includes(record.id) &&
    permissions.includes("settings")
  ) {
    const fields: Field[] =
      record.id === "food"
        ? ["base", "perKm", "service"].map((name) => ({
            name,
            label:
              name === "base"
                ? "Base delivery fee"
                : name === "perKm"
                  ? "Price per kilometre"
                  : "Service fee",
            type: "number",
            value: record[name],
          }))
        : record.id === "packages"
          ? [
              "base",
              "perKm",
              "serviceFee",
              "perExtraKg",
              "includedWeightKg",
              "maxWeightKg",
              "minimumFee",
            ].map((name) => ({
              name,
              label: name.replace(/([A-Z])/g, " $1"),
              type: "number",
              value: record[name] ?? 0,
            }))
          : [
              {
                name: "commission",
                label: "Independent taxi commission (0–0.5)",
                type: "number",
                value: record.commission,
              },
            ];
    definitions.push({
      title: "Update service pricing",
      endpoint: "settings/pricing",
      fields: [...fields, { name: "reason", label: "Change reason" }],
      convert: (values) => {
        const reason = values.reason;
        delete values.reason;
        return {
          id: record.id,
          reason,
          values: number(
            values,
            fields.map((field) => field.name),
          ),
        };
      },
    });
  }
  if (module === "vendors" && record && permissions.includes("vendors")) {
    for (const product of Array.isArray(record.items) ? record.items : [])
      definitions.push({
        title: `Edit menu: ${product.name}`,
        endpoint: "vendors/product",
        fields: [
          { name: "name", label: "Product name", value: product.name },
          { name: "price", label: "Price (NGN)", type: "number", value: product.price },
          {
            name: "available",
            label: "Availability",
            options: ["AVAILABLE", "SOLD_OUT"],
            value: product.available === false ? "SOLD_OUT" : "AVAILABLE",
          },
        ],
        convert: (values) => ({
          ...number(values, ["price"]),
          id: product.id,
          vendorId: record.id,
          available: values.available === "AVAILABLE",
        }),
      });
    const profile = {
      id: record.id,
      name: record.name,
      category: record.category,
      address: record.address,
      eta: record.eta,
      active: record.active !== false,
    };
    definitions.push({
      title: "Configure vendor delivery pricing",
      endpoint: "vendors/save",
      fields: [
        ...["base", "perKm", "service"].map((name) => ({
          name,
          label: name.replace(/([A-Z])/g, " $1") + " (NGN; blank uses platform rate)",
          type: "number",
          value: record.deliveryPricing?.[name],
          required: false,
        })),
        {
          name: "commissionRate",
          label: "Vendor commission rate (0–0.5)",
          type: "number",
          value: record.commissionRate || 0,
        },
      ],
      convert: (values) => ({
        ...profile,
        commissionRate: Number(values.commissionRate),
        deliveryPricing: Object.fromEntries(
          ["base", "perKm", "service"]
            .filter((key) => values[key] !== "")
            .map((key) => [key, Number(values[key])]),
        ),
      }),
    });
    definitions.push({
      title: "Configure vendor opening hours",
      endpoint: "vendors/save",
      fields: [
        {
          name: "enabled",
          label: "Opening-hours rule",
          options: ["ALWAYS_OPEN", "SCHEDULED"],
          value: record.hours?.enabled ? "SCHEDULED" : "ALWAYS_OPEN",
        },
        {
          name: "open",
          label: "Opens (Lagos time)",
          type: "time",
          value: record.hours?.open || "08:00",
        },
        {
          name: "close",
          label: "Closes (Lagos time)",
          type: "time",
          value: record.hours?.close || "22:00",
        },
        {
          name: "days",
          label: "Open weekdays (0=Sunday, 1=Monday … 6=Saturday)",
          value: (record.hours?.days || [0, 1, 2, 3, 4, 5, 6]).join(","),
        },
      ],
      convert: (values) => ({
        ...profile,
        hours: {
          enabled: values.enabled === "SCHEDULED",
          open: values.open,
          close: values.close,
          days: String(values.days).split(",").map(Number),
        },
      }),
    });
    definitions.push({
      title: "Configure vendor pickup location",
      endpoint: "vendors/save",
      fields: [
        {
          name: "latitude",
          label: "Pickup latitude",
          type: "number",
          value: record.location?.latitude,
        },
        {
          name: "longitude",
          label: "Pickup longitude",
          type: "number",
          value: record.location?.longitude,
        },
      ],
      convert: (values) => ({
        ...profile,
        location: {
          latitude: Number(values.latitude),
          longitude: Number(values.longitude),
        },
      }),
    });
  }
  if (
    module === "settings" &&
    record?.id === "taxi" &&
    permissions.includes("settings")
  ) {
    for (const [category, fare] of Object.entries(record.fares || {}) as [
      string,
      Record<string, any>,
    ][]) {
      const keys = [
        "base",
        "perKm",
        "bookingFee",
        "perMinute",
        "minimumFare",
        "waitingPerMinute",
        "freeWaitingMinutes",
        "maximumWaitingFee",
        "cancellationFee",
      ];
      definitions.push({
        title: `Configure ${fare.name} fares`,
        endpoint: "settings/pricing",
        fields: [
          ...keys.map((name) => ({
            name,
            label:
              name.replace(/([A-Z])/g, " $1") +
              (name === "freeWaitingMinutes" ? " (minutes)" : " (NGN)"),
            type: "number",
            value: fare[name] ?? (name === "freeWaitingMinutes" ? 3 : 0),
          })),
          { name: "reason", label: "Change reason" },
        ],
        convert: (values) => {
          const reason = values.reason;
          delete values.reason;
          return {
            id: "taxi",
            reason,
            values: {
              fares: {
                ...record.fares,
                [category]: { ...fare, ...number(values, keys) },
              },
            },
          };
        },
      });
    }
  }
  if (
    module === "settings" &&
    record?.id === "packages" &&
    permissions.includes("settings")
  )
    definitions.push({
      title: "Configure package size surcharges",
      endpoint: "settings/pricing",
      fields: [
        ...["small", "medium", "large"].map((name) => ({
          name,
          label: `${name} package surcharge (NGN)`,
          type: "number",
          value: record.sizeSurcharges[name],
        })),
        { name: "reason", label: "Change reason" },
      ],
      convert: (values) => {
        const reason = values.reason;
        delete values.reason;
        return {
          id: "packages",
          reason,
          values: { sizeSurcharges: number(values, ["small", "medium", "large"]) },
        };
      },
    });
  const permitted = definitions.filter((definition) => canAction(definition.endpoint));
  if (!permitted.length) return null;
  const definition = permitted[Math.min(selected, permitted.length - 1)];
  return (
    <div className="admin-actions">
      <button className="secondary" onClick={() => setOpen(!open)}>
        {open ? "Close actions" : record ? "Manage record" : permitted[0].title}
      </button>
      {open && (
        <form
          className="action-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            try {
              const values = Object.fromEntries(new FormData(event.currentTarget));
              const payload = definition.convert ? definition.convert(values) : values;
              if (
                !window.confirm(
                  "Confirm this action? It will be recorded in the audit trail.",
                )
              )
                return;
              const response = await fetch(`/api/backend/${definition.endpoint}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
                body: JSON.stringify(payload),
              });
              const result = await response.json();
              if (response.status === 428)
                window.dispatchEvent(new Event("rushbox:step-up"));
              if (!response.ok) throw new Error(result.error || "Action failed");
              if (result.approvalRequired) {
                setError(result.message);
                done();
                return;
              }
              setOpen(false);
              requestId.current = "";
              done();
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {permitted.length > 1 && (
            <label>
              Operation
              <select
                value={selected}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                {permitted.map((definition, index) => (
                  <option value={index} key={definition.title}>
                    {definition.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <h3>{definition.title}</h3>
          {definition.fields
            .filter((field) => {
              if (module !== "settlements" || record) return true;
              if (field.name === "userId")
                return !["VENDOR_PAYOUT", "FLEET_COST"].includes(financialKind);
              if (field.name === "vendorId") return financialKind === "VENDOR_PAYOUT";
              if (field.name === "vehicleId") return financialKind === "FLEET_COST";
              if (field.name === "reference")
                return ["COMPANY_COMPENSATION", "FLEET_COST"].includes(financialKind);
              if (field.name === "captureKey") return financialKind === "REFUND";
              if (field.name === "direction")
                return financialKind === "WALLET_ADJUSTMENT";
              return true;
            })
            .map((field) => (
              <label key={`${selected}-${field.name}`}>
                {field.label}
                {field.options ? (
                  <select
                    name={field.name}
                    defaultValue={field.name === "kind" ? financialKind : field.value}
                    onChange={
                      field.name === "kind"
                        ? (event) => setFinancialKind(event.target.value)
                        : undefined
                    }
                  >
                    {field.options
                      .filter(
                        (option) =>
                          field.name !== "kind" ||
                          canAction("finance/request", { kind: option }),
                      )
                      .map((option) => (
                        <option key={option} value={option}>
                          {humanStatus(option)}
                        </option>
                      ))}
                  </select>
                ) : (
                  <input
                    name={field.name}
                    type={field.type || "text"}
                    step={field.type === "number" ? "any" : undefined}
                    defaultValue={field.value}
                    required={field.required !== false}
                    maxLength={1000}
                  />
                )}
              </label>
            ))}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Confirm & save"}
          </button>
        </form>
      )}
    </div>
  );
}
