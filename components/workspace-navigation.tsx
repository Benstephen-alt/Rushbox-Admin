"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

export const navigationGroups = [
  { label: "Overview", ids: ["overview", "analytics", "map"] },
  { label: "Operations", ids: ["rides", "packages", "orders"] },
  {
    label: "Partners & customers",
    ids: ["customers", "partners", "applications", "fleet"],
  },
  {
    label: "Vendors",
    ids: [
      "vendors",
      "vendors-restaurants",
      "vendors-onboard",
      "vendors-setup",
      "vendors-approvals",
      "vendors-published",
      "vendors-suspended",
    ],
  },
  {
    label: "Finance",
    ids: [
      "finance-v2",
      "wallets",
      "payments",
      "ledger",
      "vendor-settlements",
      "cash",
      "settlements",
    ],
  },
  { label: "Communication", ids: ["termii", "notifications", "support"] },
  {
    label: "Administration",
    ids: [
      "rbac-accounts",
      "rbac-roles",
      "audit",
      "rbac-security",
      "settings",
      "pricing-history",
    ],
  },
];

export function Brand() {
  return (
    <div className="official-brand">
      <span
        className="official-logo"
        role="img"
        aria-label="RushBox — Fast. Safe. Delivered."
      />
      <span className="brand-caption">
        OPERATIONS
        <br />
        <strong>Admin workspace</strong>
      </span>
    </div>
  );
}

export function useAdminTheme() {
  const [preference, setPreference] = useState("system");
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("rushbox-admin-theme");
    if (["system", "light", "dark"].includes(saved || "")) setPreference(saved!);
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const changeTheme = (value: string) => {
    setPreference(value);
    localStorage.setItem("rushbox-admin-theme", value);
  };
  return {
    preference,
    changeTheme,
    dark: preference === "dark" || (preference === "system" && systemDark),
  };
}

export function WorkspaceNavigation({
  modules,
  permissions,
  current,
  navigate,
  open,
  close,
}: {
  modules: { id: string; label: string; icon: React.ElementType; permission: string }[];
  permissions: string[];
  current: string;
  navigate: (id: string) => void;
  open: boolean;
  close: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState<string[]>(["Overview", "Operations"]);
  useEffect(() => {
    const group = navigationGroups.find((item) => item.ids.includes(current));
    if (group)
      setExpanded((value) =>
        value.includes(group.label) ? value : [...value, group.label],
      );
  }, [current]);
  useEffect(() => {
    if (!open || !matchMedia("(max-width: 900px)").matches) return;
    const previous = document.activeElement as HTMLElement;
    const sidebar = root.current?.closest<HTMLElement>(".sidebar");
    const main = document.querySelector<HTMLElement>(".main");
    sidebar?.setAttribute("role", "dialog");
    sidebar?.setAttribute("aria-modal", "true");
    if (main) main.inert = true;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab") return;
      const controls = Array.from(
        sidebar?.querySelectorAll<HTMLElement>("button:not([disabled]), a") || [],
      ).filter((item) => item.getClientRects().length);
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.body.style.overflow = original;
      sidebar?.removeAttribute("role");
      sidebar?.removeAttribute("aria-modal");
      if (main) main.inert = false;
      previous?.focus();
    };
  }, [open]);
  return (
    <nav ref={root} aria-label="Main navigation">
      <button type="button" className="mobile-nav-close" onClick={close}>
        <X size={18} /> Close navigation
      </button>
      {navigationGroups.map((group) => {
        const items = group.ids
          .map((id) => modules.find((item) => item.id === id))
          .filter((item) => item && permissions.includes(item.permission));
        if (!items.length) return null;
        const isOpen = expanded.includes(group.label);
        return (
          <section className="nav-group" key={group.label}>
            <button
              className="nav-group-toggle"
              aria-expanded={isOpen}
              aria-controls={`nav-${group.ids[0]}`}
              onClick={() =>
                setExpanded((value) =>
                  isOpen
                    ? value.filter((label) => label !== group.label)
                    : [...value, group.label],
                )
              }
            >
              <span>{group.label}</span>
              <ChevronDown size={14} className={isOpen ? "rotated" : ""} />
            </button>
            <div id={`nav-${group.ids[0]}`} hidden={!isOpen}>
              {items.map(
                (item) =>
                  item && (
                    <button
                      key={item.id}
                      className={current === item.id ? "active" : ""}
                      aria-current={current === item.id ? "page" : undefined}
                      onClick={() => {
                        navigate(item.id);
                        close();
                      }}
                    >
                      <item.icon size={18} />
                      <span>{item.label}</span>
                      {current === item.id && <span className="nav-dot" />}
                    </button>
                  ),
              )}
            </div>
          </section>
        );
      })}
    </nav>
  );
}
