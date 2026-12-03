"use client";
import {
  Ban,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FilePen,
  RotateCcw,
  Send,
  ShieldCheck,
  Store,
  XCircle,
} from "lucide-react";
import { vendorPost, useVendorRefresh, type Row } from "./vendor-data";
import { useConfirm, useVendor, type MenuAction } from "./vendor-ui";

type Target = {
  id: string;
  name: string;
  publication: string;
  suspended: boolean;
  temporaryClosure?: Row | null;
  activeOrders?: number;
  readiness?: { ready: boolean; blocking: string[] };
};

// One place for every publication, review, closure and suspension action so
// tables, headers and review pages share the same dialogs and permissions.
export function useRestaurantActions() {
  const { csrf, notify, go, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const { confirm, dialog } = useConfirm();
  const run = async (target: Target, action: string, values: Row, success: string) => {
    await vendorPost(
      "vendors/lifecycle",
      { id: target.id, action, reason: values.reason || undefined, until: values.until || undefined },
      csrf,
    );
    await refresh(target.id);
    notify(success);
  };
  const allowed = (action: string) => canAction("vendors/lifecycle", { action });
  const can = {
    submit: allowed("submit"),
    approve: allowed("approve"),
    publish: allowed("publish"),
    suspend: allowed("suspend"),
    close: allowed("close"),
    draft: allowed("draft"),
  };

  const publish = (target: Target) =>
    confirm({
      title: `Publish ${target.name}?`,
      icon: <Store size={22} />,
      message:
        target.readiness && !target.readiness.ready ? (
          <>
            <p>This restaurant is not ready yet. Complete these first:</p>
            <ul>
              {target.readiness.blocking.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            Customers will be able to find this restaurant and order its available menu items
            straight away.
          </p>
        ),
      confirmLabel: "Publish restaurant",
      run: (values) => run(target, "publish", values, `${target.name} is now live.`),
    });
  const unpublish = (target: Target) =>
    confirm({
      title: `Unpublish ${target.name}?`,
      icon: <EyeOff size={22} />,
      tone: "danger",
      message: (
        <p>
          The restaurant disappears from the customer app and cannot take new orders. Orders
          already placed{target.activeOrders ? ` (${target.activeOrders} in progress)` : ""} and
          payouts are not affected.
        </p>
      ),
      reason: "required",
      confirmLabel: "Unpublish",
      run: (values) => run(target, "unpublish", values, `${target.name} was unpublished.`),
    });
  const suspend = (target: Target) =>
    confirm({
      title: `Suspend ${target.name}?`,
      icon: <Ban size={22} />,
      tone: "danger",
      message: (
        <p>
          Suspension hides the restaurant from customers and stops new orders. Its partner
          loses access to the restaurant dashboard until it is reactivated.
          {target.activeOrders
            ? ` ${target.activeOrders} order${target.activeOrders === 1 ? " is" : "s are"} still in progress — they stay on record and must be completed or resolved.`
            : ""}{" "}
          Earnings already owed are kept.
        </p>
      ),
      reason: "required",
      reasonLabel: "Reason for suspension",
      confirmLabel: "Suspend restaurant",
      run: (values) => run(target, "suspend", values, `${target.name} was suspended.`),
    });
  const reactivate = (target: Target) =>
    confirm({
      title: `Reactivate ${target.name}?`,
      icon: <RotateCcw size={22} />,
      message: (
        <p>
          The suspension is lifted. The restaurant returns to its previous publication state
          {target.publication === "PUBLISHED" ? " and customers can order again" : ""}.
        </p>
      ),
      reason: "optional",
      reasonLabel: "Note",
      confirmLabel: "Reactivate",
      run: (values) => run(target, "reactivate", values, `${target.name} was reactivated.`),
    });
  const close = (target: Target) =>
    confirm({
      title: `Temporarily close ${target.name}?`,
      icon: <Clock3 size={22} />,
      message: (
        <p>
          The restaurant stays published but shows as closed and cannot take orders until it
          reopens.
        </p>
      ),
      reason: "required",
      reasonLabel: "Reason shown to the team",
      extra: (values, set) => (
        <label className="vx-field">
          <span>
            Reopen automatically <em>(optional)</em>
          </span>
          <input
            type="datetime-local"
            value={values.until || ""}
            onChange={(event) => set("until", event.target.value)}
          />
          <small>Leave empty to reopen it manually.</small>
        </label>
      ),
      confirmLabel: "Close temporarily",
      run: (values) =>
        run(
          target,
          "close",
          { ...values, until: values.until ? new Date(values.until).toISOString() : "" },
          `${target.name} is temporarily closed.`,
        ),
    });
  const reopen = (target: Target) =>
    confirm({
      title: `Reopen ${target.name}?`,
      icon: <Store size={22} />,
      message: <p>Customers can order again during its scheduled opening hours.</p>,
      confirmLabel: "Reopen now",
      run: (values) => run(target, "reopen", values, `${target.name} is open again.`),
    });
  const submit = (target: Target) =>
    confirm({
      title: "Submit for approval?",
      icon: <Send size={22} />,
      message: (
        <p>
          {target.name} moves to Pending Approvals for a reviewer. Approval does not publish
          it.
        </p>
      ),
      reason: "optional",
      reasonLabel: "Note for the reviewer",
      confirmLabel: "Submit for approval",
      run: (values) => run(target, "submit", values, `${target.name} was sent for approval.`),
    });
  const approve = (target: Target) =>
    confirm({
      title: `Approve ${target.name}?`,
      icon: <ShieldCheck size={22} />,
      message: (
        <p>
          The review is approved and the restaurant continues to Setup &amp; Review. It is
          not published until someone publishes it.
        </p>
      ),
      reason: "optional",
      reasonLabel: "Review notes",
      confirmLabel: "Approve",
      run: async (values) => {
        await run(target, "approve", values, `${target.name} was approved.`);
        go(`/vendors/setup/${target.id}`);
      },
    });
  const requestChanges = (target: Target) =>
    confirm({
      title: "Request corrections",
      icon: <FilePen size={22} />,
      message: <p>Explain what must be corrected before this restaurant can be approved.</p>,
      reason: "required",
      reasonLabel: "Corrections needed",
      confirmLabel: "Request corrections",
      run: (values) =>
        run(target, "request-changes", values, `Corrections requested for ${target.name}.`),
    });
  const reject = (target: Target) =>
    confirm({
      title: `Reject ${target.name}?`,
      icon: <XCircle size={22} />,
      tone: "danger",
      message: (
        <p>
          The restaurant is not deleted — its record and menu are kept, and it can be corrected
          and resubmitted later.
        </p>
      ),
      reason: "required",
      reasonLabel: "Reason for rejection",
      confirmLabel: "Reject",
      run: (values) => run(target, "reject", values, `${target.name} was rejected.`),
    });
  const saveDraft = (target: Target) =>
    confirm({
      title: "Move back to draft?",
      icon: <FilePen size={22} />,
      message: <p>The restaurant stays hidden from customers while you keep editing it.</p>,
      confirmLabel: "Save as draft",
      run: (values) => run(target, "draft", values, `${target.name} is saved as a draft.`),
    });

  const menuFor = (target: Target): MenuAction[] => [
    {
      label: "Publish",
      icon: <Eye size={16} />,
      hidden: !can.publish || target.suspended || ["PUBLISHED", "REJECTED"].includes(target.publication),
      onSelect: () => publish(target),
    },
    {
      label: "Unpublish",
      icon: <EyeOff size={16} />,
      hidden: !can.publish || target.publication !== "PUBLISHED",
      onSelect: () => unpublish(target),
    },
    {
      label: target.temporaryClosure ? "Reopen" : "Close temporarily",
      icon: <Clock3 size={16} />,
      hidden: !can.close || target.suspended || target.publication !== "PUBLISHED",
      onSelect: () => (target.temporaryClosure ? reopen(target) : close(target)),
    },
    {
      label: target.suspended ? "Reactivate" : "Suspend",
      icon: target.suspended ? <CheckCircle2 size={16} /> : <Ban size={16} />,
      danger: !target.suspended,
      hidden: !can.suspend,
      onSelect: () => (target.suspended ? reactivate(target) : suspend(target)),
    },
  ];
  return {
    dialog,
    can,
    publish,
    unpublish,
    suspend,
    reactivate,
    close,
    reopen,
    submit,
    approve,
    requestChanges,
    reject,
    saveDraft,
    menuFor,
  };
}
