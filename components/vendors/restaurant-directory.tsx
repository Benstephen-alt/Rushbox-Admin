"use client";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ClipboardList,
  Eye,
  FilePen,
  Plus,
  Receipt,
  RotateCcw,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import {
  areaOf,
  cityOf,
  dateOnly,
  publicationLabels,
  useDirectory,
  type RestaurantRow,
} from "./vendor-data";
import {
  ActionsMenu,
  EmptyState,
  ErrorBanner,
  FilterSelect,
  OperationalPill,
  PageHeader,
  Pagination,
  ProgressBar,
  PublicationPill,
  RestaurantLogo,
  SearchBox,
  SkeletonRows,
  useVendor,
} from "./vendor-ui";
import { useRestaurantActions } from "./vendor-actions";

export type DirectoryVariant = "all" | "published" | "suspended";
type SortKey = "name" | "menuItems" | "setup" | "created" | "orders";
const pageSize = 20;

export function matches(row: RestaurantRow, query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  return [row.name, row.category, row.address, row.contactPhone, row.contactEmail]
    .join(" ")
    .toLowerCase()
    .includes(text);
}

export default function RestaurantDirectory({ variant }: { variant: DirectoryVariant }) {
  const { go, can } = useVendor();
  const directory = useDirectory();
  const actions = useRestaurantActions();
  const [query, setQuery] = useState("");
  const [publication, setPublication] = useState("");
  const [operational, setOperational] = useState("");
  const [city, setCity] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; direction: 1 | -1 }>({
    key: variant === "suspended" ? "created" : "name",
    direction: variant === "suspended" ? -1 : 1,
  });
  const [page, setPage] = useState(1);
  const all = directory.data?.restaurants || [];
  const scoped = useMemo(
    () =>
      all.filter((row) =>
        variant === "published"
          ? row.publication === "PUBLISHED" && !row.suspended
          : variant === "suspended"
            ? row.suspended
            : true,
      ),
    [all, variant],
  );
  const cities = useMemo(
    () =>
      [...new Set(scoped.map((row) => cityOf(row.address)).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [scoped],
  );
  const rows = useMemo(() => {
    const value = (row: RestaurantRow) =>
      sort.key === "name"
        ? row.name.toLowerCase()
        : sort.key === "menuItems"
          ? row.menuItems
          : sort.key === "setup"
            ? row.readiness.percent
            : sort.key === "orders"
              ? row.orders
              : variant === "suspended"
                ? row.suspension?.at || ""
                : row.createdAt || "";
    return scoped
      .filter(
        (row) =>
          matches(row, query) &&
          (!publication || row.publication === publication) &&
          (!operational || row.operational === operational) &&
          (!city || cityOf(row.address) === city),
      )
      .sort((a, b) => {
        const left = value(a),
          right = value(b);
        return (left < right ? -1 : left > right ? 1 : 0) * sort.direction;
      });
  }, [scoped, query, publication, operational, city, sort, variant]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  const reset = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const header = (key: SortKey, label: string) => (
    <button
      type="button"
      className="vx-sort"
      onClick={() =>
        setSort((currentSort) => ({
          key,
          direction: currentSort.key === key ? (currentSort.direction === 1 ? -1 : 1) : 1,
        }))
      }
      aria-label={`Sort by ${label}`}
    >
      {label}
      {sort.key === key ? (
        sort.direction === 1 ? (
          <ArrowUp size={13} />
        ) : (
          <ArrowDown size={13} />
        )
      ) : (
        <ArrowUpDown size={13} />
      )}
    </button>
  );
  const titles = {
    all: ["All Restaurants", "Every restaurant on RushBox, whatever its status."],
    published: ["Published Restaurants", "Restaurants customers can currently find in the app."],
    suspended: ["Suspended Restaurants", "Restaurants blocked from customers and new orders."],
  }[variant];
  const open = (row: RestaurantRow, tab = "overview") =>
    go(`/vendors/restaurants/${row.id}/${tab}`);
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[{ label: "Vendors", path: "/vendors" }, { label: titles[0] }]}
        title={titles[0]}
        subtitle={titles[1]}
        actions={
          variant === "all" &&
          can("restaurants.create") && (
            <button type="button" className="vx-button primary" onClick={() => go("/vendors/onboard")}>
              <Plus size={17} /> Add Restaurant
            </button>
          )
        }
      />
      <section className="vx-panel flush">
        <div className="vx-toolbar">
          <SearchBox
            value={query}
            onChange={reset(setQuery)}
            placeholder="Search by name, cuisine, address or phone"
          />
          {variant === "all" && (
            <FilterSelect
              label="Publication status"
              value={publication}
              onChange={reset(setPublication)}
              options={[
                ["", "All statuses"],
                ...Object.entries(publicationLabels).filter(([key]) =>
                  all.some((row) => row.publication === key),
                ),
              ]}
            />
          )}
          {variant !== "suspended" && (
            <FilterSelect
              label="Operational status"
              value={operational}
              onChange={reset(setOperational)}
              options={[
                ["", "Open or closed"],
                ["OPEN", "Open now"],
                ["CLOSED", "Closed now"],
                ["TEMPORARILY_CLOSED", "Temporarily closed"],
                ...(variant === "all" ? ([["SUSPENDED", "Suspended"]] as [string, string][]) : []),
              ]}
            />
          )}
          {cities.length > 1 && (
            <FilterSelect
              label="Location"
              value={city}
              onChange={reset(setCity)}
              options={[["", "All locations"], ...cities.map((value): [string, string] => [value, value])]}
            />
          )}
        </div>
        {directory.error && <ErrorBanner error={directory.error} retry={() => directory.refetch()} />}
        {directory.isPending ? (
          <SkeletonRows rows={8} />
        ) : !rows.length ? (
          <EmptyState
            icon={<Store size={28} />}
            title={
              scoped.length
                ? "No restaurants match these filters"
                : variant === "suspended"
                  ? "No suspended restaurants"
                  : variant === "published"
                    ? "No published restaurants yet"
                    : "No restaurants yet"
            }
            text={
              scoped.length
                ? "Try a different search or clear the filters."
                : variant === "all"
                  ? "Onboard your first restaurant to get started."
                  : undefined
            }
            action={
              variant === "all" &&
              !scoped.length &&
              can("restaurants.create") && (
                <button type="button" className="vx-button primary" onClick={() => go("/vendors/onboard")}>
                  <Plus size={16} /> Onboard restaurant
                </button>
              )
            }
          />
        ) : (
          <div className="vx-table-wrap">
            <table className="vx-table">
              <thead>
                <tr>
                  <th>{header("name", "Restaurant")}</th>
                  <th>Location</th>
                  {variant === "suspended" ? (
                    <>
                      <th>Suspension reason</th>
                      <th>{header("created", "Suspended")}</th>
                      <th>By</th>
                      <th>Status</th>
                    </>
                  ) : (
                    <>
                      <th>Contact</th>
                      <th className="numeric">{header("menuItems", "Menu items")}</th>
                      <th>Publication</th>
                      <th>Operation</th>
                      <th>{header("setup", "Setup")}</th>
                      <th>{header("created", "Registered")}</th>
                    </>
                  )}
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="vx-name-cell">
                        <RestaurantLogo id={row.profileImageId} name={row.name} />
                        <span>
                          <a
                            href={`#/vendors/restaurants/${row.id}/overview`}
                            onClick={(event) => {
                              event.preventDefault();
                              open(row);
                            }}
                          >
                            {row.name}
                          </a>
                          <small>{row.category || "Cuisine not set"}</small>
                        </span>
                      </div>
                    </td>
                    <td className="vx-muted-cell">{areaOf(row.address) || "Not set"}</td>
                    {variant === "suspended" ? (
                      <>
                        <td className="vx-wrap-cell">{row.suspension?.reason || "Suspended before reasons were recorded"}</td>
                        <td>{dateOnly(row.suspension?.at)}</td>
                        <td>{row.suspension?.administrator || "Not recorded"}</td>
                        <td>
                          <PublicationPill status={row.publication} />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="vx-muted-cell">{row.contactPhone || row.contactEmail || "—"}</td>
                        <td className="numeric">{row.menuItems}</td>
                        <td>
                          <PublicationPill status={row.publication} />
                        </td>
                        <td>
                          <OperationalPill status={row.operational} />
                        </td>
                        <td>
                          <ProgressBar value={row.readiness.percent} />
                        </td>
                        <td className="vx-muted-cell">{dateOnly(row.createdAt)}</td>
                      </>
                    )}
                    <td className="vx-actions-cell">
                      {variant === "suspended" && actions.can.suspend && (
                        <button
                          type="button"
                          className="vx-button secondary small"
                          onClick={() => actions.reactivate(row)}
                        >
                          <RotateCcw size={14} /> Reactivate
                        </button>
                      )}
                      <ActionsMenu
                        label={`Actions for ${row.name}`}
                        actions={[
                          { label: "View restaurant", icon: <Eye size={16} />, onSelect: () => open(row) },
                          { label: "Edit profile", icon: <FilePen size={16} />, onSelect: () => open(row, "profile") },
                          { label: "Manage menu", icon: <UtensilsCrossed size={16} />, onSelect: () => open(row, "menu") },
                          {
                            label: "Setup & Review",
                            icon: <ClipboardList size={16} />,
                            onSelect: () => go(`/vendors/setup/${row.id}`),
                          },
                          { label: "View orders", icon: <Receipt size={16} />, onSelect: () => open(row, "orders") },
                          ...actions.menuFor(row),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <Pagination page={current} pages={pages} total={rows.length} onPage={setPage} />
        )}
      </section>
      {actions.dialog}
    </div>
  );
}
