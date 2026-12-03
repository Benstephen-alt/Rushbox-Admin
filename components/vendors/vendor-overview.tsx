"use client";
import { useMemo } from "react";
import {
  AlertTriangle,
  Ban,
  BadgeCheck,
  ClipboardCheck,
  ClipboardList,
  Hourglass,
  Plus,
  Receipt,
  Store,
  UtensilsCrossed,
  Wallet,
  DoorOpen,
} from "lucide-react";
import { areaOf, dateOnly, money, useDirectory, type RestaurantRow } from "./vendor-data";
import {
  EmptyState,
  ErrorBanner,
  OperationalPill,
  PageHeader,
  Panel,
  ProgressBar,
  PublicationPill,
  RestaurantLogo,
  SkeletonRows,
  StatTile,
  useVendor,
} from "./vendor-ui";

const needsSetup = (row: RestaurantRow) =>
  !row.suspended && ["DRAFT", "APPROVED", "CHANGES_REQUESTED", "UNPUBLISHED"].includes(row.publication);

function attentionReason(row: RestaurantRow) {
  if (row.publication === "PENDING_REVIEW") return "Awaiting approval";
  if (row.publication === "CHANGES_REQUESTED") return "Corrections requested";
  if (row.publication === "PUBLISHED" && !row.suspended && row.orderableItems === 0)
    return "Published with nothing to order";
  if (row.publication === "PUBLISHED" && row.readiness.blocking.length)
    return `Missing: ${row.readiness.blocking.join(", ")}`;
  if (row.operational === "TEMPORARILY_CLOSED") return "Temporarily closed";
  if (row.publication === "APPROVED" && row.readiness.ready) return "Ready to publish";
  return "";
}

