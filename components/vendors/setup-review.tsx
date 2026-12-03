"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Eye,
  FilePen,
  Lock,
  Send,
  Store,
} from "lucide-react";
import {
  dateTime,
  publicationLabels,
  useDirectory,
  useRestaurant,
  type ChecklistItem,
  type RestaurantDetail,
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
  ProgressRing,
  PublicationPill,
  RestaurantLogo,
  SearchBox,
  SkeletonRows,
  useVendor,
} from "./vendor-ui";
import { useRestaurantActions } from "./vendor-actions";
import CustomerPreview from "./customer-preview";
import { matches } from "./restaurant-directory";

const setupStatuses = ["DRAFT", "PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED", "UNPUBLISHED"];

export function SetupDirectory() {
  const { go } = useVendor();
  const directory = useDirectory();
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const rows = useMemo(
    () =>
      (directory.data?.restaurants || [])
        .filter(
          (row) =>
            !row.suspended &&
            (setupStatuses.includes(row.publication) ||
              (row.publication === "PUBLISHED" && row.readiness.blocking.length > 0)),
        )
        .filter((row) => matches(row, query))
        .filter((row) =>
          stage === "ready"
            ? row.readiness.ready && row.publication !== "PUBLISHED"
            : stage === "incomplete"
              ? !row.readiness.ready
              : stage
                ? row.publication === stage
                : true,
        )
        .sort((a, b) => b.readiness.percent - a.readiness.percent || a.name.localeCompare(b.name)),
    [directory.data, query, stage],
  );
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[{ label: "Vendors", path: "/vendors" }, { label: "Setup & Review" }]}
        title="Setup & Review"
        subtitle="Restaurants that still need configuration, verification or publication."
      />
      <section className="vx-panel flush">
        <div className="vx-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search restaurants" />
          <FilterSelect
            label="Stage"
            value={stage}
            onChange={setStage}
            options={[
              ["", "All stages"],
              ["ready", "Ready to publish"],
              ["incomplete", "Missing requirements"],
              ...setupStatuses.map((status): [string, string] => [status, publicationLabels[status]]),
            ]}
          />
        </div>
        {directory.error && <ErrorBanner error={directory.error} retry={() => directory.refetch()} />}
        {directory.isPending ? (
          <SkeletonRows rows={6} />
        ) : !rows.length ? (
          <EmptyState
            icon={<CheckCircle2 size={28} />}
            title={query || stage ? "No restaurants match" : "Every restaurant is set up"}
            text={query || stage ? "Try another search or stage." : "New and unpublished restaurants appear here."}
          />
        ) : (
          <ul className="vx-setup-list">
            {rows.map((row) => (
              <SetupRow key={row.id} row={row} open={() => go(`/vendors/setup/${row.id}`)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SetupRow({ row, open }: { row: RestaurantRow; open: () => void }) {
  const outstanding = row.readiness.outstanding;
  return (
    <li>
      <RestaurantLogo id={row.profileImageId} name={row.name} size={46} />
      <div className="vx-setup-main">
        <strong>{row.name}</strong>
        <small>
          {row.readiness.complete} of {row.readiness.total} requirements completed
        </small>
        <ProgressBar value={row.readiness.percent} />
      </div>
      <div className="vx-setup-outstanding">
        {outstanding.length ? (
          <>
            <small>Outstanding</small>
            <span>
              {outstanding.slice(0, 3).join(" · ")}
              {outstanding.length > 3 && ` · +${outstanding.length - 3} more`}
            </span>
          </>
        ) : (
          <span className="vx-ok">
            <CheckCircle2 size={15} /> All requirements complete
          </span>
        )}
      </div>
      <PublicationPill status={row.publication} />
      <button type="button" className="vx-button secondary small" onClick={open}>
        Continue setup <ArrowRight size={14} />
      </button>
    </li>
  );
}

const sectionTab: Record<string, string> = {
  profile: "profile",
  hours: "hours",
  menu: "menu",
  settlement: "profile",
  finance: "finance",
};
const groups: [string, string[]][] = [
  ["Restaurant profile", ["profile", "contact", "logo", "cover", "location", "identity"]],
  ["Opening hours", ["hours"]],
  ["Menu", ["categories", "items", "prices", "images"]],
  ["Business & settlement", ["verification", "settlement"]],
];

export function ReadinessChecklist({
  detail,
  onFix,
}: {
  detail: RestaurantDetail;
  onFix: (item: ChecklistItem) => void;
}) {
  return (
    <div className="vx-checklist-groups">
      {groups.map(([title, keys]) => {
        const items = detail.readiness.checks.filter((item) => keys.includes(item.key));
        const done = items.filter((item) => ["COMPLETE", "NOT_APPLICABLE"].includes(item.status)).length;
        return (
          <section key={title}>
            <header>
              <h3>{title}</h3>
              <small>
                {done}/{items.length}
              </small>
            </header>
            <ul className="vx-checklist">
              {items.map((item) => (
                <ChecklistRow
                  key={item.key}
                  item={item}
                  action={
                    <button type="button" className="vx-button secondary small" onClick={() => onFix(item)}>
                      {item.status === "REVIEW" ? "Review" : "Complete"}
                      <ArrowRight size={13} />
                    </button>
                  }
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function PublicationPanel({ detail }: { detail: RestaurantDetail }) {
  const actions = useRestaurantActions();
  const [preview, setPreview] = useState(false);
  const summary = detail.summary;
  const target = { ...summary, name: detail.restaurant.name };
  const status = summary.publication;
  const blocking = detail.readiness.blocking;
  const review = detail.restaurant.review;
  return (
    <Panel title="Publication" className="vx-publication">
      <div className="vx-publication-status">
        <PublicationPill status={status} />
        {summary.suspended && <span className="vx-pill danger">Suspended</span>}
      </div>
      {review?.reason && ["CHANGES_REQUESTED", "REJECTED", "APPROVED"].includes(status) && (
        <div className={`vx-callout ${status === "APPROVED" ? "info" : "warning"}`}>
          <strong>{status === "APPROVED" ? "Reviewer notes" : status === "REJECTED" ? "Rejection reason" : "Corrections requested"}</strong>
          <p>{review.reason}</p>
          <small>
            {review.administrator} · {dateTime(review.at)}
          </small>
        </div>
      )}
      {summary.suspended ? (
        <p className="vx-hint">Reactivate this restaurant before publishing it again.</p>
      ) : blocking.length ? (
        <div className="vx-callout warning">
          <strong>
            <Lock size={14} /> Publishing is locked
          </strong>
          <p>Complete these required items first:</p>
          <ul>
            {blocking.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : status === "PUBLISHED" ? (
        <p className="vx-hint">This restaurant is live in the customer app.</p>
      ) : (
        <div className="vx-callout success">
          <strong>
            <CheckCircle2 size={14} /> Ready to publish
          </strong>
          <p>All required items are complete. Recommended items can be finished later.</p>
        </div>
      )}
      <div className="vx-publication-actions">
        <button type="button" className="vx-button secondary" onClick={() => setPreview(true)}>
          <Eye size={16} /> Preview restaurant
        </button>
        {actions.can.draft && ["CHANGES_REQUESTED", "REJECTED", "APPROVED", "UNPUBLISHED"].includes(status) && (
          <button type="button" className="vx-button secondary" onClick={() => actions.saveDraft(target)}>
            <FilePen size={16} /> Save as draft
          </button>
        )}
        {actions.can.submit && ["DRAFT", "CHANGES_REQUESTED", "REJECTED", "UNPUBLISHED"].includes(status) && !summary.suspended && (
          <button type="button" className="vx-button secondary" onClick={() => actions.submit(target)}>
            <Send size={16} /> Submit for approval
          </button>
        )}
        {status === "PUBLISHED"
          ? actions.can.publish && (
              <button type="button" className="vx-button danger-outline" onClick={() => actions.unpublish(target)}>
                Unpublish
              </button>
            )
          : actions.can.publish &&
            status !== "REJECTED" && (
              <button
                type="button"
                className="vx-button primary"
                disabled={Boolean(blocking.length) || summary.suspended}
                onClick={() => actions.publish(target)}
                title={blocking.length ? `Complete: ${blocking.join(", ")}` : undefined}
              >
                <Store size={16} /> Publish restaurant
              </button>
            )}
      </div>
      {!actions.can.publish && status !== "PUBLISHED" && (
        <p className="vx-hint">Publishing needs the “Approve restaurants” permission.</p>
      )}
      {preview && <CustomerPreview detail={detail} close={() => setPreview(false)} />}
      {actions.dialog}
    </Panel>
  );
}

export function SetupDashboard({ detail, embedded = false }: { detail: RestaurantDetail; embedded?: boolean }) {
  const { go } = useVendor();
  const { readiness, restaurant } = detail;
  const required = readiness.checks.filter((item) => item.mandatory);
  const requiredDone = required.filter((item) => item.status === "COMPLETE").length;
  const fix = (item: ChecklistItem) =>
    go(`/vendors/restaurants/${restaurant.id}/${sectionTab[item.section] || "profile"}`);
  return (
    <div className="vx-setup-dashboard">
      <div className="vx-setup-main-col">
        <Panel>
          <div className="vx-readiness-head">
            <ProgressRing value={readiness.percent} />
            <div>
              <h2>{readiness.ready ? "Ready for customers" : "Setup in progress"}</h2>
              <p>
                {readiness.complete} of {readiness.total} items complete · {requiredDone} of {required.length} required
              </p>
              {!embedded && (
                <button type="button" className="vx-button ghost small" onClick={() => go(`/vendors/restaurants/${restaurant.id}/overview`)}>
                  Open restaurant management <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>
        </Panel>
        <Panel title="Readiness checklist">
          <ReadinessChecklist detail={detail} onFix={fix} />
        </Panel>
      </div>
      <PublicationPanel detail={detail} />
    </div>
  );
}

export function SetupDetailPage({ id }: { id: string }) {
  const query = useRestaurant(id);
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
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[
          { label: "Vendors", path: "/vendors" },
          { label: "Setup & Review", path: "/vendors/setup" },
          { label: detail.restaurant.name },
        ]}
        title={
          <span className="vx-title-with-logo">
            <RestaurantLogo id={detail.restaurant.profileImageId} name={detail.restaurant.name} size={44} />
            {detail.restaurant.name}
          </span>
        }
        subtitle="Complete the checklist, preview the menu and publish when ready."
      />
      <SetupDashboard detail={detail} />
    </div>
  );
}

export const SetupIcon = ClipboardList;
