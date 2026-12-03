"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDashed,
  ImagePlus,
  Inbox,
  Loader2,
  MinusCircle,
  MoreHorizontal,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useAdminAccess } from "../admin-access";
import {
  imageUrl,
  operationalLabels,
  prepareImage,
  publicationLabels,
  type ChecklistItem,
} from "./vendor-data";

/* ---------------- Workspace context ---------------- */
type Toast = { id: number; tone: "success" | "error"; text: string };
type VendorContextValue = {
  csrf: string;
  go: (path: string) => void;
  openModule: (id: string) => void;
  notify: (text: string, tone?: Toast["tone"]) => void;
};
const VendorContext = createContext<VendorContextValue | null>(null);
export function useVendor() {
  const value = useContext(VendorContext);
  if (!value) throw new Error("Vendor workspace context missing");
  return { ...value, ...useAdminAccess() };
}
export function VendorProvider({
  csrf,
  go,
  openModule,
  children,
}: {
  csrf: string;
  go: (path: string) => void;
  openModule: (id: string) => void;
  children: ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback((text: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, tone, text }]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <VendorContext.Provider value={{ csrf, go, openModule, notify }}>
      {children}
      <div className="vx-toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`vx-toast ${toast.tone}`} role="status">
            {toast.tone === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
            <span>{toast.text}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToasts((current) => current.filter((t) => t.id !== toast.id))}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </VendorContext.Provider>
  );
}

