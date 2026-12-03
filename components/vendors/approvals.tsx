"use client";
import { useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, CheckCircle2, ClipboardCheck, FilePen, ShieldAlert, XCircle } from "lucide-react";
import {
  areaOf,
  dateTime,
  imageUrl,
  money,
  plural,
  useDirectory,
  useRestaurant,
  type RestaurantRow,
} from "./vendor-data";
import {
  ChecklistRow,
  EmptyState,
  ErrorBanner,
  FilterSelect,
  PageHeader,
  Panel,
  ProgressBar,
  PublicationPill,
  RestaurantLogo,
  SearchBox,
  SkeletonRows,
  StatusPill,
  useVendor,
} from "./vendor-ui";
import { useRestaurantActions } from "./vendor-actions";
import { matches } from "./restaurant-directory";
import CustomerPreview, { customerItems } from "./customer-preview";

const verification = (row: RestaurantRow) =>
  row.partner?.phoneVerified ? (
    <StatusPill tone="success">Partner verified</StatusPill>
  ) : row.partner ? (
    <StatusPill tone="warning">Partner unverified</StatusPill>
  ) : (
    <StatusPill tone="neutral">No partner linked</StatusPill>
  );

export function ApprovalsList() {
  const { go } = useVendor();
  const directory = useDirectory();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("PENDING_REVIEW");
  const rows = useMemo(
    () =>
      (directory.data?.restaurants || [])
        .filter((row) =>
          status ? row.publication === status : ["PENDING_REVIEW", "CHANGES_REQUESTED", "REJECTED"].includes(row.publication),
        )
        .filter((row) => matches(row, query))
        .sort((a, b) => String(a.review?.at || "").localeCompare(String(b.review?.at || ""))),
    [directory.data, query, status],
  );
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[{ label: "Vendors", path: "/vendors" }, { label: "Pending Approvals" }]}
        title="Pending Approvals"
        subtitle="Restaurants an administrator onboarded and sent for a second check before going live. Approving does not publish a restaurant."
      />
      <section className="vx-panel flush">
        <div className="vx-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search restaurants" />
          <FilterSelect
            label="Review status"
            value={status}
            onChange={setStatus}
            options={[
              ["PENDING_REVIEW", "Awaiting review"],
              ["CHANGES_REQUESTED", "Corrections requested"],
              ["REJECTED", "Rejected"],
              ["", "All reviews"],
            ]}
          />
        </div>
        {directory.error && <ErrorBanner error={directory.error} retry={() => directory.refetch()} />}
        {directory.isPending ? (
          <SkeletonRows rows={5} />
        ) : !rows.length ? (
          <EmptyState
            icon={<ClipboardCheck size={28} />}
            title={status === "PENDING_REVIEW" && !query ? "Nothing waiting for review" : "No reviews match"}
            text="Restaurants appear here when they are submitted for approval from Setup & Review."
          />
        ) : (
          <div className="vx-table-wrap">
            <table className="vx-table">
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Submitted by</th>
                  <th>Submitted</th>
                  <th>Verification</th>
                  <th>Setup</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Review</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="vx-name-cell">
                        <RestaurantLogo id={row.profileImageId} name={row.name} />
                        <span>
                          <strong>{row.name}</strong>
                          <small>{areaOf(row.address) || row.category}</small>
                        </span>
                      </div>
                    </td>
                    <td className="vx-muted-cell">
                      {row.review?.administrator || "Not recorded"}
                    </td>
                    <td className="vx-muted-cell">{dateTime(row.review?.at)}</td>
                    <td>{verification(row)}</td>
                    <td>
                      <ProgressBar value={row.readiness.percent} />
                    </td>
                    <td>
                      <PublicationPill status={row.publication} />
                    </td>
                    <td className="vx-actions-cell">
                      <button type="button" className="vx-button secondary small" onClick={() => go(`/vendors/approvals/${row.id}`)}>
                        Review <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function RestaurantReview({ id }: { id: string }) {
  const { go } = useVendor();
  const query = useRestaurant(id);
  const actions = useRestaurantActions();
  const [preview, setPreview] = useState(false);
  if (query.error)
    return (
      <div className="vx-page">
        <ErrorBanner error={query.error} retry={() => query.refetch()} />
      </div>
    );
  if (!query.data)
    return (
      <div className="vx-page">
        <SkeletonRows rows={8} />
      </div>
    );
  const detail = query.data;
  const { restaurant, summary, owner } = detail;
  const target = { ...summary, name: restaurant.name };
  const pending = summary.publication === "PENDING_REVIEW";
  const items = customerItems(detail);
  const submitted = (restaurant.lifecycleHistory || []).find((entry: Record<string, any>) => entry.action === "submit");
  const facts: [string, React.ReactNode][] = [
    ["Restaurant name", restaurant.name],
    ["Cuisine", restaurant.category || "Not provided"],
    ["Description", restaurant.description || "Not provided"],
    ["Contact person", restaurant.contactName || "Not provided"],
    ["Phone", restaurant.contactPhone || "Not provided"],
    ["Email", restaurant.contactEmail || "Not provided"],
    ["Address", restaurant.address || "Not provided"],
    [
      "Map location",
      restaurant.location
        ? `${restaurant.location.latitude.toFixed(5)}, ${restaurant.location.longitude.toFixed(5)}`
        : "Not pinned",
    ],
    [
      "Partner account",
      owner ? (
        <>
          {owner.name} · {owner.phone}{" "}
          {owner.phoneVerified ? <StatusPill tone="success">Phone verified</StatusPill> : <StatusPill tone="warning">Unverified</StatusPill>}
        </>
      ) : (
        "Not linked"
      ),
    ],
    ["Commission", restaurant.commissionRate === undefined ? "Platform default" : `${Math.round(restaurant.commissionRate * 1000) / 10}%`],
  ];
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[
          { label: "Vendors", path: "/vendors" },
          { label: "Pending Approvals", path: "/vendors/approvals" },
          { label: restaurant.name },
        ]}
        title={
          <span className="vx-title-with-logo">
            <RestaurantLogo id={restaurant.profileImageId} name={restaurant.name} size={44} />
            {restaurant.name}
          </span>
        }
        subtitle={
          submitted
            ? `Submitted by ${submitted.administrator || "an administrator"} on ${dateTime(submitted.at)}`
            : "Restaurant review"
        }
        actions={<PublicationPill status={summary.publication} />}
      />
      <div className="vx-setup-dashboard">
        <div className="vx-setup-main-col">
          <Panel title="Submitted information">
            <dl className="vx-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {submitted?.reason && (
              <div className="vx-callout info">
                <strong>Note from the submitter</strong>
                <p>{submitted.reason}</p>
              </div>
            )}
          </Panel>
          <Panel title="Uploaded images">
            <div className="vx-documents">
              {[
                ["Logo", restaurant.profileImageId],
                ["Cover image", restaurant.coverImageId],
              ].map(([label, image]) => (
                <figure key={label}>
                  {image ? (
                    <a href={imageUrl(image)} target="_blank" rel="noreferrer">
                      <img src={imageUrl(image)} alt={`${restaurant.name} ${String(label).toLowerCase()}`} />
                    </a>
                  ) : (
                    <span>Not uploaded</span>
                  )}
                  <figcaption>{label}</figcaption>
                </figure>
              ))}
            </div>
            <p className="vx-hint">Restaurants onboarded by administrators do not upload separate business documents.</p>
          </Panel>
          <Panel
            title="Menu summary"
            actions={
              <button type="button" className="vx-button ghost small" onClick={() => setPreview(true)}>
                Preview as customer
              </button>
            }
          >
            <p>
              {plural(summary.menuItems, "item")} in {plural(summary.categories, "category", "categories")} · {summary.orderableItems} ready to order
            </p>
            <ul className="vx-mini-menu">
              {items.slice(0, 8).map((item: Record<string, any>) => (
                <li key={item.id}>
                  <span>{item.name}</span>
                  <small>{item.category}</small>
                  <b>{item.variations?.length ? "Portions" : money(item.price)}</b>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Readiness">
            <ul className="vx-checklist">
              {detail.readiness.checks.map((item) => (
                <ChecklistRow key={item.key} item={item} />
              ))}
            </ul>
          </Panel>
        </div>
        <Panel title="Review decision" className="vx-publication">
          {pending ? (
            actions.can.approve ? (
              <>
                <p className="vx-hint">
                  Approval moves the restaurant to Setup &amp; Review. It stays hidden from customers until it is published.
                </p>
                <div className="vx-publication-actions vertical">
                  <button type="button" className="vx-button primary" onClick={() => actions.approve(target)}>
                    <BadgeCheck size={16} /> Approve
                  </button>
                  <button type="button" className="vx-button secondary" onClick={() => actions.requestChanges(target)}>
                    <FilePen size={16} /> Request corrections
                  </button>
                  <button type="button" className="vx-button danger-outline" onClick={() => actions.reject(target)}>
                    <XCircle size={16} /> Reject
                  </button>
                </div>
              </>
            ) : (
              <p className="vx-hint">
                <ShieldAlert size={15} /> You need the “Approve restaurants” permission to decide this review.
              </p>
            )
          ) : (
            <>
              <p>
                This review is <strong>{summary.publication.replaceAll("_", " ").toLowerCase()}</strong>.
              </p>
              {restaurant.review?.reason && (
                <div className="vx-callout warning">
                  <strong>Reviewer notes</strong>
                  <p>{restaurant.review.reason}</p>
                  <small>
                    {restaurant.review.administrator} · {dateTime(restaurant.review.at)}
                  </small>
                </div>
              )}
              <button type="button" className="vx-button secondary" onClick={() => go(`/vendors/setup/${restaurant.id}`)}>
                <CheckCircle2 size={16} /> Open Setup &amp; Review
              </button>
            </>
          )}
        </Panel>
      </div>
      {preview && <CustomerPreview detail={detail} close={() => setPreview(false)} />}
      {actions.dialog}
    </div>
  );
}
