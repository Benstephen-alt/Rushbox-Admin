"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Banknote,
  ClipboardList,
  Clock3,
  Eye,
  History,
  MapPin,
  Pencil,
  Receipt,
  Save,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import {
  dateOnly,
  dateTime,
  imageUrl,
  money,
  orderStatusLabel,
  profileBody,
  useRestaurant,
  useVendorRefresh,
  vendorPost,
  weekdayNames,
  type RestaurantDetail,
  type Row,
} from "./vendor-data";
import {
  ActionsMenu,
  EmptyState,
  ErrorBanner,
  Field,
  FilterSelect,
  ImageUploader,
  OperationalPill,
  Panel,
  Pagination,
  ProgressBar,
  PublicationPill,
  RestaurantLogo,
  SearchBox,
  SkeletonRows,
  StatusPill,
  Tabs,
  useVendor,
} from "./vendor-ui";
import { useRestaurantActions } from "./vendor-actions";
import {
  CuisineInput,
  HoursEditor,
  LocationPicker,
  defaultHours,
  emailPattern,
  phonePattern,
  type Hours,
  type Point,
} from "./restaurant-forms";
import RestaurantMenu from "./restaurant-menu";
import { SetupDashboard } from "./setup-review";
import CustomerPreview from "./customer-preview";

export const restaurantTabs = [
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile details" },
  { id: "menu", label: "Menu" },
  { id: "hours", label: "Operating hours" },
  { id: "orders", label: "Orders" },
  { id: "finance", label: "Finance & settlements" },
  { id: "setup", label: "Setup & Review" },
  { id: "activity", label: "Activity history" },
];

export default function RestaurantPage({ id, tab }: { id: string; tab: string }) {
  const { go } = useVendor();
  const query = useRestaurant(id);
  const [preview, setPreview] = useState(false);
  const actions = useRestaurantActions();
  const current = restaurantTabs.some((item) => item.id === tab) ? tab : "overview";
  if (query.error)
    return (
      <div className="vx-page">
        <ErrorBanner error={query.error} retry={() => query.refetch()} />
        <button type="button" className="vx-button secondary" onClick={() => go("/vendors/restaurants")}>
          Back to all restaurants
        </button>
      </div>
    );
  if (!query.data)
    return (
      <div className="vx-page">
        <div className="vx-hero skeleton" />
        <SkeletonRows rows={6} />
      </div>
    );
  const detail = query.data;
  const { restaurant, summary } = detail;
  const target = { ...summary, name: restaurant.name };
  const open = (next: string) => go(`/vendors/restaurants/${id}/${next}`);
  return (
    <div className="vx-page">
      <nav className="vx-crumbs" aria-label="Breadcrumb">
        <a href="#/vendors" onClick={(event) => (event.preventDefault(), go("/vendors"))}>
          Vendors
        </a>
        <span aria-hidden="true">›</span>
        <a href="#/vendors/restaurants" onClick={(event) => (event.preventDefault(), go("/vendors/restaurants"))}>
          All Restaurants
        </a>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{restaurant.name}</span>
      </nav>
      <header className="vx-hero">
        <div
          className="vx-hero-cover"
          style={restaurant.coverImageId ? { backgroundImage: `url(${imageUrl(restaurant.coverImageId)})` } : undefined}
        />
        <div className="vx-hero-body">
          <RestaurantLogo id={restaurant.profileImageId} name={restaurant.name} size={84} />
          <div className="vx-hero-text">
            <h1>{restaurant.name}</h1>
            <p>
              <MapPin size={14} /> {restaurant.address || "Address not set"}
              {restaurant.category && <span> · {restaurant.category}</span>}
            </p>
            <div className="vx-hero-pills">
              <PublicationPill status={summary.publication} />
              <OperationalPill status={summary.operational} />
              {summary.temporaryClosure?.until && (
                <span className="vx-pill neutral">Reopens {dateTime(summary.temporaryClosure.until)}</span>
              )}
            </div>
          </div>
          <div className="vx-hero-actions">
            <button type="button" className="vx-button secondary" onClick={() => setPreview(true)}>
              <Eye size={16} /> Preview
            </button>
            <button type="button" className="vx-button primary" onClick={() => open("profile")}>
              <Pencil size={16} /> Edit profile
            </button>
            <ActionsMenu
              label="Restaurant actions"
              actions={[
                { label: "Setup & Review", icon: <ClipboardList size={16} />, onSelect: () => open("setup") },
                { label: "Manage menu", icon: <UtensilsCrossed size={16} />, onSelect: () => open("menu") },
                { label: "View orders", icon: <Receipt size={16} />, onSelect: () => open("orders") },
                ...actions.menuFor(target),
              ]}
            />
          </div>
        </div>
      </header>
      {summary.suspended && (
        <div className="vx-callout danger">
          <strong>Suspended</strong>
          <p>
            {restaurant.suspension?.reason || "Suspended before reasons were recorded."}
            {restaurant.suspension?.at && ` · ${restaurant.suspension.administrator} · ${dateTime(restaurant.suspension.at)}`}
          </p>
        </div>
      )}
      {summary.temporaryClosure && !summary.suspended && (
        <div className="vx-callout warning">
          <strong>Temporarily closed</strong>
          <p>{summary.temporaryClosure.reason}</p>
        </div>
      )}
      <Tabs
        label="Restaurant sections"
        tabs={restaurantTabs.map((item) => ({
          ...item,
          badge:
            item.id === "setup" && !detail.readiness.ready ? (
              <i className="vx-tab-dot" aria-label="needs attention" />
            ) : item.id === "orders" && summary.activeOrders ? (
              <small className="vx-tab-count">{summary.activeOrders}</small>
            ) : undefined,
        }))}
        current={current}
        onSelect={open}
      />
      <div className="vx-tab-panel" role="tabpanel">
        {current === "overview" && <OverviewTab detail={detail} open={open} />}
        {current === "profile" && <ProfileTab detail={detail} />}
        {current === "menu" && <RestaurantMenu detail={detail} />}
        {current === "hours" && <HoursTab detail={detail} />}
        {current === "orders" && <OrdersTab detail={detail} />}
        {current === "finance" && <FinanceTab detail={detail} />}
        {current === "setup" && <SetupDashboard detail={detail} embedded />}
        {current === "activity" && <ActivityTab detail={detail} />}
      </div>
      {preview && <CustomerPreview detail={detail} close={() => setPreview(false)} />}
      {actions.dialog}
    </div>
  );
}

