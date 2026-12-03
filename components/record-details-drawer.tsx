"use client";
import { useEffect, useRef, useState } from "react";
import { Building2, CheckCircle2, Circle, Copy, UserRound, X } from "lucide-react";
import {
  dateText,
  financeKey,
  humanStatus,
  labelFor,
  moneyText,
  scalarText,
  sensitiveKey,
  structured,
  technicalKey,
} from "../lib/detail-formatters.mjs";

type Row = Record<string, any>;
export function StatusPill({ value }: { value: unknown }) {
  const text = humanStatus(value);
  const normalized = String(value || "").toLowerCase();
  const tone =
    /^(active|approved|completed|paid|delivered|verified|published|confirmed|ready|online)$/.test(
      normalized,
    )
      ? "green"
      : /failed|rejected|cancelled|suspended|inactive|offline/.test(normalized)
        ? "red"
        : /progress|transit|assigned|accepted/.test(normalized)
          ? "blue"
          : "amber";
  return <span className={`badge ${tone}`}>{text}</span>;
}
export function SmallReference({ value }: { value: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = String(value || "");
  return (
    <button
      className="detail-reference"
      type="button"
      title={text}
      aria-label={`Copy reference ${text}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      <Copy size={12} />
      {copied
        ? "Copied"
        : text.length > 18
          ? `${text.slice(0, 8)}…${text.slice(-5)}`
          : text || "Not provided"}
      <span className="sr-only" role="status">
        {copied ? "Reference copied" : ""}
      </span>
    </button>
  );
}
export function ReadableValue({
  field,
  value,
  finance = false,
  depth = 0,
}: {
  field: string;
  value: any;
  finance?: boolean;
  depth?: number;
}) {
  const parsed = structured(value);
  if (parsed.malformed)
    return (
      <span className="detail-warning" role="alert">
        This information could not be read. The original record is preserved; contact
        support to review it.
      </span>
    );
  value = parsed.value;
  if (value === null || value === undefined || value === "")
    return <span className="detail-muted">Not provided</span>;
  if (sensitiveKey(field))
    return <span className="detail-muted">Protected information</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="detail-muted">None recorded</span>;
    if (field === "days")
      return (
        <span>
          {value
            .map(
              (day) =>
                [
                  "Sunday",
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                ][day] || "Not provided",
            )
            .join(", ")}
        </span>
      );
    if (field === "priceRange")
      return (
        <span>
          {value.map((amount) => moneyText(amount)).join(" – ")}{" "}
          <span className="detail-muted">(confirmation required)</span>
        </span>
      );
    if (value.every((item) => item === null || typeof item !== "object"))
      return (
        <ul className="detail-list">
          {value.map((item, index) => (
            <li key={index}>{scalarText(field, item)}</li>
          ))}
        </ul>
      );
    return (
      <div className="detail-record-list">
        {value.map((item, index) =>
          item && typeof item === "object" ? (
            <details key={index} className="detail-subrecord">
              <summary>
                {item.name ||
                  item.label ||
                  item.subject ||
                  item.reason ||
                  // Timeline entries: show when they happened, not "Item 3".
                  (item.at || item.createdAt || item.timestamp
                    ? dateText(item.at || item.createdAt || item.timestamp)
                    : `${labelFor(field)} ${index + 1}`)}
                {item.status && <StatusPill value={item.status} />}
              </summary>
              <ReadableFields value={item} finance={finance} depth={depth + 1} />
            </details>
          ) : (
            <p key={index}>{scalarText(field, item)}</p>
          ),
        )}
      </div>
    );
  }
  if (typeof value === "object") {
    if (depth > 7)
      return (
        <span className="detail-muted">
          This information contains too many nested entries to display. Contact support
          for help reviewing it.
        </span>
      );
    return <ReadableFields value={value} finance={finance} depth={depth + 1} />;
  }
  if (/(?:Id|Ids|_id)$|^id$|^reference$|operationKey|requestId/i.test(field))
    return <SmallReference value={value} />;
  if (/status|decision|environment/.test(field.toLowerCase()))
    return <StatusPill value={value} />;
  return <span>{scalarText(field, value)}</span>;
}
export function ReadableFields({
  value,
  finance = false,
  depth = 0,
  include,
  exclude = [],
}: {
  value: Row;
  finance?: boolean;
  depth?: number;
  include?: (key: string) => boolean;
  exclude?: string[];
}) {
  const parsed = structured(value);
  if (parsed.malformed) return <ReadableValue field="information" value={value} />;
  const object = parsed.value;
  if (!object || typeof object !== "object")
    return <ReadableValue field="information" value={object} />;
  const entries = Object.entries(object).filter(
    ([key]) =>
      !sensitiveKey(key) &&
      !technicalKey(key) &&
      !exclude.includes(key) &&
      (finance || !financeKey(key)) &&
      (!include || include(key)),
  );
  if (!entries.length)
    return <p className="detail-muted">No additional information recorded.</p>;
  return (
    <dl className="business-fields">
      {entries.map(([key, item]) => (
        <div key={key}>
          <dt>{labelFor(key)}</dt>
          <dd>
            <ReadableValue field={key} value={item} finance={finance} depth={depth} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="business-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function RestaurantOverview({ record }: { record: Row }) {
  const menu = structured(record.items).value;
  const categories = structured(record.menuCategories).value;
  const categoryNames = Array.isArray(categories)
    ? categories
        .map((category) => (typeof category === "string" ? category : category?.name))
        .filter((name) => typeof name === "string" && name.trim())
    : Array.isArray(menu)
      ? [
          ...new Set(
            menu
              .map((item: Row) => item.category)
              .filter((name) => typeof name === "string" && name.trim()),
          ),
        ]
      : [];
  return (
    <>
      <ReadableFields
        value={{
          restaurantName: record.name,
          description: record.description,
          status: record.status,
          address: record.address,
          phone: record.contactPhone,
          email: record.contactEmail,
          menuItems: Array.isArray(menu) ? menu.length : null,
          profileImage: record.profileImageId ? "Uploaded" : "Not uploaded",
          coverImage: record.coverImageId ? "Uploaded" : "Not uploaded",
        }}
      />
      <h4 className="restaurant-category-heading">Menu categories</h4>
      {categoryNames.length ? (
        <div className="detail-chips">
          {categoryNames.map((name: string) => (
            <span key={name}>{name}</span>
          ))}
        </div>
      ) : (
        <p className="detail-muted">Not provided</p>
      )}
    </>
  );
}
function MenuPresentation({ record, manage }: { record: Row; manage: () => void }) {
  const parsed = structured(record.items);
  if (parsed.malformed || !Array.isArray(parsed.value))
    return (
      <ReadableValue
        field="menu"
        value={typeof record.items === "string" ? record.items : []}
      />
    );
  const items = parsed.value,
    groups = [...new Set(items.map((item: Row) => item.category || "Menu"))];
  return (
    <>
      <div className="detail-section-heading">
        <div>
          <h3>Menu management</h3>
          <p>
            {items.length} items · {groups.length} categories
          </p>
        </div>
        <button className="secondary" onClick={manage}>
          Manage menu
        </button>
      </div>
      {Array.isArray(record.menuCategories) && (
        <div className="detail-chips">
          {record.menuCategories.map((category: Row) => (
            <span key={category.id || category.name}>{category.name}</span>
          ))}
        </div>
      )}
      {!items.length && <p className="detail-empty">No menu items recorded.</p>}
      {groups.map((category) => (
        <section key={String(category)} className="business-section">
          <h3>{String(category)}</h3>
          {items
            .filter((item: Row) => (item.category || "Menu") === category)
            .map((item: Row, index: number) => (
              <article className="detail-menu-item" key={item.id || index}>
                <div className="detail-food-photo">
                  {item.imageId ? (
                    <img
                      src={`/api/backend/catalog-images/${encodeURIComponent(item.imageId)}`}
                      alt={item.name}
                      loading="lazy"
                    />
                  ) : (
                    <Building2 size={22} />
                  )}
                </div>
                <div className="detail-menu-description">
                  <strong>{item.name || "Unnamed menu item"}</strong>
                  {item.description && <p>{item.description}</p>}
                  {Array.isArray(item.variations) && item.variations.length ? (
                    <ul className="portion-prices">
                      {item.variations.map((option: Row, index: number) => (
                        <li key={option.id || index}>
                          <span>{option.label || `Option ${index + 1}`}</span>
                          <strong>{moneyText(option.price)}</strong>
                          {option.available === false && (
                            <span className="detail-muted">Unavailable</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <strong className="detail-price">
                      {item.priceRange ? (
                        <ReadableValue field="priceRange" value={item.priceRange} />
                      ) : (
                        moneyText(item.price)
                      )}
                    </strong>
                  )}
                  <div className="detail-chips">
                    <StatusPill
                      value={item.available === false ? "Unavailable" : "Available"}
                    />
                    {item.priceStatus && <StatusPill value={item.priceStatus} />}
                  </div>
                  {item.importSource?.priceText && (
                    <p className="detail-muted">
                      Original price: {item.importSource.priceText}
                    </p>
                  )}
                  {Array.isArray(item.reviewReasons) && item.reviewReasons.length > 0 && (
                    <ul className="detail-review-notes">
                      {item.reviewReasons.map((reason: string, index: number) => (
                        <li key={index}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
        </section>
      ))}
    </>
  );
}
function SetupPresentation({ record }: { record: Row }) {
  const checks = [
    [
      "Restaurant name confirmed",
      !record.identityReview && !/^unidentified/i.test(record.name || ""),
    ],
    ["Restaurant logo uploaded", Boolean(record.profileImageId)],
    ["Address provided", Boolean(record.address)],
    [
      "GPS location provided",
      Boolean(
        record.location?.latitude !== undefined &&
        record.location?.longitude !== undefined &&
        record.location !== null,
      ),
    ],
    ["Menu items recorded", Array.isArray(record.items) && record.items.length > 0],
    [
      "Approved for publication",
      record.status === "PUBLISHED" || (!record.importSource && record.active !== false),
    ],
  ];
  return (
    <Section title="Setup & verification">
      <ul className="setup-checks">
        {checks.map(([label, complete]) => (
          <li key={String(label)} className={complete ? "complete" : ""}>
            {complete ? <CheckCircle2 size={19} /> : <Circle size={19} />}
            <span>{String(label)}</span>
            <span>{complete ? "Complete" : "Required"}</span>
          </li>
        ))}
      </ul>
      <ReadableFields
        value={{
          setupNotes: record.setupNotes || [],
          sourceNotes: record.sourceNotes || [],
        }}
      />
    </Section>
  );
}
const titles: Record<string, string> = {
  vendors: "Restaurant",
  partners: "Driver / rider",
  applications: "Partner application",
  customers: "Customer",
  rides: "Taxi booking",
  packages: "Package delivery",
  orders: "Order",
  wallets: "Customer wallet",
  payments: "Payment",
  ledger: "Ledger entry",
  cash: "Cash reconciliation",
  fleet: "Company vehicle",
  settlements: "Approval & settlement",
  "vendor-settlements": "Restaurant settlement",
  support: "Support request",
  staff: "Team member",
  audit: "Audit event",
  settings: "Service configuration",
  "pricing-history": "Pricing version",
  notifications: "Announcement",
};
export default function RecordDetailsDrawer({
  record,
  module,
  permissions,
  close,
  children,
  map,
  history,
  hasManagement = true,
}: {
  record: Row;
  module: string;
  permissions: string[];
  close: () => void;
  children: React.ReactNode;
  map?: React.ReactNode;
  history?: React.ReactNode;
  hasManagement?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    body = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState("overview");
  const finance = permissions.includes("finance");
  const vendor = module === "vendors",
    partner = ["partners", "applications"].includes(module),
    kind = titles[module] || "Record";
  const name =
    record.name ||
    record.fullName ||
    record.fields?.fullName ||
    record.customerName ||
    record.subject ||
    `${module === "orders" && record.type ? humanStatus(record.type) + " order" : kind}${record.number ? " " + record.number : ""}`;
  const tabs = vendor
    ? [
        ["overview", "Overview"],
        ["menu", "Menu"],
        ["images", "Images"],
        ["setup", "Operational settings"],
        ["additional", "Record information"],
        ...(hasManagement ? [["management", "Management"]] : []),
      ]
    : partner
      ? [
          ["overview", "Profile"],
          ["partner", "Partner information"],
          ...(finance ? [["finance", "Earnings & finance"]] : []),
          ...(history ? [["bookings", "Bookings"]] : []),
          ["activity", "Activity"],
          ...(hasManagement ? [["management", "Management"]] : []),
        ]
      : [
          ["overview", "Overview"],
          ["related", "Related information"],
          ["activity", "Timeline"],
          ...(history ? [["bookings", "Bookings"]] : []),
          ...(hasManagement ? [["management", "Management"]] : []),
        ];
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }, [tab]);
  const overviewKeys = vendor
    ? /name|description|contact|address|location|hours|eta|active|status|created|updated/i
    : partner
      ? /name|phone|email|dateOfBirth|gender|created|joined|verified|status|approval/i
      : /^(name|subject|number|type|service|status|paymentStatus|paymentMethod|amount|total|subtotal|estimatedFare|estimatedFee|createdAt|updatedAt|description|reason|environment|reference)$/;
  const partnerKeys =
    /categor|services|vehicle|fleet|company|ownership|approval|operational|online|verified|deliveryPreferences|capacity|zone|rating/i;
  const financeKeys =
    /earning|wallet|balance|subscription|withdraw|compensation|commission|salary|payout|outstanding|financial|pricing|fee|payment|amount|total|reserved/i;
  const activityKeys =
    /event|history|timeline|timestamp|activity|maintenance|review|decision|cancel|completed|submitted|approved|created|updated/i;
  const excluded = [
    ...(vendor ? ["items"] : []),
    "fields",
    "documents",
    "photos",
    "imageAttribution",
    "profileImageId",
    "coverImageId",
    "menuCategories",
    ...(vendor ? ["orders"] : []),
    ...(vendor ? ["importSource", "sourceNotes", "setupNotes"] : []),

    "secure",
  ];
  return (
    <dialog
      ref={dialog}
      className="drawer-scrim"
      aria-label="Record details"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <aside className="drawer business-drawer">
        <header className="detail-header">
          <div className="detail-avatar">
            {vendor && record.profileImageId ? (
              <img
                src={`/api/backend/catalog-images/${encodeURIComponent(record.profileImageId)}`}
                alt={`${name} logo`}
              />
            ) : (
              <span>
                {String(name)
                  .split(" ")
                  .slice(0, 2)
                  .map((word) => word[0])
                  .join("")
                  .toUpperCase()}
              </span>
            )}
          </div>
          <div className="detail-heading">
            <span className="eyebrow">{kind}</span>
            <h2>{name}</h2>
            <div className="detail-heading-meta">
              <StatusPill
                value={
                  record.status ??
                  (typeof record.active === "boolean"
                    ? record.active
                      ? "Active"
                      : "Inactive"
                    : "Not provided")
                }
              />
              {vendor && (
                <span className="detail-muted">
                  {record.status === "DRAFT"
                    ? "Pending setup"
                    : record.category || "Restaurant"}
                </span>
              )}
              {partner && record.category && <span>{humanStatus(record.category)}</span>}
              {partner &&
                record.operationalStatus &&
                record.operationalStatus !== record.status && (
                  <span>
                    Operations: <StatusPill value={record.operationalStatus} />
                  </span>
                )}
              {partner && typeof record.verified === "boolean" && (
                <StatusPill value={record.verified ? "Verified" : "Not verified"} />
              )}
            </div>
          </div>
          <button className="icon-button" onClick={close} aria-label="Close details">
            <X />
          </button>
        </header>
        <div
          className="detail-tabs"
          role="tablist"
          aria-label="Record sections"
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const index = tabs.findIndex(([id]) => id === tab),
              next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                      tabs.length;
            setTab(tabs[next][0]);
            document.getElementById(`record-tab-${tabs[next][0]}`)?.focus();
          }}
        >
          {tabs.map(([id, label]) => (
            <button
              key={id}
              id={`record-tab-${id}`}
              role="tab"
              aria-selected={tab === id}
              aria-controls={`record-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="detail-body" ref={body}>
          <div
            id="record-panel-overview"
            role="tabpanel"
            aria-labelledby="record-tab-overview"
            hidden={tab !== "overview"}
          >
            <Section
              title={
                vendor
                  ? "Restaurant overview"
                  : partner
                    ? "Personal information"
                    : kind + " overview"
              }
            >
              {vendor ? (
                <RestaurantOverview record={record} />
              ) : (
                <ReadableFields
                  value={record}
                  finance={finance}
                  include={(key) => overviewKeys.test(key)}
                  exclude={excluded}
                />
              )}
              {partner && record.fields && (
                <ReadableFields
                  value={record.fields}
                  finance={finance}
                  include={(key) => /name|phone|email|birth|address|gender/i.test(key)}
                />
              )}
            </Section>
            {map}
            {vendor && (
              <div className="detail-callout">
                <Building2 size={20} />
                <div>
                  <strong>
                    {Array.isArray(record.items) ? record.items.length : 0} menu items
                  </strong>
                  <p>Review categories, portion prices and availability in Menu.</p>
                </div>
              </div>
            )}
          </div>
          {vendor && (
            <>
              <div
                id="record-panel-menu"
                role="tabpanel"
                aria-labelledby="record-tab-menu"
                hidden={tab !== "menu"}
              >
                <MenuPresentation record={record} manage={() => setTab("management")} />
              </div>
              <div
                id="record-panel-images"
                role="tabpanel"
                aria-labelledby="record-tab-images"
                hidden={tab !== "images"}
              >
                <Section title="Restaurant images">
                  <div className="detail-image-grid">
                    {[
                      ["Profile image", record.profileImageId],
                      ["Cover image", record.coverImageId],
                    ].map(([label, id]) => (
                      <figure key={String(label)}>
                        {id ? (
                          <img
                            src={`/api/backend/catalog-images/${encodeURIComponent(String(id))}`}
                            alt={String(label)}
                          />
                        ) : (
                          <div className="detail-image-empty">
                            <Building2 />
                            <span>Not uploaded</span>
                          </div>
                        )}
                        <figcaption>{label}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <button className="secondary" onClick={() => setTab("management")}>
                    Upload or replace images
                  </button>
                </Section>
                <Section title="Food images">
                  {Array.isArray(record.items) ? (
                    <div className="detail-image-grid">
                      {record.items.map((item: Row, index: number) => (
                        <figure key={item.id || index}>
                          {item.imageId ? (
                            <img
                              loading="lazy"
                              src={`/api/backend/catalog-images/${encodeURIComponent(item.imageId)}`}
                              alt={item.name}
                            />
                          ) : (
                            <div className="detail-image-empty">Photo pending</div>
                          )}
                          <figcaption>{item.name}</figcaption>
                          {item.imagePendingReason && <p>{item.imagePendingReason}</p>}
                          {item.imageAttribution && (
                            <details>
                              <summary>Photo credit</summary>
                              <ReadableFields value={item.imageAttribution} />
                            </details>
                          )}
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <p>No readable food images.</p>
                  )}
                </Section>
              </div>
              <div
                id="record-panel-setup"
                role="tabpanel"
                aria-labelledby="record-tab-setup"
                hidden={tab !== "setup"}
              >
                <Section title="Operational settings">
                  <ReadableFields
                    value={{
                      availability:
                        typeof record.active === "boolean"
                          ? record.active
                            ? "Available"
                            : "Unavailable"
                          : null,
                      operationalStatus: record.status,
                      hours: record.hours,
                      eta: record.eta,
                    }}
                  />
                  {hasManagement && (
                    <button className="secondary" onClick={() => setTab("management")}>
                      Manage operational settings
                    </button>
                  )}
                </Section>
                <SetupPresentation record={record} />
              </div>
              <div
                id="record-panel-additional"
                role="tabpanel"
                aria-labelledby="record-tab-additional"
                hidden={tab !== "additional"}
              >
                <Section title="Record information">
                  <ReadableFields
                    value={{
                      sourceNotes: record.sourceNotes || [],
                      createdAt: record.createdAt,
                      updatedAt: record.updatedAt,
                      publishedAt: record.publishedAt,
                    }}
                  />
                </Section>
              </div>
            </>
          )}
          {partner && (
            <>
              <div
                id="record-panel-partner"
                role="tabpanel"
                aria-labelledby="record-tab-partner"
                hidden={tab !== "partner"}
              >
                <Section title="Partner information">
                  <ReadableFields
                    value={record}
                    finance={false}
                    include={(key) => partnerKeys.test(key)}
                    exclude={excluded}
                  />
                  <ReadableFields
                    value={record}
                    finance={finance}
                    include={(key) =>
                      !overviewKeys.test(key) &&
                      !partnerKeys.test(key) &&
                      !financeKeys.test(key) &&
                      !activityKeys.test(key)
                    }
                    exclude={excluded}
                  />
                  {record.fields && (
                    <ReadableFields
                      value={record.fields}
                      include={(key) => !/name|phone|email|birth|gender/i.test(key)}
                    />
                  )}
                </Section>
              </div>
              {finance && (
                <div
                  id="record-panel-finance"
                  role="tabpanel"
                  aria-labelledby="record-tab-finance"
                  hidden={tab !== "finance"}
                >
                  <Section title="Earnings & finance">
                    <ReadableFields
                      value={record}
                      finance
                      include={(key) => financeKeys.test(key)}
                      exclude={excluded}
                    />
                    {record.fields && (
                      <ReadableFields
                        value={record.fields}
                        finance
                        include={(key) => financeKeys.test(key)}
                      />
                    )}
                  </Section>
                </div>
              )}
            </>
          )}
          {!vendor && (
            <>
              <div
                id="record-panel-activity"
                role="tabpanel"
                aria-labelledby="record-tab-activity"
                hidden={tab !== "activity"}
              >
                <Section title={partner ? "Activity & status changes" : "Timeline"}>
                  <ReadableFields
                    value={record}
                    finance={finance}
                    include={(key) => activityKeys.test(key)}
                    exclude={excluded}
                  />
                </Section>
              </div>
              {!partner && (
                <div
                  id="record-panel-related"
                  role="tabpanel"
                  aria-labelledby="record-tab-related"
                  hidden={tab !== "related"}
                >
                  <Section
                    title={
                      module === "fleet"
                        ? "Vehicle & operating information"
                        : ["rides", "packages", "orders"].includes(module)
                          ? "People, locations & pricing"
                          : "Related information"
                    }
                  >
                    <ReadableFields
                      value={record}
                      finance={finance}
                      include={(key) =>
                        !overviewKeys.test(key) && !activityKeys.test(key)
                      }
                      exclude={excluded}
                    />
                    {record.fields && (
                      <ReadableFields value={record.fields} finance={finance} />
                    )}
                  </Section>
                </div>
              )}
            </>
          )}
          {history && (
            <div
              id="record-panel-bookings"
              role="tabpanel"
              aria-labelledby="record-tab-bookings"
              hidden={tab !== "bookings"}
            >
              {history}
            </div>
          )}
          <div
            id="record-panel-management"
            role="tabpanel"
            aria-labelledby="record-tab-management"
            hidden={tab !== "management"}
          >
            <p className="detail-muted">
              Available controls reflect your authorized role. Review changes before
              saving.
            </p>
            {children}
          </div>
        </div>
        <footer className="detail-footer">
          <div>
            <SmallReference value={record.id || record.userId} />
            <small>Times shown in West Africa Time</small>
          </div>
          <div>
            <button className="secondary" onClick={close}>
              Close
            </button>
            {hasManagement && tab !== "management" && (
              <button className="primary" onClick={() => setTab("management")}>
                Manage record
              </button>
            )}
          </div>
        </footer>
      </aside>
    </dialog>
  );
}
