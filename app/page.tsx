"use client";
import AdminManagement from "../components/admin-management";
import {
  AdminAccessProvider,
  StepUpAuthentication,
  useAdminAccess,
} from "../components/admin-access";
import RecordDetailsDrawer from "../components/record-details-drawer";

import { useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Bell,
  Building2,
  ClipboardList,
  PlusCircle,
  Store,
  Car,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Map,
  Menu,
  Moon,
  Package,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import QRCode from "qrcode";
import AdminActions from "../components/admin-actions";
import { io } from "socket.io-client";
import DispatchPicker from "../components/dispatch-picker";
import { GlobalSearch, ReportExport } from "../components/search-and-reports";
import AssetUpload from "../components/asset-upload";
import SupportConversation from "../components/support-conversation";
import PartnerCapacity from "../components/partner-capacity";
import VendorOrders from "../components/vendor-orders";
import ReportsPage from "../components/reports";
import AccountHistory from "../components/account-history";
import { readAdminResponse } from "../lib/api-response.mjs";
import { dateText, humanStatus, labelFor } from "../lib/detail-formatters.mjs";
import MenuImportReview from "../components/menu-import-review";
import VendorWorkspace, {
  currentVendorPath,
  isVendorModule,
  vendorModuleFor,
} from "../components/vendors/vendor-workspace";
import FinanceRevenue from "../components/finance-revenue";
import {
  Brand,
  WorkspaceNavigation,
  navigationGroups,
  useAdminTheme,
} from "../components/workspace-navigation";

const OperationsMap = dynamic(() => import("../components/operations-map"), {
  ssr: false,
});
const ZoneEditor = dynamic(() => import("../components/zone-editor"), { ssr: false });
type RecordData = Record<string, any>;
type Session = {
  userId: string;
  name: string;
  role: string;
  csrf: string;
  permissions: string[];
  businessName?: string;
  access?: {
    modules: string[];
    actions: string[];
    requirements?: Record<string, string[]>;
  };
  expiresAt: number;
};
const client = new QueryClient();
// Vendor sub-pages share the backend's single "vendors" module grant.
const accessId = (id: string) => (isVendorModule(id) ? "vendors" : id);
const modules = [
  { id: "finance-v2", label: "Finance & Revenue", icon: Wallet, permission: "finance" },
  { id: "termii", label: "SMS verification", icon: ShieldCheck, permission: "settings" },
  { id: "overview", label: "Overview", icon: LayoutDashboard, permission: "overview" },
  {
    id: "analytics",
    label: "Reports & analytics",
    icon: Activity,
    permission: "overview",
  },
  { id: "map", label: "Live operations", icon: Map, permission: "operations" },
  { id: "rides", label: "Taxi bookings", icon: Car, permission: "operations" },
  {
    id: "packages",
    label: "Package deliveries",
    icon: Package,
    permission: "operations",
  },
  {
    id: "orders",
    label: "Food & errands",
    icon: UtensilsCrossed,
    permission: "operations",
  },
  { id: "customers", label: "Customers", icon: Users, permission: "customers" },
  { id: "partners", label: "Drivers & riders", icon: Truck, permission: "partners" },
  {
    id: "applications",
    label: "Applications",
    icon: ClipboardCheck,
    permission: "partners",
  },
  { id: "fleet", label: "Company fleet", icon: Building2, permission: "fleet" },
  { id: "vendors", label: "Overview", icon: UtensilsCrossed, permission: "vendors" },
  { id: "vendors-restaurants", label: "All Restaurants", icon: Store, permission: "vendors" },
  {
    id: "vendors-onboard",
    label: "Onboard Restaurant",
    icon: PlusCircle,
    permission: "vendors",
  },
  { id: "vendors-setup", label: "Setup & Review", icon: ClipboardList, permission: "vendors" },
  {
    id: "vendors-approvals",
    label: "Pending Approvals",
    icon: ClipboardCheck,
    permission: "vendors",
  },
  {
    id: "vendors-published",
    label: "Published Restaurants",
    icon: BadgeCheck,
    permission: "vendors",
  },
  {
    id: "vendors-suspended",
    label: "Suspended Restaurants",
    icon: Ban,
    permission: "vendors",
  },
  { id: "wallets", label: "Customer wallets", icon: Wallet, permission: "finance" },
  {
    id: "payments",
    label: "Paystack payments",
    icon: CreditCard,
    permission: "finance",
  },
  { id: "ledger", label: "Financial ledger", icon: CreditCard, permission: "finance" },
  {
    id: "vendor-settlements",
    label: "Vendor settlements",
    icon: Building2,
    permission: "finance",
  },
  { id: "cash", label: "Cash reconciliation", icon: Wallet, permission: "finance" },
  {
    id: "settlements",
    label: "Approvals & settlements",
    icon: CreditCard,
    permission: "finance",
  },
  {
    id: "notifications",
    label: "Announcements",
    icon: Bell,
    permission: "notifications",
  },
  { id: "settings", label: "Service settings", icon: Settings, permission: "settings" },
  { id: "support", label: "Support centre", icon: LifeBuoy, permission: "support" },
  {
    id: "rbac-accounts",
    label: "Admin Accounts",
    icon: ShieldCheck,
    permission: "staff",
  },
  {
    id: "rbac-roles",
    label: "Roles & Permissions",
    icon: ShieldCheck,
    permission: "staff",
  },
  {
    id: "rbac-security",
    label: "Security & Sessions",
    icon: ShieldCheck,
    permission: "staff",
  },
  { id: "audit", label: "Activity Logs", icon: Activity, permission: "audit" },
  {
    id: "pricing-history",
    label: "Pricing history",
    icon: Settings,
    permission: "settings",
  },
];
async function api(path: string, body?: RecordData, csrf?: string) {
  const response = await fetch(`/api/backend/${path}`, {
    method: body ? "POST" : "GET",
    headers: body
      ? { "Content-Type": "application/json", ...(csrf ? { "X-CSRF-Token": csrf } : {}) }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  return readAdminResponse(response);
}
// Readable table text: enum codes become words, ISO timestamps and date
// fields show in West Africa Time, and empty values say "Not provided".
const enumPattern = /^[A-Za-z]+(?:_[A-Za-z0-9]+)+$|^[A-Z]{4,}$/;
const isoPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
function format(value: unknown, key = ""): string {
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    (typeof value === "string" && ["null", "undefined"].includes(value.trim()))
  )
    return "Not provided";
  if (Array.isArray(value))
    return value.length
      ? value
          .map((item) =>
            item && typeof item === "object"
              ? item.label || item.name || item.id || "Record"
              : format(item),
          )
          .join(", ")
      : "None";
  if (typeof value === "object") {
    const item = value as RecordData;
    return item.label || item.address || item.name || item.type || "View details";
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "eta" && typeof value === "number") return `${value} min`;
  if (
    (typeof value === "string" && isoPattern.test(value)) ||
    (/(?:At|_at)$/.test(key) && (typeof value === "number" || typeof value === "string"))
  )
    return dateText(value);
  if (typeof value === "string" && enumPattern.test(value)) return humanStatus(value);
  return String(value);
}
function Badge({ value }: { value: unknown }) {
  const label = format(value);
  const normalized = label.toLowerCase();
  const color = [
    "completed",
    "trip completed",
    "delivered",
    "active",
    "approved",
    "resolved",
    "paid",
  ].includes(normalized)
    ? "green"
    : [
          "cancelled",
          "rejected",
          "suspended",
          "failed",
          "failed delivery",
          "inactive",
          "disabled",
        ].includes(normalized)
      ? "red"
      : "amber";
  return <span className={`badge ${color}`}>{label}</span>;
}
function Login({ onSuccess }: { onSuccess: (session: Session) => void }) {
  const [challenge, setChallenge] = useState<RecordData | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (challenge?.uri) QRCode.toDataURL(challenge.uri).then(setQr);
  }, [challenge]);
  return (
    <main className="login-shell">
      <section className="login-brand">
        <Brand />
        <div>
          <span className="eyebrow">YOUR OPERATIONS, CONNECTED</span>
          <h1>
            One place.
            <br />
            Every moving part.
          </h1>
          <p>
            Manage your fleet, deliveries and customer experience with a clear view of
            your business.
          </p>
        </div>
        <div className="login-services">
          <Car /> Taxi <Package /> Packages <UtensilsCrossed /> Food
        </div>
      </section>
      <section className="login-form">
        <div className="security-icon">
          <ShieldCheck />
        </div>
        <span className="eyebrow">RUSHBOX OPERATIONS</span>
        <h2>{challenge ? "Verify your identity" : "Welcome back"}</h2>
        <p>
          {challenge?.enrollment
            ? "Add this account to your authenticator, then enter its six-digit code."
            : challenge
              ? "Enter the current code from your authenticator."
              : "Sign in with your authorized administrator account."}
        </p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            const values = Object.fromEntries(new FormData(event.currentTarget));
            try {
              if (challenge)
                onSuccess(
                  await api("verify", {
                    challenge: challenge.challenge,
                    code: values.code,
                  }),
                );
              else setChallenge(await api("login", values));
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {challenge ? (
            <>
              {qr && (
                <img className="qr" src={qr} alt="Authenticator enrollment QR code" />
              )}{" "}
              {challenge.secret && (
                <details>
                  <summary>Enter a setup key instead</summary>
                  <code>{challenge.secret}</code>
                </details>
              )}
              <label>
                Authenticator code
                <input
                  name="code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoFocus
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Phone number
                <input
                  name="phone"
                  type="tel"
                  autoComplete="username"
                  placeholder="080…"
                  required
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
            </>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : challenge ? "Verify & continue" : "Sign in securely"}{" "}
            <ArrowUpRight size={18} />
          </button>
        </form>
        <div className="login-note">
          <ShieldCheck size={16} /> Restricted access · Multi-factor authentication
          required
        </div>
      </section>
    </main>
  );
}
const preferredColumns: Record<string, string[]> = {
  customers: ["name", "phone", "email", "role", "status"],
  rides: ["id", "customerId", "status", "category", "paymentMethod", "estimatedFare"],
  packages: ["id", "customerId", "status", "paymentMethod", "estimatedFee"],
  orders: ["id", "type", "customerId", "status", "total"],
  partners: ["name", "driverId", "category", "services", "status"],
  applications: ["id", "userId", "service", "category", "status"],
  fleet: ["id", "registration", "type", "companyId", "status"],
  vendors: ["name", "category", "status", "eta", "needsProfileImage"],
  wallets: ["name", "id", "balance", "reserved"],
  cash: [
    "id",
    "service",
    "driverId",
    "amountDue",
    "amountCollected",
    "outstandingRemittance",
    "status",
  ],
  payments: [
    "createdAt",
    "environment",
    "reference",
    "customer",
    "purpose",
    "service",
    "method",
    "amount",
    "status",
    "orderId",
  ],
  ledger: [
    "environment",
    "createdAt",
    "kind",
    "amount",
    "customerId",
    "driverId",
    "operationKey",
  ],
  support: ["id", "userId", "subject", "status", "createdAt"],
  staff: ["name", "role", "status", "mfa"],
  audit: ["createdAt", "administrator", "action", "module", "result", "target"],
  settlements: [
    "environment",
    "createdAt",
    "kind",
    "userId",
    "amount",
    "status",
    "maker",
  ],
  "vendor-settlements": [
    "name",
    "id",
    "accruedEarnings",
    "verifiedPayouts",
    "outstanding",
    "unreconciledLegacyOrders",
  ],
  notifications: ["createdAt", "segment", "message", "recipients", "status"],
  settings: ["name", "base", "perKm", "commission", "updatedAt"],
  "pricing-history": ["createdAt", "service", "actor", "reason"],
};
function DataTable({
  rows,
  module,
  inspect,
}: {
  rows: RecordData[];
  module: string;
  inspect: (row: RecordData) => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const columns: ColumnDef<RecordData>[] = (
    preferredColumns[module] || ["id", "status"]
  ).map((key) => ({
    accessorKey: key,
    header: labelFor(key),
    cell: (info) =>
      key === "status" ? (
        <Badge value={info.getValue()} />
      ) : (
        <span
          className={
            [
              "amount",
              "estimatedFare",
              "estimatedFee",
              "total",
              "balance",
              "reserved",
              "amountDue",
              "amountCollected",
              "outstandingRemittance",
            ].includes(key)
              ? "money-cell"
              : "record-cell"
          }
          title={format(info.getValue(), key)}
        >
          {typeof info.getValue() === "number" &&
          [
            "amount",
            "estimatedFare",
            "estimatedFee",
            "total",
            "balance",
            "reserved",
            "amountDue",
            "amountCollected",
            "outstandingRemittance",
          ].includes(key) ? (
            new Intl.NumberFormat("en-NG", {
              style: "currency",
              currency: "NGN",
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(Number(info.getValue()))
          ) : typeof info.getValue() === "string" &&
            /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(info.getValue())) ? (
            <button
              className="copy-id"
              title={`Copy ${info.getValue()}`}
              onClick={(event) => {
                navigator.clipboard
                  .writeText(String(info.getValue()))
                  .then(() => {
                    (event.target as HTMLElement).textContent = "Copied";
                  })
                  .catch(() => inspect(info.row.original));
              }}
            >
              {String(info.getValue()).slice(0, 8)}…
            </button>
          ) : (
            format(info.getValue(), key)
          )}
        </span>
      ),
  }));
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
    onSortingChange: setSorting,
  });
  return (
    <div className="table-scroll">
      <table>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={
                    header.column.getIsSorted() === "asc"
                      ? "ascending"
                      : header.column.getIsSorted() === "desc"
                        ? "descending"
                        : "none"
                  }
                >
                  <button
                    className="sort-heading"
                    onClick={header.column.getToggleSortingHandler()}
                    aria-label={`Sort current page by ${header.id}`}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    <span aria-hidden="true">
                      {header.column.getIsSorted() === "asc"
                        ? "↑"
                        : header.column.getIsSorted() === "desc"
                          ? "↓"
                          : "↕"}
                    </span>
                  </button>
                </th>
              ))}
              <th />
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
              <td>
                <button
                  className="icon-button"
                  aria-label="View record"
                  onClick={() => inspect(row.original)}
                >
                  <ArrowUpRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty">
          <Package size={30} />
          <h3>No records to show</h3>
          <p>Records will appear here as your platform is used.</p>
        </div>
      )}
    </div>
  );
}
function JobMap({ record, module }: { record: RecordData; module: string }) {
  const query = useQuery<RecordData>({
    queryKey: ["module", "map", "job", record.id],
    queryFn: () => api("map"),
    refetchInterval: 5000,
    retry: false,
  });
  if (!query.data)
    return (
      <p className="form-note">
        {query.error ? query.error.message : "Loading live job map…"}
      </p>
    );
  const current = [
    ...query.data.rides,
    ...query.data.packages,
    ...(query.data.orders || []),
  ].find((job) => job.id === record.id);
  const driverId = current?.driverId || current?.riderId;
  return (
    <OperationsMap
      locateAdmin={false}
      data={{
        drivers: query.data.drivers.filter(
          (driver: RecordData) => driver.id === driverId,
        ),
        rides: module === "rides" ? [current || record] : [],
        packages: module === "packages" ? [current || record] : [],
        orders: module === "orders" ? [current || record] : [],
      }}
    />
  );
}
function Detail({
  record,
  module,
  session,
  close,
}: {
  record: RecordData;
  module: string;
  session: Session;
  close: () => void;
}) {
  const cache = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { can, canAction } = useAdminAccess();
  const managementRoute: Record<string, string> = {
    customers: "customers/status",
    partners: "partners/member",
    fleet: "fleet/maintenance",
    vendors: "vendors/save",
    settings: "settings/business",
    staff: "staff",
    payments: "payments/refund",
    settlements: "finance/review",
    notifications: "notifications/send",
  };
  const allowedAction =
    (module === "applications" &&
      record.status === "SUBMITTED" &&
      canAction("partners/review")) ||
    (["rides", "packages", "orders"].includes(module) && canAction(module + "/action")) ||
    (module === "support" && can("support.respond", "support.resolve"));
  return (
    <RecordDetailsDrawer
      record={record}
      module={module}
      permissions={session.permissions}
      close={close}
      hasManagement={Boolean(
        allowedAction ||
        (Array.isArray(record.documents) && record.documents.length) ||
        (Array.isArray(record.photos) && record.photos.length) ||
        record.pendingProof?.photoId ||
        [
          ["customers", "customers"],
          ["partners", "fleet"],
          ["fleet", "fleet"],
          ["vendors", "vendors"],
          ["settings", "settings"],
          ["staff", "staff"],
          ["payments", "finance"],
          ["settlements", "finance"],
          ["notifications", "notifications"],
        ].some(
          ([resource, permission]) =>
            module === resource && canAction(managementRoute[resource] || "unsupported"),
        ) ||
        (module === "cash" &&
          session.permissions.includes("finance") &&
          record.amountCollected > 0 &&
          record.outstandingRemittance > 0),
      )}
      map={
        ["rides", "packages", "orders"].includes(module) &&
        session.permissions.includes("operations") ? (
          <JobMap record={record} module={module} />
        ) : undefined
      }
      history={
        ["customers", "partners"].includes(module) ? (
          <AccountHistory resource={module as "customers" | "partners"} record={record} />
        ) : undefined
      }
    >
      {(Array.isArray(record.documents) ? record.documents : []).map(
        (document: RecordData) => (
          <a
            className="document-link"
            key={document.id}
            href={`/api/backend/${module === "fleet" ? "fleet-documents" : "documents"}/${document.id}`}
            target="_blank"
            rel="noreferrer"
          >
            View {document.purpose.replaceAll("_", " ")} ↗
          </a>
        ),
      )}
      {(Array.isArray(record.photos) ? record.photos : []).map((photo: RecordData) => (
        <a
          className="document-link"
          key={photo.id}
          href={`/api/backend/photos/${photo.id}`}
          target="_blank"
          rel="noreferrer"
        >
          View {photo.purpose} photo ↗
        </a>
      ))}
      {record.pendingProof?.photoId && (
        <a
          className="document-link"
          href={`/api/backend/photos/${record.pendingProof.photoId}`}
          target="_blank"
          rel="noreferrer"
        >
          View pending delivery proof ↗
        </a>
      )}
      <AdminActions
        module={module}
        record={record}
        csrf={session.csrf}
        permissions={session.permissions}
        done={() => {
          cache.invalidateQueries();
          close();
        }}
      />
      {module === "settings" &&
        ["taxi", "packages"].includes(record.id) &&
        session.permissions.includes("settings") && (
          <ZoneEditor
            record={record}
            csrf={session.csrf}
            done={() => {
              cache.invalidateQueries();
              close();
            }}
          />
        )}
      {["fleet", "vendors"].includes(module) &&
        session.permissions.includes(module === "fleet" ? "fleet" : "vendors") && (
          <AssetUpload
            module={module}
            record={record}
            csrf={session.csrf}
            done={() => {
              cache.invalidateQueries();
              close();
            }}
          />
        )}
      {module === "support" && (
        <SupportConversation
          record={record}
          csrf={session.csrf}
          userId={session.userId}
        />
      )}
      {module === "partners" && session.permissions.includes("fleet") && (
        <PartnerCapacity
          record={record}
          csrf={session.csrf}
          done={() => {
            cache.invalidateQueries();
            close();
          }}
        />
      )}
      {module === "vendors" && session.permissions.includes("vendors") && (
        <VendorOrders
          record={record}
          csrf={session.csrf}
          done={() => {
            cache.invalidateQueries();
            close();
          }}
        />
      )}
      {allowedAction && (
        <form
          className="action-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            setBusy(true);
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            try {
              if (
                !window.confirm(
                  "Confirm this change? The action and reason will be audited.",
                )
              )
                return;
              const endpoint =
                module === "applications"
                  ? "partners/review"
                  : module === "support"
                    ? "partners/support"
                    : `${module}/action`;
              await api(
                endpoint,
                {
                  ...fields,
                  ...(module === "orders" &&
                  fields.pickupLatitude &&
                  fields.pickupLongitude
                    ? {
                        pickup: {
                          latitude: Number(fields.pickupLatitude),
                          longitude: Number(fields.pickupLongitude),
                        },
                      }
                    : {}),
                  id: record.id,
                  userId: record.userId,
                  response: fields.reason,
                },
                session.csrf,
              );
              await cache.invalidateQueries();
              close();
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <h3>Manage this record</h3>
          {module === "applications" ? (
            <>
              <label>
                Review decision
                <select name="decision">
                  {canAction("partners/review", { decision: "CHANGES_REQUESTED" }) && (
                    <option value="CHANGES_REQUESTED">Request changes</option>
                  )}
                  {canAction("partners/review", { decision: "APPROVED" }) && (
                    <option value="APPROVED">Approve application</option>
                  )}
                  {canAction("partners/review", { decision: "REJECTED" }) && (
                    <option value="REJECTED">Reject application</option>
                  )}
                </select>
              </label>
              {record.category === "COMPANY_FLEET" && (
                <label>
                  Assigned company vehicle ID
                  <input
                    name="vehicleId"
                    placeholder="Required when approving a company fleet member"
                  />
                </label>
              )}
            </>
          ) : (
            module !== "support" && (
              <>
                <label>
                  Action
                  <select name="action">
                    {canAction(module + "/action", { action: "assign" }) && (
                      <>
                        <option value="assign">Assign / reassign partner</option>
                        <option value="cancel">Cancel request</option>
                      </>
                    )}
                    {module === "rides" && can("taxi.disputes.resolve") && (
                      <option value="resolve">Resolve dispute</option>
                    )}
                    {module === "packages" && can("delivery.disputes.resolve") && (
                      <>
                        <option value="approve-proof">Approve delivery proof</option>
                        <option value="resolve-return">Resolve outstanding return</option>
                        <option value="resolve-dispute">Resolve dispute</option>
                      </>
                    )}
                    {module === "orders" && (
                      <>
                        <option value="vendor-accept">Accept food order</option>
                        <option value="preparing">Mark preparing</option>
                        <option value="ready">Mark ready for pickup</option>
                      </>
                    )}
                  </select>
                </label>
                {session.permissions.includes("dispatch") && (
                  <DispatchPicker service={module} record={record} csrf={session.csrf} />
                )}
                {record.disputes?.some(
                  (dispute: RecordData) => dispute.status === "OPEN",
                ) && (
                  <label>
                    Dispute to resolve
                    <select name="disputeId">
                      {record.disputes
                        .filter((dispute: RecordData) => dispute.status === "OPEN")
                        .map((dispute: RecordData) => (
                          <option key={dispute.id} value={dispute.id}>
                            {dispute.reason || dispute.id}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </>
            )
          )}
          <label>
            {module === "support" ? "Response to customer" : "Recorded reason"}
            <textarea name="reason" required minLength={5} maxLength={1000} />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Confirm change"}
          </button>
        </form>
      )}
    </RecordDetailsDrawer>
  );
}
function Portal() {
  const cache = useQueryClient();
  const sessionQuery = useQuery<Session | null>({
    queryKey: ["session"],
    queryFn: async () => {
      try {
        return await api("session");
      } catch (error) {
        if ((error as RecordData).status === 401) return null;
        throw error;
      }
    },
    retry: false,
    refetchInterval: 60000,
  });
  const [module, setModule] = useState(
    () => vendorModuleFor(currentVendorPath()) || "overview",
  );
  useEffect(() => {
    // Vendor pages keep their own address; leaving the section clears it.
    if (!isVendorModule(module) && currentVendorPath())
      window.history.replaceState(null, "", window.location.pathname);
  }, [module]);
  useEffect(() => {
    // Opening a vendor link (or using back/forward) enters the Vendors section.
    const follow = () => {
      const owner = vendorModuleFor(currentVendorPath());
      if (owner) setModule((current) => (isVendorModule(current) ? current : owner));
    };
    window.addEventListener("hashchange", follow);
    window.addEventListener("popstate", follow);
    return () => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("popstate", follow);
    };
  }, []);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState("day");
  const [statusFilter, setStatusFilter] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const { dark, preference, changeTheme } = useAdminTheme();
  const [notifications, setNotifications] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [incomingSupport, setIncomingSupport] = useState<RecordData | null>(null);
  const [pendingSupportRecord, setPendingSupportRecord] = useState<RecordData | null>(
    null,
  );
  const [selected, setSelected] = useState<RecordData | null>(null);
  const session = sessionQuery.data;
  useEffect(() => {
    if (session?.access && !session.access.modules.includes(accessId(module))) {
      setModule(
        modules.find((item) => session.access?.modules.includes(item.id))?.id ||
          "no-access",
      );
    }
  }, [session, module]);
  const alertsQuery = useQuery<RecordData>({
    queryKey: ["admin-alerts"],
    queryFn: () => api("alerts"),
    enabled: Boolean(session) && notifications,
    refetchInterval: 30000,
  });
  useEffect(() => {
    if (
      !session?.permissions.some((permission) =>
        ["operations", "support"].includes(permission),
      )
    )
      return;
    let socket: ReturnType<typeof io> | undefined;
    let cancelled = false;
    api("socket-ticket")
      .then((grant) => {
        if (cancelled) return;
        socket = io(grant.url, {
          path: "/admin-socket.io",
          transports: ["websocket"],
          auth: { ticket: grant.ticket },
          reconnection: false,
        });
        socket.on("admin:update", () => {
          cache.invalidateQueries({ queryKey: ["module", "map"] });
          cache.invalidateQueries({ queryKey: ["support-thread"] });
        });
        socket.on("support:incoming-call", (event) => setIncomingSupport(event));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      socket?.disconnect();
    };
  }, [session?.userId, cache]);
  const dataQuery = useQuery<RecordData>({
    queryKey: ["module", module, query, page, period, statusFilter],
    queryFn: () =>
      api(
        `${module.startsWith("rbac-") ? "rbac" : module}?q=${encodeURIComponent(query)}&page=${page}&period=${period}&status=${encodeURIComponent(statusFilter)}`,
      ),
    enabled:
      Boolean(session) &&
      module !== "analytics" &&
      !isVendorModule(module) &&
      (!session?.access || session.access.modules.includes(module)),
    refetchInterval: module === "map" ? 5000 : 30000,
    retry: false,
  });
  useEffect(() => {
    if ((dataQuery.error as RecordData | null)?.status === 401) {
      cache.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
      cache.setQueryData(["session"], null);
    }
  }, [dataQuery.error, cache]);
  useEffect(() => {
    setPage(1);
    setSelected(null);
    setQuery("");
    setStatusFilter("");
  }, [module]);
  useEffect(() => {
    if (module === "support" && pendingSupportRecord) {
      setSelected(pendingSupportRecord);
      setPendingSupportRecord(null);
    }
  }, [module, pendingSupportRecord]);
  if (sessionQuery.isPending)
    return <div className="loading-page">Connecting to RushBox…</div>;
  if (sessionQuery.error)
    return (
      <div className="loading-page">
        <p className="error">{sessionQuery.error.message}</p>
        <button onClick={() => sessionQuery.refetch()}>Try again</button>
      </div>
    );
  if (!session)
    return (
      <div className={`portal ${dark ? "dark" : ""}`}>
        <Login
          onSuccess={(value) => {
            cache.setQueryData(["session"], value);
            cache.invalidateQueries({ queryKey: ["module"] });
          }}
        />
      </div>
    );
  const data = dataQuery.data;
  const title = modules.find((item) => item.id === module)?.label || "Workspace access";
  return (
    <AdminAccessProvider session={session}>
      <StepUpAuthentication
        csrf={session.csrf}
        done={() => void sessionQuery.refetch()}
      />
      <div className={`portal ${dark ? "dark" : ""} ${collapsed ? "collapsed" : ""}`}>
        <a className="skip-link" href="#workspace-content">
          Skip to content
        </a>
        {collapsed && (
          <button
            className="nav-backdrop"
            aria-label="Close navigation"
            onClick={() => setCollapsed(false)}
          />
        )}
        <aside className="sidebar" aria-label="Workspace navigation">
          <Brand />
          <WorkspaceNavigation
            modules={modules.filter(
              (item) =>
                !session.access || session.access.modules.includes(accessId(item.id)),
            )}
            permissions={session.permissions}
            current={module}
            navigate={setModule}
            open={collapsed}
            close={() => setCollapsed(false)}
          />
          <div className="sidebar-bottom">
            <div className="environment">
              <i />
              Local environment
            </div>
            <button
              onClick={async () => {
                await api("logout", {}, session.csrf);
                cache.clear();
                window.location.reload();
              }}
            >
              <LogOut size={18} />
              <span>Sign out</span>
            </button>
          </div>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="topbar-left">
              <button
                className="icon-button"
                aria-label="Open navigation"
                aria-expanded={collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                <Menu size={21} />
              </button>
              <span>
                {navigationGroups.find((group) => group.ids.includes(module))?.label ||
                  "Workspace"}{" "}
                <ChevronRight size={14} /> <strong>{title}</strong>
              </span>
            </div>
            <div className="topbar-right">
              <GlobalSearch navigate={setModule} />
              <label className="theme-select">
                <span className="sr-only">Color theme</span>
                <select
                  aria-label="Color theme"
                  value={preference}
                  onChange={(event) => changeTheme(event.target.value)}
                >
                  <option value="system">System theme</option>
                  <option value="light">Light mode</option>
                  <option value="dark">Dark mode</option>
                </select>
              </label>
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={20} />
                {Boolean(
                  alertsQuery.data?.rows?.some((row: RecordData) => row.count > 0),
                ) && <i />}
              </button>
              <button
                className="profile"
                aria-label="Admin profile"
                aria-expanded={profileMenu}
                onClick={() => setProfileMenu(!profileMenu)}
              >
                <span>{session.name.slice(0, 1)}</span>
                <div>
                  <strong>{session.name}</strong>
                  <small>{format(session.role)}</small>
                </div>
              </button>
            </div>
          </header>
          {profileMenu && (
            <section className="notification-popover">
              <h3>{session.name}</h3>
              <p>{format(session.role)} · MFA protected</p>
              <p>
                Session expires at{" "}
                {new Date(
                  (session as Session & { expiresAt: number }).expiresAt,
                ).toLocaleTimeString()}
                .
              </p>
              <button
                className="secondary"
                onClick={async () => {
                  await api("logout", {}, session.csrf);
                  cache.clear();
                  window.location.reload();
                }}
              >
                Sign out securely
              </button>
            </section>
          )}
          {notifications && (
            <section className="notification-popover">
              <h3>Operational notices</h3>
              {alertsQuery.data?.rows.map((alert: RecordData) => (
                <button
                  className="alert-link"
                  key={alert.module}
                  onClick={() => {
                    setModule(alert.module);
                    setNotifications(false);
                  }}
                >
                  {alert.count} · {alert.message}
                </button>
              ))}
              {alertsQuery.error && <p>{alertsQuery.error.message}</p>}
              <p>Live records refresh automatically. Push delivery is not configured.</p>
              {!alertsQuery.isPending &&
                !alertsQuery.error &&
                !alertsQuery.data?.rows?.length && <p>No operational notices.</p>}
            </section>
          )}
          <main className="content" id="workspace-content" tabIndex={-1}>
            {incomingSupport && (
              <section className="incoming-support-call">
                <strong>Incoming support call</strong>
                <p>
                  {incomingSupport.from} · {incomingSupport.ticketId}
                </p>
                <button
                  className="secondary"
                  onClick={async () => {
                    const result = await api(
                      `support?q=${encodeURIComponent(incomingSupport.ticketId)}`,
                    );
                    if (result.rows[0]) {
                      setModule("support");
                      setPendingSupportRecord({ ...result.rows[0], incomingCall: true });
                    }
                    setIncomingSupport(null);
                  }}
                >
                  Open to answer
                </button>
                <button className="secondary" onClick={() => setIncomingSupport(null)}>
                  Dismiss
                </button>
              </section>
            )}
            {isVendorModule(module) && (
              <>
                <VendorWorkspace
                  module={module}
                  setModule={setModule}
                  csrf={session.csrf}
                />
                {module === "vendors" && (
                  <MenuImportReview
                    inspect={(record) => {
                      window.location.hash = `#/vendors/setup/${record.id}`;
                    }}
                  />
                )}
              </>
            )}
            <div className="page-heading" hidden={isVendorModule(module)}>
              <div>
                <span className="eyebrow">RUSHBOX COMMAND CENTRE</span>
                <h1>{module === "overview" ? "Your business at a glance" : title}</h1>
                <p>
                  {module === "overview"
                    ? "A clear view of your people, services and daily operations."
                    : "Connected to your live RushBox backend."}
                </p>
              </div>
              <span className="live-indicator">
                <i />{" "}
                {dataQuery.isFetching
                  ? "Updating…"
                  : dataQuery.error
                    ? "Connection issue"
                    : "Connected data"}
              </span>
            </div>
            {dataQuery.error && (
              <div className="error" role="alert">
                {dataQuery.error.message}{" "}
                <button onClick={() => dataQuery.refetch()}>Retry</button>
                {(dataQuery.error as RecordData).status === 401 && (
                  <button onClick={() => sessionQuery.refetch()}>Sign in again</button>
                )}
              </div>
            )}
            {dataQuery.isPending && module !== "analytics" && !isVendorModule(module) && (
              <div className="skeleton-grid">
                {[1, 2, 3, 4].map((key) => (
                  <div className="skeleton" key={key} />
                ))}
              </div>
            )}
            {module === "analytics" && <ReportsPage />}
            {module === "no-access" && (
              <section className="panel">
                <h2>No responsibilities assigned</h2>
                <p>
                  Ask the Super Admin to assign an appropriate role before using this
                  workspace.
                </p>
              </section>
            )}
            {module.startsWith("rbac-") && data && (
              <AdminManagement
                section={module}
                data={data}
                csrf={session.csrf}
                userId={session.userId}
                api={api}
                done={() => {
                  void dataQuery.refetch();
                  void sessionQuery.refetch();
                }}
              />
            )}
            {module === "finance-v2" && data && (
              <FinanceRevenue
                data={data}
                csrf={session.csrf}
                api={api}
                done={() => {
                  void dataQuery.refetch();
                }}
              />
            )}
            {module === "termii" && data && (
              <section className="panel">
                <h2>Termii SMS verification</h2>
                <p>
                  Mode: {data.mode} ·{" "}
                  {data.configured ? "Configured" : "Configuration required"}
                </p>
                <p>
                  {data.totalRequests} requests · {data.successfulVerifications} verified
                  · {data.failedVerifications} failed attempts · {data.deliveryErrors}{" "}
                  delivery errors
                </p>
                <p>
                  Provider acceptance does not confirm handset delivery. OTP codes and
                  credentials are never shown here.
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Phone</th>
                      <th>Purpose</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Requested</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((row: RecordData) => (
                      <tr key={row.challengeId}>
                        <td>{row.maskedPhone}</td>
                        <td>{row.purpose}</td>
                        <td>{row.status}</td>
                        <td>{row.attempts}</td>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
            {module === "termii" && data?.recoveryEvents && (
              <section className="panel">
                <h2>Password recovery security</h2>
                <p>
                  Provider acceptance does not confirm handset delivery. Codes and reset
                  credentials are never displayed.
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Account",
                          "Account type",
                          "Phone",
                          "Requested",
                          "Verification",
                          "Reset",
                          "Failed attempts",
                          "SMS",
                          "Password change notice",
                          "Security indicator",
                        ].map((title) => (
                          <th key={title}>{title}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.recoveryEvents.map((row: RecordData) => (
                        <tr key={row.id}>
                          <td>{row.account}</td>
                          <td>{row.accountType}</td>
                          <td>{row.maskedPhone}</td>
                          <td>{new Date(row.createdAt).toLocaleString()}</td>
                          <td>{row.verification}</td>
                          <td>{row.completion}</td>
                          <td>{row.failedAttempts}</td>
                          <td>
                            {String(row.smsStatus).replaceAll("_", " ").toLowerCase()}
                          </td>
                          <td>
                            {String(row.notificationStatus)
                              .replaceAll("_", " ")
                              .toLowerCase()}
                          </td>
                          <td>
                            {row.suspicious
                              ? "Repeated failed verification"
                              : "No repeated failures"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {module === "overview" && data && (
              <>
                <div className="metrics">
                  {Object.entries(data.metrics)
                    .slice(0, 8)
                    .map(([label, value], index) => (
                      <article className="metric" key={label}>
                        <div>
                          <span>{label}</span>
                          <span className="metric-icon">
                            {index % 3 === 0 ? (
                              <Users size={18} />
                            ) : index % 3 === 1 ? (
                              <Car size={18} />
                            ) : (
                              <Package size={18} />
                            )}
                          </span>
                        </div>
                        <strong>
                          {label.includes("(NGN)")
                            ? new Intl.NumberFormat("en-NG", {
                                style: "currency",
                                currency: "NGN",
                              }).format(Number(value))
                            : Number(value).toLocaleString()}
                        </strong>
                        <small>From platform records</small>
                      </article>
                    ))}
                </div>
                <div className="overview-grid">
                  <section className="panel">
                    <header>
                      <div>
                        <h2>Service activity</h2>
                        <p>New bookings and orders · grouped by {period} (UTC)</p>
                      </div>
                      <select
                        aria-label="Chart interval"
                        className="interval-select"
                        value={period}
                        onChange={(event) => setPeriod(event.target.value)}
                      >
                        <option value="day">Daily</option>
                        <option value="week">Weekly</option>
                        <option value="month">Monthly</option>
                      </select>
                    </header>
                    <div className="chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.series}>
                          <defs>
                            <linearGradient id="activity" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#ff6b00" stopOpacity={0.24} />
                              <stop offset="100%" stopColor="#ff6b00" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 4"
                            vertical={false}
                            stroke="#e9eaee"
                          />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(date) => date.slice(5)}
                            tick={{ fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            labelFormatter={(label) =>
                              new Date(String(label)).toLocaleDateString("en-NG", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                timeZone: "UTC",
                              })
                            }
                          />
                          <Area
                            type="monotone"
                            name="Bookings & orders"
                            dataKey="jobs"
                            stroke="#ff6b00"
                            strokeWidth={2.5}
                            fill="url(#activity)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                  <section className="panel">
                    <header>
                      <div>
                        <h2>Operational alerts</h2>
                        <p>Things that need your attention</p>
                      </div>
                      <Bell size={19} />
                    </header>
                    {data.alerts.map((alert: string) => (
                      <div className="alert-item" key={alert}>
                        <span>
                          <Activity size={17} />
                        </span>
                        <p>{alert}</p>
                      </div>
                    ))}
                    <div className="alert-item">
                      <span>
                        <ShieldCheck size={17} />
                      </span>
                      <p>Your session is protected with MFA and role permissions.</p>
                    </div>
                  </section>
                </div>
                <section className="metrics secondary-metrics">
                  {Object.entries(data.metrics)
                    .slice(8)
                    .map(([label, value]) => (
                      <article className="metric" key={label}>
                        <div>
                          <span>{label}</span>
                        </div>
                        <strong>
                          {label.includes("(NGN)")
                            ? new Intl.NumberFormat("en-NG", {
                                style: "currency",
                                currency: "NGN",
                              }).format(Number(value))
                            : Number(value).toLocaleString()}
                        </strong>
                        <small>From platform records</small>
                      </article>
                    ))}
                </section>
                <section className="panel">
                  <header>
                    <div>
                      <h2>Recent activity</h2>
                      <p>Latest requests across your platform</p>
                    </div>
                  </header>
                  <DataTable rows={data.recent} module="orders" inspect={setSelected} />
                </section>
              </>
            )}
            {module === "map" && data && (
              <OperationsMap
                data={{
                  drivers: data.drivers,
                  rides: data.rides,
                  packages: data.packages,
                  orders: data.orders,
                  statuses: data.statuses,
                }}
              />
            )}
            {!module.startsWith("rbac-") &&
              !isVendorModule(module) &&
              !["overview", "map", "termii", "finance-v2", "no-access"].includes(
                module,
              ) &&
              data && (
                <section className="panel">
                  <header className="table-toolbar">
                    <div>
                      <h2>{title}</h2>
                      <p>
                        {data.total} {data.total === 1 ? "record" : "records"}
                      </p>
                    </div>
                    {data.statuses?.length > 0 && (
                      <select
                        className="interval-select"
                        aria-label="Filter by status"
                        value={statusFilter}
                        onChange={(event) => {
                          setStatusFilter(event.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="">All statuses</option>
                        {data.statuses.map((status: string) => (
                          <option key={status} value={status}>
                            {format(status)}
                          </option>
                        ))}
                      </select>
                    )}
                    <label className="search">
                      <Search size={17} />
                      <input
                        placeholder={`Search ${title.toLowerCase()}…`}
                        value={query}
                        onChange={(event) => {
                          setQuery(event.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                  </header>
                  {module === "settlements" && (
                    <p className="financial-notice">
                      Payout approval reserves funds; it does not confirm a bank transfer.
                      Company compensation and vehicle costs are posted as accruals after
                      a second review. Wallet adjustments affect service credit only.
                    </p>
                  )}
                  <div className="table-actions">
                    <AdminActions
                      module={module}
                      csrf={session.csrf}
                      permissions={session.permissions}
                      done={() => cache.invalidateQueries()}
                    />
                    <ReportExport resource={module} />
                  </div>
                  <DataTable
                    rows={data.rows || []}
                    module={module}
                    inspect={setSelected}
                  />
                  <footer className="pagination">
                    <span>
                      Page {page} · {data.total} {data.total === 1 ? "record" : "records"}
                    </span>
                    <div>
                      <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        disabled={page * data.size >= data.total}
                        onClick={() => setPage(page + 1)}
                        aria-label="Next page"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </footer>
                </section>
              )}
            <footer className="page-footer">
              <span>RushBox Admin · Local deployment</span>
              <span>Service-only wallets · Audited operations</span>
            </footer>
          </main>
        </div>
        {selected && (
          <Detail
            record={selected}
            module={module}
            session={session}
            close={() => setSelected(null)}
          />
        )}
      </div>
    </AdminAccessProvider>
  );
}
export default function Page() {
  return (
    <QueryClientProvider client={client}>
      <Portal />
    </QueryClientProvider>
  );
}