function hoursText(hours?: Row) {
  if (!hours || typeof hours.enabled !== "boolean") return "Not configured";
  if (!hours.enabled) return "Always accepting orders";
  const days: number[] = hours.days || [];
  const label =
    days.length === 7
      ? "Every day"
      : days.map((day) => weekdayNames[day].slice(0, 3)).join(", ");
  return `${label} · ${hours.open}–${hours.close}`;
}

function OverviewTab({ detail, open }: { detail: RestaurantDetail; open: (tab: string) => void }) {
  const { restaurant, summary, owner, orders } = detail;
  const items = (restaurant.items || []).filter((item: Row) => !item.archived);
  const completed = orders.filter((order) => order.status === "completed");
  const recent = mergedActivity(detail).slice(0, 6);
  return (
    <div className="vx-grid two">
      <Panel title="Restaurant information" actions={<button type="button" className="vx-button ghost small" onClick={() => open("profile")}>Edit</button>}>
        <dl className="vx-facts">
          <div><dt>Cuisine</dt><dd>{restaurant.category || "Not set"}</dd></div>
          <div><dt>Contact person</dt><dd>{restaurant.contactName || "Not set"}</dd></div>
          <div><dt>Phone</dt><dd>{restaurant.contactPhone || "Not set"}</dd></div>
          <div><dt>Email</dt><dd>{restaurant.contactEmail || "Not set"}</dd></div>
          <div><dt>Opening hours</dt><dd>{hoursText(restaurant.hours)}</dd></div>
          <div><dt>Preparation time</dt><dd>{restaurant.eta ? `${restaurant.eta} minutes` : "Not set"}</dd></div>
          <div><dt>Partner account</dt><dd>{owner ? `${owner.name} · ${owner.phone}` : "Not linked"}</dd></div>
          <div><dt>Registered</dt><dd>{dateOnly(restaurant.createdAt)}</dd></div>
        </dl>
      </Panel>
      <Panel title="Setup progress" actions={<button type="button" className="vx-button ghost small" onClick={() => open("setup")}>Open checklist</button>}>
        <ProgressBar value={detail.readiness.percent} label="Setup completion" />
        <p className="vx-hint">
          {detail.readiness.complete} of {detail.readiness.total} items complete.
          {detail.readiness.blocking.length ? ` Required: ${detail.readiness.blocking.join(", ")}.` : " All required items are done."}
        </p>
        <div className="vx-mini-stats">
          <div><small>Menu items</small><strong>{items.length}</strong></div>
          <div><small>Categories</small><strong>{detail.categories.length}</strong></div>
          <div><small>Orderable</small><strong>{summary.orderableItems}</strong></div>
          <div><small>Sold out</small><strong>{items.filter((item: Row) => item.available === false).length}</strong></div>
          <div><small>Hidden</small><strong>{items.filter((item: Row) => item.hidden).length}</strong></div>
          <div><small>No photo</small><strong>{items.filter((item: Row) => !(item.imageId || item.thumbnailId)).length}</strong></div>
        </div>
      </Panel>
      <Panel title="Orders" actions={<button type="button" className="vx-button ghost small" onClick={() => open("orders")}>View all</button>}>
        <div className="vx-mini-stats">
          <div><small>Total orders</small><strong>{orders.length}</strong></div>
          <div><small>In progress</small><strong>{summary.activeOrders}</strong></div>
          <div><small>Completed</small><strong>{completed.length}</strong></div>
          <div><small>Completed sales</small><strong>{money(summary.sales)}</strong></div>
        </div>
      </Panel>
      <Panel title="Recent activity" actions={<button type="button" className="vx-button ghost small" onClick={() => open("activity")}>Full history</button>}>
        <ActivityList rows={recent} />
      </Panel>
    </div>
  );
}