export default function VendorOverview() {
  const { go, can } = useVendor();
  const directory = useDirectory();
  const rows = directory.data?.restaurants || [];
  const stats = useMemo(() => {
    const count = (test: (row: RestaurantRow) => boolean) => rows.filter(test).length;
    return {
      total: rows.length,
      published: count((row) => row.publication === "PUBLISHED" && !row.suspended),
      pending: count((row) => row.publication === "PENDING_REVIEW"),
      setup: count(needsSetup),
      suspended: count((row) => row.suspended),
      open: count((row) => row.operational === "OPEN" && row.publication === "PUBLISHED"),
      items: rows.reduce((sum, row) => sum + row.menuItems, 0),
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      sales: rows.reduce((sum, row) => sum + row.sales, 0),
    };
  }, [rows]);
  const recent = [...rows]
    .filter((row) => row.createdAt)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 5);
  const attention = rows
    .map((row) => ({ row, reason: attentionReason(row) }))
    .filter((entry) => entry.reason)
    .slice(0, 6);
  const published = [...rows]
    .filter((row) => row.publication === "PUBLISHED" && row.publishedAt)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .slice(0, 5);
  const performance = [...rows]
    .filter((row) => row.orders > 0)
    .sort((a, b) => b.sales - a.sales || b.orders - a.orders)
    .slice(0, 8);
  const open = (row: RestaurantRow) => go(`/vendors/restaurants/${row.id}/overview`);
  const list = (items: RestaurantRow[], meta: (row: RestaurantRow) => React.ReactNode, empty: string) =>
    items.length ? (
      <ul className="vx-list">
        {items.map((row) => (
          <li key={row.id}>
            <button type="button" onClick={() => open(row)}>
              <RestaurantLogo id={row.profileImageId} name={row.name} size={36} />
              <span>
                <strong>{row.name}</strong>
                <small>{areaOf(row.address) || row.category || "Location not set"}</small>
              </span>
              {meta(row)}
            </button>
          </li>
        ))}
      </ul>
    ) : (
      <p className="vx-quiet">{empty}</p>
    );
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[{ label: "Vendors" }]}
        title="Vendor Overview"
        subtitle="Restaurant onboarding, publication and performance at a glance."
        actions={
          <>
            {stats.pending > 0 && (
              <button type="button" className="vx-button secondary" onClick={() => go("/vendors/approvals")}>
                <ClipboardCheck size={17} /> Review {stats.pending} pending
              </button>
            )}
            {can("restaurants.create") && (
              <button type="button" className="vx-button primary" onClick={() => go("/vendors/onboard")}>
                <Plus size={17} /> Onboard restaurant
              </button>
            )}
          </>
        }
      />
      {directory.error && <ErrorBanner error={directory.error} retry={() => directory.refetch()} />}
      {directory.isPending ? (
        <SkeletonRows rows={6} />
      ) : (
        <>
          <div className="vx-stats">
            <StatTile icon={<Store size={19} />} label="Total restaurants" value={stats.total} onClick={() => go("/vendors/restaurants")} />
            <StatTile icon={<BadgeCheck size={19} />} label="Published" value={stats.published} onClick={() => go("/vendors/published")} />
            <StatTile icon={<Hourglass size={19} />} label="Awaiting review" value={stats.pending} onClick={() => go("/vendors/approvals")} />
            <StatTile icon={<ClipboardList size={19} />} label="Awaiting setup" value={stats.setup} onClick={() => go("/vendors/setup")} />
            <StatTile icon={<Ban size={19} />} label="Suspended" value={stats.suspended} onClick={() => go("/vendors/suspended")} />
            <StatTile icon={<DoorOpen size={19} />} label="Open right now" value={stats.open} hint="Published and within hours" />
            <StatTile icon={<UtensilsCrossed size={19} />} label="Menu items" value={stats.items.toLocaleString()} />
            <StatTile icon={<Receipt size={19} />} label="Restaurant orders" value={stats.orders.toLocaleString()} />
            <StatTile icon={<Wallet size={19} />} label="Restaurant sales" value={money(stats.sales)} hint="Completed food orders" />
          </div>
          {!rows.length ? (
            <Panel>
              <EmptyState
                icon={<Store size={28} />}
                title="No restaurants yet"
                text="Onboard a restaurant to start building your food marketplace."
                action={
                  can("restaurants.create") && (
                    <button type="button" className="vx-button primary" onClick={() => go("/vendors/onboard")}>
                      <Plus size={16} /> Onboard restaurant
                    </button>
                  )
                }
              />
            </Panel>
          ) : (
            <div className="vx-grid two">
              <Panel
                title="Needs attention"
                actions={<AlertTriangle size={17} className="vx-accent" aria-hidden="true" />}
              >
                {attention.length ? (
                  <ul className="vx-list">
                    {attention.map(({ row, reason }) => (
                      <li key={row.id}>
                        <button
                          type="button"
                          onClick={() =>
                            go(
                              row.publication === "PENDING_REVIEW"
                                ? `/vendors/approvals/${row.id}`
                                : `/vendors/setup/${row.id}`,
                            )
                          }
                        >
                          <RestaurantLogo id={row.profileImageId} name={row.name} size={36} />
                          <span>
                            <strong>{row.name}</strong>
                            <small>{reason}</small>
                          </span>
                          <PublicationPill status={row.publication} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="vx-quiet">Nothing needs your attention right now.</p>
                )}
              </Panel>
              <Panel title="Recent registrations">
                {list(
                  recent,
                  (row) => (
                    <span className="vx-list-meta">
                      <ProgressBar value={row.readiness.percent} />
                      <small>{dateOnly(row.createdAt)}</small>
                    </span>
                  ),
                  "New restaurants will appear here.",
                )}
              </Panel>
              <Panel title="Recently published">
                {list(
                  published,
                  (row) => (
                    <span className="vx-list-meta">
                      <OperationalPill status={row.operational} />
                      <small>{dateOnly(row.publishedAt)}</small>
                    </span>
                  ),
                  "Published restaurants will appear here.",
                )}
              </Panel>
              <Panel title="Quick actions">
                <div className="vx-quick">
                  {can("restaurants.create") && (
                    <button type="button" onClick={() => go("/vendors/onboard")}>
                      <Plus size={18} />
                      <span>
                        <strong>Onboard a restaurant</strong>
                        <small>Step-by-step registration</small>
                      </span>
                    </button>
                  )}
                  <button type="button" onClick={() => go("/vendors/approvals")}>
                    <ClipboardCheck size={18} />
                    <span>
                      <strong>Review restaurants</strong>
                      <small>{stats.pending} waiting</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => go("/vendors/setup")}>
                    <ClipboardList size={18} />
                    <span>
                      <strong>Continue setup</strong>
                      <small>{stats.setup} restaurants in progress</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => go("/vendors/restaurants")}>
                    <Store size={18} />
                    <span>
                      <strong>Browse restaurants</strong>
                      <small>Search the full directory</small>
                    </span>
                  </button>
                </div>
              </Panel>
              <Panel title="Restaurant performance" className="span-two">
                {performance.length ? (
                  <div className="vx-table-wrap">
                    <table className="vx-table compact">
                      <thead>
                        <tr>
                          <th>Restaurant</th>
                          <th className="numeric">Orders</th>
                          <th className="numeric">In progress</th>
                          <th className="numeric">Completed sales</th>
                          <th className="numeric">Orderable items</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {performance.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <div className="vx-name-cell">
                                <RestaurantLogo id={row.profileImageId} name={row.name} size={32} />
                                <a
                                  href={`#/vendors/restaurants/${row.id}/overview`}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    open(row);
                                  }}
                                >
                                  {row.name}
                                </a>
                              </div>
                            </td>
                            <td className="numeric">{row.orders}</td>
                            <td className="numeric">{row.activeOrders}</td>
                            <td className="numeric">{money(row.sales)}</td>
                            <td className="numeric">
                              {row.orderableItems} / {row.menuItems}
                            </td>
                            <td>
                              <OperationalPill status={row.operational} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="vx-quiet">Order performance appears once restaurants receive orders.</p>
                )}
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  );
}
