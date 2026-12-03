"use client";
import { useCallback, useEffect, useState } from "react";
import { VendorProvider } from "./vendor-ui";
import VendorOverview from "./vendor-overview";
import RestaurantDirectory from "./restaurant-directory";
import RestaurantPage from "./restaurant-page";
import OnboardWizard from "./onboard-wizard";
import { SetupDetailPage, SetupDirectory } from "./setup-review";
import { RestaurantReview, ApprovalsList } from "./approvals";

// Sidebar entries for the Vendors section. Each maps to its own address so
// pages can be bookmarked, shared and reached with the browser's back button.
export const vendorSections = [
  { id: "vendors", path: "/vendors", label: "Overview" },
  { id: "vendors-restaurants", path: "/vendors/restaurants", label: "All Restaurants" },
  { id: "vendors-onboard", path: "/vendors/onboard", label: "Onboard Restaurant" },
  { id: "vendors-setup", path: "/vendors/setup", label: "Setup & Review" },
  { id: "vendors-approvals", path: "/vendors/approvals", label: "Pending Approvals" },
  { id: "vendors-published", path: "/vendors/published", label: "Published Restaurants" },
  { id: "vendors-suspended", path: "/vendors/suspended", label: "Suspended Restaurants" },
];
export const isVendorModule = (id: string) => vendorSections.some((section) => section.id === id);

export function vendorModuleFor(path: string) {
  const match = [...vendorSections]
    .sort((a, b) => b.path.length - a.path.length)
    .find((section) => path === section.path || path.startsWith(section.path + "/"));
  return match?.id;
}

export function currentVendorPath() {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash.replace(/^#/, "");
  return hash.startsWith("/vendors") ? hash.replace(/\/+$/, "") || "/vendors" : "";
}

export default function VendorWorkspace({
  module,
  setModule,
  csrf,
}: {
  module: string;
  setModule: (id: string) => void;
  csrf: string;
}) {
  const [path, setPath] = useState(() => currentVendorPath() || "/vendors");
  // Sidebar clicks change the module; keep the address in step with it.
  useEffect(() => {
    const current = currentVendorPath();
    if (current && vendorModuleFor(current) === module) {
      setPath(current);
      return;
    }
    const base = vendorSections.find((section) => section.id === module)?.path || "/vendors";
    if (current !== base) window.history.pushState(null, "", `#${base}`);
    setPath(base);
  }, [module]);
  useEffect(() => {
    const sync = () => {
      const current = currentVendorPath();
      if (!current) return;
      setPath(current);
      const owner = vendorModuleFor(current);
      if (owner && owner !== module) setModule(owner);
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [module, setModule]);
  const go = useCallback(
    (next: string) => {
      if (next !== currentVendorPath()) window.history.pushState(null, "", `#${next}`);
      setPath(next);
      const owner = vendorModuleFor(next);
      if (owner && owner !== module) setModule(owner);
      document.getElementById("workspace-content")?.scrollTo?.({ top: 0 });
      window.scrollTo({ top: 0 });
    },
    [module, setModule],
  );
  const openModule = useCallback(
    (id: string) => {
      window.history.pushState(null, "", window.location.pathname);
      setModule(id);
    },
    [setModule],
  );
  const parts = path.split("/").filter(Boolean); // ["vendors", section, id, tab]
  const [, section, id, tab] = parts;
  let page: React.ReactNode;
  if (!section) page = <VendorOverview />;
  else if (section === "restaurants" && id) page = <RestaurantPage key={id} id={id} tab={tab || "overview"} />;
  else if (section === "restaurants") page = <RestaurantDirectory variant="all" />;
  else if (section === "published") page = <RestaurantDirectory key="published" variant="published" />;
  else if (section === "suspended") page = <RestaurantDirectory key="suspended" variant="suspended" />;
  else if (section === "onboard") page = <OnboardWizard />;
  else if (section === "setup" && id) page = <SetupDetailPage key={id} id={id} />;
  else if (section === "setup") page = <SetupDirectory />;
  else if (section === "approvals" && id) page = <RestaurantReview key={id} id={id} />;
  else if (section === "approvals") page = <ApprovalsList />;
  else page = <VendorOverview />;
  return (
    <VendorProvider csrf={csrf} go={go} openModule={openModule}>
      <div className="vx-root">{page}</div>
    </VendorProvider>
  );
}