function ProfileTab({ detail }: { detail: RestaurantDetail }) {
  const { csrf, notify, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const restaurant = detail.restaurant;
  const initial = useMemo(
    () => ({
      name: restaurant.name || "",
      description: restaurant.description || "",
      category: restaurant.category || "",
      contactName: restaurant.contactName || "",
      contactPhone: restaurant.contactPhone || "",
      contactEmail: restaurant.contactEmail || "",
      address: restaurant.address || "",
      location: (restaurant.location || null) as Point | null,
      ownerUserId: restaurant.ownerUserId || "",
      identityConfirmed: false,
    }),
    [restaurant],
  );
  const [form, setForm] = useState(initial);
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const [cover, setCover] = useState<string | null | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  useEffect(() => setForm(initial), [initial]);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial) || logo !== undefined || cover !== undefined;
  const set = (key: string, value: unknown) => setForm((current) => ({ ...current, [key]: value }));
  const editable = canAction("vendors/save");
  const save = async () => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "Enter the restaurant name.";
    if (!form.category.trim()) next.category = "Add at least one cuisine category.";
    if (form.contactPhone && !phonePattern.test(form.contactPhone)) next.contactPhone = "Enter a valid phone number.";
    if (form.contactEmail && !emailPattern.test(form.contactEmail)) next.contactEmail = "Enter a valid email address.";
    if (detail.summary.publication === "PUBLISHED" && form.address.trim().length < 3)
      next.address = "Published restaurants need an address.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFailure("");
    try {
      await vendorPost(
        "vendors/save",
        profileBody(restaurant, {
          name: form.name.trim(),
          category: form.category.trim(),
          description: form.description.trim(),
          contactName: form.contactName.trim(),
          contactPhone: form.contactPhone.trim(),
          contactEmail: form.contactEmail.trim(),
          address: form.address.trim(),
          ...(form.location ? { location: form.location } : {}),
          ...(form.ownerUserId !== initial.ownerUserId ? { ownerUserId: form.ownerUserId.trim() } : {}),
          ...(logo ? { profileImage: logo } : {}),
          ...(cover !== undefined ? { coverImage: cover } : {}),
          ...(form.identityConfirmed ? { identityConfirmed: true } : {}),
        }),
        csrf,
      );
      await refresh(restaurant.id);
      setLogo(undefined);
      setCover(undefined);
      notify("Restaurant profile saved.");
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="vx-profile-form"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <fieldset disabled={!editable || busy} className="vx-plain-fieldset">
        <div className="vx-grid two">
          <Panel title="Business details">
            <div className="vx-form-grid">
              <Field label="Restaurant name" error={errors.name}>
                <input value={form.name} maxLength={100} onChange={(event) => set("name", event.target.value)} />
              </Field>
              <Field label="Cuisine categories" error={errors.category} hint="Press Enter after each cuisine.">
                <CuisineInput value={form.category} onChange={(value) => set("category", value)} />
              </Field>
              <Field label="Business description" optional>
                <textarea rows={4} maxLength={2000} value={form.description} onChange={(event) => set("description", event.target.value)} />
              </Field>
              {restaurant.identityReview && (
                <label className="vx-check-inline vx-callout warning">
                  <input type="checkbox" checked={form.identityConfirmed} onChange={(event) => set("identityConfirmed", event.target.checked)} />
                  I confirmed this restaurant's real name and identity.
                </label>
              )}
            </div>
          </Panel>
          <Panel title="Branding">
            <div className="vx-form-grid">
              <ImageUploader label="Restaurant logo" shape="round" current={restaurant.profileImageId} value={logo} onChange={setLogo} removable={false} hint="Required to publish. Square images work best." />
              <ImageUploader label="Cover image" shape="wide" current={restaurant.coverImageId} value={cover} onChange={setCover} hint="Wide photo shown at the top of the restaurant page." />
            </div>
          </Panel>
          <Panel title="Contact">
            <div className="vx-form-grid">
              <Field label="Contact person" optional>
                <input value={form.contactName} maxLength={100} onChange={(event) => set("contactName", event.target.value)} />
              </Field>
              <div className="vx-form-grid two">
                <Field label="Phone number" optional error={errors.contactPhone}>
                  <input type="tel" value={form.contactPhone} maxLength={40} onChange={(event) => set("contactPhone", event.target.value)} />
                </Field>
                <Field label="Email address" optional error={errors.contactEmail}>
                  <input type="email" value={form.contactEmail} maxLength={254} onChange={(event) => set("contactEmail", event.target.value)} />
                </Field>
              </div>
              <Field label="Restaurant partner account" optional hint="The partner who receives and prepares orders. Their phone must be verified.">
                <input value={form.ownerUserId} maxLength={80} placeholder="Partner account reference" onChange={(event) => set("ownerUserId", event.target.value)} />
              </Field>
              {detail.owner && (
                <p className="vx-hint">
                  Linked to {detail.owner.name} · {detail.owner.phone}{" "}
                  {detail.owner.phoneVerified ? <StatusPill tone="success">Verified</StatusPill> : <StatusPill tone="warning">Unverified</StatusPill>}
                </p>
              )}
            </div>
          </Panel>
          <Panel title="Location">
            <div className="vx-form-grid">
              <Field label="Restaurant address" error={errors.address}>
                <input value={form.address} maxLength={300} placeholder="Street, area, city" onChange={(event) => set("address", event.target.value)} />
              </Field>
              <LocationPicker value={form.location} address={form.address} onChange={(point) => set("location", point)} />
            </div>
          </Panel>
        </div>
      </fieldset>
      {editable && (
        <div className={`vx-save-bar ${dirty ? "visible" : ""}`} aria-hidden={!dirty}>
          {failure ? <p className="vx-form-error" role="alert">{failure}</p> : <span>You have unsaved changes.</span>}
          <button type="button" className="vx-button secondary" disabled={busy} onClick={() => { setForm(initial); setLogo(undefined); setCover(undefined); setErrors({}); setFailure(""); }}>
            Discard
          </button>
          <button type="submit" className="vx-button primary" disabled={busy || !dirty}>
            <Save size={16} /> {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </form>
  );
}

function HoursTab({ detail }: { detail: RestaurantDetail }) {
  const { csrf, notify, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const actions = useRestaurantActions();
  const restaurant = detail.restaurant;
  const start: Hours =
    typeof restaurant.hours?.enabled === "boolean"
      ? { ...defaultHours, ...restaurant.hours }
      : { ...defaultHours, enabled: false };
  const [hours, setHours] = useState<Hours>(start);
  const [eta, setEta] = useState<number | "">(restaurant.eta ?? 30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setHours(start);
    setEta(restaurant.eta ?? 30);
  }, [restaurant]);
  const target = { ...detail.summary, name: restaurant.name };
  const save = async () => {
    if (eta === "" || eta < 1 || eta > 240) return setError("Preparation time must be between 1 and 240 minutes.");
    setBusy(true);
    setError("");
    try {
      await vendorPost("vendors/save", profileBody(restaurant, { hours, eta }), csrf);
      await refresh(restaurant.id);
      notify("Opening hours saved.");
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="vx-grid two">
      <Panel title="Weekly schedule">
        <fieldset className="vx-plain-fieldset" disabled={!canAction("vendors/save") || busy}>
          <HoursEditor hours={hours} eta={eta} onChange={setHours} onEta={setEta} />
        </fieldset>
        {error && <p className="vx-form-error" role="alert">{error}</p>}
        {canAction("vendors/save") && (
          <div className="vx-form-actions">
            <button type="button" className="vx-button primary" onClick={save} disabled={busy}>
              <Save size={16} /> {busy ? "Saving…" : "Save schedule"}
            </button>
          </div>
        )}
      </Panel>
      <Panel title="Temporary closure">
        {detail.summary.temporaryClosure ? (
          <>
            <div className="vx-callout warning">
              <strong>
                <Clock3 size={14} /> Closed for orders
              </strong>
              <p>{detail.summary.temporaryClosure.reason}</p>
              <small>
                {detail.summary.temporaryClosure.until
                  ? `Reopens automatically ${dateTime(detail.summary.temporaryClosure.until)}`
                  : "Stays closed until someone reopens it."}
              </small>
            </div>
            {actions.can.close && (
              <button type="button" className="vx-button primary" onClick={() => actions.reopen(target)}>
                Reopen now
              </button>
            )}
          </>
        ) : (
          <>
            <p className="vx-hint">
              Close a published restaurant for a few hours or days — for repairs, holidays or stock problems — without
              unpublishing it. Customers see it as closed.
            </p>
            {actions.can.close && detail.summary.publication === "PUBLISHED" && !detail.summary.suspended ? (
              <button type="button" className="vx-button secondary" onClick={() => actions.close(target)}>
                <Clock3 size={16} /> Close temporarily
              </button>
            ) : (
              <p className="vx-hint">Available once the restaurant is published.</p>
            )}
          </>
        )}
      </Panel>
      {actions.dialog}
    </div>
  );
}

function OrdersTab({ detail }: { detail: RestaurantDetail }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState("");
  const statuses = [...new Set(detail.orders.map((order) => order.status).filter(Boolean))];
  const rows = detail.orders.filter(
    (order) =>
      (!status || order.status === status) &&
      (!query ||
        `${order.number || ""} ${order.customer} ${(order.items || []).map((item: Row) => item.name).join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 15));
  const current = Math.min(page, pages);
  return (
    <section className="vx-panel flush">
      <div className="vx-toolbar">
        <SearchBox value={query} onChange={(value) => (setQuery(value), setPage(1))} placeholder="Search order number, customer or dish" />
        <FilterSelect
          label="Order status"
          value={status}
          onChange={(value) => (setStatus(value), setPage(1))}
          options={[["", "All statuses"], ...statuses.map((value): [string, string] => [value, orderStatusLabel(value)])]}
        />
      </div>
      {!rows.length ? (
        <EmptyState icon={<Receipt size={28} />} title={detail.orders.length ? "No orders match" : "No orders yet"} text={detail.orders.length ? "Try another search or status." : "Orders placed with this restaurant will appear here."} />
      ) : (
        <div className="vx-table-wrap">
          <table className="vx-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="numeric">Food</th>
                <th className="numeric">Total</th>
                <th>Status</th>
                <th>Placed</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice((current - 1) * 15, current * 15).map((order) => (
                <Fragment key={order.id}>
                  <tr className="vx-clickable" onClick={() => setExpanded(expanded === order.id ? "" : order.id)}>
                    <td>
                      <button type="button" className="vx-link" aria-expanded={expanded === order.id}>
                        #{order.number || order.id.slice(0, 8)}
                      </button>
                    </td>
                    <td>{order.customer}</td>
                    <td className="vx-muted-cell">{(order.items || []).reduce((sum: number, item: Row) => sum + (item.quantity || 0), 0)} items</td>
                    <td className="numeric">{money(order.subtotal)}</td>
                    <td className="numeric">{money(order.total)}</td>
                    <td>
                      <StatusPill tone={order.status === "completed" ? "success" : order.status === "cancelled" ? "danger" : "info"}>{orderStatusLabel(order.status)}</StatusPill>
                    </td>
                    <td className="vx-muted-cell">{dateTime(order.createdAt)}</td>
                  </tr>
                  {expanded === order.id && (
                    <tr className="vx-detail-row">
                      <td colSpan={7}>
                        <ul>
                          {(order.items || []).map((item: Row, index: number) => (
                            <li key={index}>
                              {item.quantity} × {item.name}
                            </li>
                          ))}
                        </ul>
                        <small>
                          Kitchen status: {orderStatusLabel(order.vendorStatus || "not started")} · Payment: {orderStatusLabel(order.paymentMethod || "not recorded")}
                        </small>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 15 && <Pagination page={current} pages={pages} total={rows.length} onPage={setPage} noun="orders" />}
    </section>
  );
}

function FinanceTab({ detail }: { detail: RestaurantDetail }) {
  const { csrf, notify, canAction, openModule, can } = useVendor();
  const refresh = useVendorRefresh();
  const restaurant = detail.restaurant;
  const [commission, setCommission] = useState(
    restaurant.commissionRate === undefined || restaurant.commissionRate === null ? "" : String(Math.round(restaurant.commissionRate * 1000) / 10),
  );
  const [pricing, setPricing] = useState<Record<string, string>>(
    Object.fromEntries(["base", "perKm", "service"].map((key) => [key, restaurant.deliveryPricing?.[key] === undefined ? "" : String(restaurant.deliveryPricing[key])])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const finance = detail.finance;
  const save = async () => {
    const rate = commission === "" ? undefined : Number(commission) / 100;
    if (rate !== undefined && (!Number.isFinite(rate) || rate < 0 || rate > 0.5)) return setError("Commission must be between 0% and 50%.");
    const deliveryPricing = Object.fromEntries(
      Object.entries(pricing)
        .filter(([, value]) => value !== "")
        .map(([key, value]) => [key, Number(value)]),
    );
    if (Object.values(deliveryPricing).some((value) => !Number.isSafeInteger(value) || value < 0 || value > 100000))
      return setError("Delivery amounts must be whole naira between ₦0 and ₦100,000.");
    setBusy(true);
    setError("");
    try {
      await vendorPost("vendors/save", profileBody(restaurant, { ...(rate !== undefined ? { commissionRate: rate } : {}), deliveryPricing }), csrf);
      await refresh(restaurant.id);
      notify("Settlement settings saved.");
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="vx-grid two">
      <Panel title="Earnings & payouts">
        {finance ? (
          <div className="vx-mini-stats">
            <div><small>Earned to date</small><strong>{money(finance.accruedEarnings)}</strong></div>
            <div><small>Paid out</small><strong>{money(finance.verifiedPayouts)}</strong></div>
            <div><small>Outstanding balance</small><strong>{money(finance.outstanding)}</strong></div>
            <div><small>Payouts awaiting approval</small><strong>{money(finance.pendingApproval)}</strong></div>
          </div>
        ) : (
          <p className="vx-hint">You need finance settlement access to see this restaurant's earnings.</p>
        )}
        {finance?.unreconciledLegacyOrders > 0 && (
          <p className="vx-hint">{finance.unreconciledLegacyOrders} older completed orders predate commission tracking.</p>
        )}
        {can("finance.settlements.view", "finance") && (
          <button type="button" className="vx-button ghost small" onClick={() => openModule("finance-v2")}>
            Open Finance &amp; Revenue <ArrowRight size={13} />
          </button>
        )}
      </Panel>
      <Panel title="Settlement bank account">
        {finance ? (
          finance.bankAccounts.length ? (
            <ul className="vx-bank-list">
              {finance.bankAccounts.map((account: Row) => (
                <li key={account.id}>
                  <Banknote size={18} />
                  <span>
                    <strong>{account.bankName} ···· {account.lastFour}</strong>
                    <small>{account.accountName} · Version {account.version}</small>
                  </span>
                  <StatusPill tone={account.status === "VERIFIED" ? "success" : account.status === "SUPERSEDED" ? "neutral" : "warning"}>
                    {account.status === "IDENTITY_REVIEW" ? "Awaiting verification" : orderStatusLabel(account.status)}
                  </StatusPill>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vx-hint">No payout bank account yet.</p>
          )
        ) : (
          <p className="vx-hint">Bank details are visible to finance administrators only.</p>
        )}
        <p className="vx-hint">Bank accounts are proposed and verified in Finance &amp; Revenue, where a second administrator approves them.</p>
      </Panel>
      <Panel title="Commission & delivery pricing" className="span-two">
        <fieldset className="vx-plain-fieldset" disabled={!canAction("vendors/save") || busy}>
          <div className="vx-form-grid four">
            <Field label="Commission (%)" hint="0–50%. Leave empty for the platform default.">
              <input inputMode="decimal" value={commission} onChange={(event) => setCommission(event.target.value.replace(/[^0-9.]/g, ""))} />
            </Field>
            {[
              ["base", "Delivery base fee (₦)"],
              ["perKm", "Delivery per km (₦)"],
              ["service", "Service fee (₦)"],
            ].map(([key, label]) => (
              <Field key={key} label={label} hint="Empty uses the platform rate.">
                <input inputMode="numeric" value={pricing[key]} onChange={(event) => setPricing({ ...pricing, [key]: event.target.value.replace(/[^0-9]/g, "") })} />
              </Field>
            ))}
          </div>
        </fieldset>
        {error && <p className="vx-form-error" role="alert">{error}</p>}
        {canAction("vendors/save") && (
          <div className="vx-form-actions">
            <button type="button" className="vx-button primary" onClick={save} disabled={busy}>
              <Save size={16} /> {busy ? "Saving…" : "Save settings"}
            </button>
          </div>
        )}
      </Panel>
    </div>
  );
}

const actionLabels: Record<string, string> = {
  submit: "Submitted for approval",
  approve: "Review approved",
  "request-changes": "Corrections requested",
  reject: "Review rejected",
  publish: "Published",
  unpublish: "Unpublished",
  draft: "Moved back to draft",
  suspend: "Suspended",
  reactivate: "Reactivated",
  close: "Temporarily closed",
  reopen: "Reopened",
  "vendors/save": "Profile updated",
  "vendors/product": "Menu item saved",
  "vendors/product-archive": "Menu item removed",
  "vendors/image": "Food photo uploaded",
  "vendors/categories": "Menu categories updated",
  "vendors/product-flags": "Menu availability changed",
};

function mergedActivity(detail: RestaurantDetail) {
  const lifecycle = (detail.restaurant.lifecycleHistory || []).map((entry: Row) => ({
    id: `l-${entry.at}-${entry.action}`,
    label: actionLabels[entry.action] || entry.action,
    reason: entry.reason,
    administrator: entry.administrator,
    at: entry.at,
    kind: "status",
  }));
  const audit = detail.activity
    .filter((event) => event.action !== "vendors/lifecycle")
    .map((event) => ({
      id: event.id,
      label: actionLabels[event.action] || "Administrative change",
      reason: event.reason,
      administrator: event.administrator,
      at: event.createdAt,
      kind: "change",
    }));
  return [...lifecycle, ...audit].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

function ActivityList({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="vx-quiet">No recorded activity yet.</p>;
  return (
    <ol className="vx-timeline">
      {rows.map((row) => (
        <li key={row.id} className={row.kind}>
          <span aria-hidden="true">{row.kind === "status" ? <Store size={14} /> : <History size={14} />}</span>
          <div>
            <strong>{row.label}</strong>
            {row.reason && <p>{row.reason}</p>}
            <small>
              {row.administrator || "Administrator"} · {dateTime(row.at)}
            </small>
          </div>
        </li>
      ))}
    </ol>
  );
}

function ActivityTab({ detail }: { detail: RestaurantDetail }) {
  const [filter, setFilter] = useState("");
  const rows = mergedActivity(detail).filter((row) => !filter || row.kind === filter);
  return (
    <Panel
      title="Activity history"
      actions={
        <FilterSelect
          label="Activity type"
          value={filter}
          onChange={setFilter}
          options={[
            ["", "All activity"],
            ["status", "Publication & status"],
            ["change", "Profile & menu changes"],
          ]}
        />
      }
    >
      <ActivityList rows={rows} />
      <p className="vx-hint">
        Changes made before the activity log existed are not shown.
      </p>
    </Panel>
  );
}