/* ---------------- Status indicators ---------------- */
const publicationTone: Record<string, string> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "info",
  CHANGES_REQUESTED: "warning",
  APPROVED: "info",
  REJECTED: "danger",
  PUBLISHED: "success",
  UNPUBLISHED: "neutral",
};
const operationalTone: Record<string, string> = {
  OPEN: "success",
  CLOSED: "neutral",
  TEMPORARILY_CLOSED: "warning",
  SUSPENDED: "danger",
};
export function StatusPill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`vx-pill ${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}
export const PublicationPill = ({ status }: { status: string }) => (
  <StatusPill tone={publicationTone[status] || "neutral"}>
    {publicationLabels[status] || status}
  </StatusPill>
);
export const OperationalPill = ({ status }: { status: string }) => (
  <StatusPill tone={operationalTone[status] || "neutral"}>
    {operationalLabels[status] || status}
  </StatusPill>
);

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const tone = value >= 100 ? "done" : value >= 60 ? "mid" : "low";
  return (
    <div className="vx-progress" title={label}>
      <div
        className={`vx-progress-track ${tone}`}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Setup completion"}
      >
        <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
      <small>{value}%</small>
    </div>
  );
}

export function ProgressRing({ value, size = 92 }: { value: number; size?: number }) {
  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="vx-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} className="vx-ring-track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="vx-ring-value"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
        />
      </svg>
      <strong>{value}%</strong>
    </div>
  );
}

const checkIcon = {
  COMPLETE: <CheckCircle2 size={20} />,
  INCOMPLETE: <Circle size={20} />,
  REVIEW: <CircleDashed size={20} />,
  NOT_APPLICABLE: <MinusCircle size={20} />,
};
const checkText = {
  COMPLETE: "Completed",
  INCOMPLETE: "Incomplete",
  REVIEW: "Requires review",
  NOT_APPLICABLE: "Not applicable",
};
export function ChecklistRow({
  item,
  action,
}: {
  item: ChecklistItem;
  action?: ReactNode;
}) {
  return (
    <li className={`vx-check ${item.status.toLowerCase()}`}>
      <span className="vx-check-icon">{checkIcon[item.status]}</span>
      <div>
        <strong>
          {item.label}
          <em className={item.mandatory ? "required" : ""}>
            {item.mandatory ? "Required" : "Recommended"}
          </em>
        </strong>
        <small>{item.detail}</small>
      </div>
      <span className="vx-check-status">{checkText[item.status]}</span>
      {item.status !== "COMPLETE" && item.status !== "NOT_APPLICABLE" && action}
    </li>
  );
}

/* ---------------- Layout primitives ---------------- */
export function PageHeader({
  title,
  subtitle,
  crumbs,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  crumbs?: { label: string; path?: string }[];
  actions?: ReactNode;
}) {
  const { go } = useVendor();
  return (
    <header className="vx-page-header">
      <div>
        {crumbs && (
          <nav className="vx-crumbs" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={crumb.label}>
                {crumb.path ? (
                  <a
                    href={`#${crumb.path}`}
                    onClick={(event) => {
                      event.preventDefault();
                      go(crumb.path!);
                    }}
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
                {index < crumbs.length - 1 && <ChevronRight size={13} aria-hidden="true" />}
              </span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="vx-header-actions">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  actions,
  children,
  className = "",
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`vx-panel ${className}`}>
      {(title || actions) && (
        <header>
          {title && <h2>{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="vx-stat" onClick={onClick} type={onClick ? "button" : undefined}>
      <span className="vx-stat-icon">{icon}</span>
      <span>
        <small>{label}</small>
        <strong>{value}</strong>
        {hint && <em>{hint}</em>}
      </span>
    </Tag>
  );
}

export function EmptyState({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="vx-empty">
      <span>{icon || <Inbox size={28} />}</span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="vx-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

export function ErrorBanner({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="vx-error" role="alert">
      <AlertTriangle size={18} />
      <span>{(error as Error)?.message || "Something went wrong."}</span>
      {retry && (
        <button type="button" className="vx-button ghost small" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function RestaurantLogo({
  id,
  name,
  size = 40,
}: {
  id?: string | null;
  name: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="vx-logo" style={{ width: size, height: size }}>
      {id && !failed ? (
        <img src={imageUrl(id)} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <b style={{ fontSize: size * 0.38 }}>{name.trim().slice(0, 1).toUpperCase() || "R"}</b>
      )}
    </span>
  );
}

/* ---------------- Toolbar controls ---------------- */
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="vx-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="vx-select">
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pagination({
  page,
  pages,
  total,
  onPage,
  noun = "restaurants",
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
  noun?: string;
}) {
  return (
    <footer className="vx-pagination">
      <span>
        {total} {total === 1 ? noun.replace(/s$/, "") : noun} · Page {page} of{" "}
        {Math.max(1, pages)}
      </span>
      <div>
        <button
          type="button"
          className="vx-icon-button"
          disabled={page <= 1}
          aria-label="Previous page"
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          type="button"
          className="vx-icon-button"
          disabled={page >= pages}
          aria-label="Next page"
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </footer>
  );
}

/* ---------------- Menus, dialogs, drawers ---------------- */
export type MenuAction = {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  hidden?: boolean;
  disabled?: boolean;
};
export function ActionsMenu({
  actions,
  label = "More actions",
  trigger,
}: {
  actions: MenuAction[];
  label?: string;
  trigger?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>({});
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  // The list is fixed to the viewport so scrolling table containers can't clip it.
  const position = useCallback(() => {
    const trigger = root.current?.querySelector("button");
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    const below = window.innerHeight - rect.bottom;
    setPlace(
      below < 320 && rect.top > below
        ? { position: "fixed", right, bottom: window.innerHeight - rect.top + 6, top: "auto" }
        : { position: "fixed", right, top: rect.bottom + 6 },
    );
  }, []);
  useEffect(() => {
    if (!open) return;
    const dismiss = () => setOpen(false);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpen(false);
        return;
      }
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    root.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const visible = actions.filter((action) => !action.hidden);
  if (!visible.length) return null;
  return (
    <div className="vx-menu" ref={root}>
      <button
        type="button"
        className={trigger ? "vx-button secondary" : "vx-icon-button"}
        aria-label={trigger ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (!open) position();
          setOpen(!open);
        }}
      >
        {trigger || <MoreHorizontal size={18} />}
      </button>
      {open && (
        <div className="vx-menu-list" role="menu" id={id} style={place}>
          {visible.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              disabled={action.disabled}
              className={action.danger ? "danger" : ""}
              onClick={() => {
                setOpen(false);
                action.onSelect();
              }}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useModalFocus(open: boolean, close: () => void) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () =>
      Array.from(
        root.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), select, textarea, a[href]",
        ) || [],
      );
    (root.current?.querySelector<HTMLElement>("[data-autofocus]") || focusable()[0])?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items.at(-1)!.focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      previous?.focus?.();
    };
  }, [open]);
  return root;
}

export type ConfirmOptions = {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  icon?: ReactNode;
  reason?: "required" | "optional";
  reasonLabel?: string;
  extra?: (values: Record<string, string>, set: (key: string, value: string) => void) => ReactNode;
  run: (values: Record<string, string>) => Promise<unknown>;
};
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const dialog = options ? (
    <ConfirmDialog options={options} close={() => setOptions(null)} />
  ) : null;
  return { confirm: setOptions, dialog };
}
function ConfirmDialog({ options, close }: { options: ConfirmOptions; close: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({ reason: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const root = useModalFocus(true, () => !busy && close());
  const titleId = useId();
  const reasonShort = options.reason === "required" && values.reason.trim().length < 5;
  return (
    <div className="vx-overlay" onMouseDown={(event) => event.target === event.currentTarget && !busy && close()}>
      <div
        className="vx-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={root}
      >
        <span className={`vx-dialog-icon ${options.tone || "primary"}`}>
          {options.icon || <AlertTriangle size={22} />}
        </span>
        <h2 id={titleId}>{options.title}</h2>
        <div className="vx-dialog-body">{options.message}</div>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (reasonShort) {
              setError("Give a reason of at least 5 characters.");
              return;
            }
            setBusy(true);
            setError("");
            try {
              await options.run(values);
              close();
            } catch (failure) {
              setError((failure as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {options.reason && (
            <label className="vx-field">
              <span>
                {options.reasonLabel || "Reason"}
                {options.reason === "optional" && <em> (optional)</em>}
              </span>
              <textarea
                data-autofocus
                rows={3}
                maxLength={500}
                value={values.reason}
                onChange={(event) => setValues({ ...values, reason: event.target.value })}
                required={options.reason === "required"}
              />
            </label>
          )}
          {options.extra?.(values, (key, value) => setValues((current) => ({ ...current, [key]: value })))}
          {error && <p className="vx-form-error" role="alert">{error}</p>}
          <div className="vx-dialog-actions">
            <button type="button" className="vx-button secondary" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button
              type="submit"
              className={`vx-button ${options.tone === "danger" ? "danger" : "primary"}`}
              disabled={busy}
            >
              {busy && <Loader2 size={16} className="vx-spin" />}
              {options.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  open,
  close,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  open: boolean;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const root = useModalFocus(open, close);
  const titleId = useId();
  if (!open) return null;
  return (
    <div className="vx-overlay drawer" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <aside
        className={`vx-drawer ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={root}
      >
        <header>
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="vx-icon-button" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="vx-drawer-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </aside>
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
  className = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const root = useModalFocus(true, close);
  const titleId = useId();
  return (
    <div className="vx-overlay" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className={`vx-modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={root}>
        <header>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="vx-icon-button" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Image uploader ---------------- */
export function ImageUploader({
  label,
  hint,
  current,
  value,
  onChange,
  shape = "wide",
  removable = true,
}: {
  label: string;
  hint?: string;
  current?: string | null;
  value: string | null | undefined;
  onChange: (value: string | null | undefined) => void;
  shape?: "wide" | "square" | "round";
  removable?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = value === null ? "" : value || (current ? imageUrl(current) : "");
  return (
    <div className={`vx-uploader ${shape}`}>
      <span className="vx-uploader-label">{label}</span>
      <div className="vx-uploader-row">
        <button
          type="button"
          className="vx-uploader-preview"
          onClick={() => input.current?.click()}
          aria-label={preview ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        >
          {busy ? (
            <Loader2 size={22} className="vx-spin" />
          ) : preview ? (
            <img src={preview} alt="" />
          ) : (
            <span>
              <ImagePlus size={22} />
              Upload
            </span>
          )}
        </button>
        <div className="vx-uploader-actions">
          <button type="button" className="vx-button secondary small" onClick={() => input.current?.click()}>
            {preview ? "Replace" : "Choose image"}
          </button>
          {preview && removable && (
            <button
              type="button"
              className="vx-button ghost small"
              onClick={() => onChange(current ? null : undefined)}
            >
              <Trash2 size={14} /> Remove
            </button>
          )}
          {value !== undefined && current && (
            <button type="button" className="vx-button ghost small" onClick={() => onChange(undefined)}>
              Undo
            </button>
          )}
          <small>{hint || "JPEG or PNG. Large photos are resized automatically."}</small>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setError("");
          setBusy(true);
          try {
            onChange(await prepareImage(file));
          } catch (failure) {
            setError((failure as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      {error && <p className="vx-form-error" role="alert">{error}</p>}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`vx-field ${error ? "invalid" : ""} ${className}`}>
      <span>
        {label}
        {optional && <em> (optional)</em>}
      </span>
      {children}
      {hint && !error && <small>{hint}</small>}
      {error && <small className="vx-form-error">{error}</small>}
    </label>
  );
}

export function Tabs({
  tabs,
  current,
  onSelect,
  label,
}: {
  tabs: { id: string; label: string; badge?: ReactNode }[];
  current: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  return (
    <div className="vx-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={current === tab.id}
          className={current === tab.id ? "active" : ""}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
          {tab.badge}
        </button>
      ))}
    </div>
  );
}
