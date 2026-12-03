"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readAdminResponse } from "../../lib/api-response.mjs";

export type Row = Record<string, any>;

export type Readiness = {
  percent: number;
  complete: number;
  total: number;
  ready: boolean;
  blocking: string[];
  outstanding: string[];
};

export type RestaurantRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  address: string;
  location: { latitude: number; longitude: number } | null;
  contactPhone: string;
  contactEmail: string;
  contactName: string;
  profileImageId: string | null;
  coverImageId: string | null;
  publication: string;
  suspended: boolean;
  suspension: Row | null;
  temporaryClosure: Row | null;
  operational: "OPEN" | "CLOSED" | "TEMPORARILY_CLOSED" | "SUSPENDED";
  imported: boolean;
  review: Row | null;
  partner: { name: string; phoneVerified: boolean } | null;
  menuItems: number;
  orderableItems: number;
  categories: number;
  orders: number;
  activeOrders: number;
  sales: number;
  readiness: Readiness;
  createdAt: string | null;
  updatedAt: string | null;
  publishedAt: string | null;
};

export type ChecklistItem = {
  key: string;
  label: string;
  section: string;
  mandatory: boolean;
  status: "COMPLETE" | "INCOMPLETE" | "REVIEW" | "NOT_APPLICABLE";
  detail: string;
};

export type RestaurantDetail = {
  restaurant: Row;
  summary: RestaurantRow;
  readiness: Readiness & { checks: ChecklistItem[] };
  categories: { id: string; name: string }[];
  owner: { id: string; name: string; phone: string; phoneVerified: boolean } | null;
  orders: Row[];
  finance: Row | null;
  activity: Row[];
};

export async function vendorGet(path: string) {
  return readAdminResponse(await fetch(`/api/backend/${path}`, { cache: "no-store" }));
}

export async function vendorPost(path: string, body: Row, csrf: string) {
  const response = await fetch(`/api/backend/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify(body),
  });
  return readAdminResponse(response);
}

export function useDirectory() {
  return useQuery<{ restaurants: RestaurantRow[] }>({
    queryKey: ["vendor-directory"],
    queryFn: () => vendorGet("vendor-directory"),
    refetchInterval: 30000,
    retry: false,
  });
}

export function useRestaurant(id: string | undefined) {
  return useQuery<RestaurantDetail>({
    queryKey: ["vendor-detail", id],
    queryFn: () => vendorGet(`vendor-detail?id=${encodeURIComponent(id || "")}`),
    enabled: Boolean(id),
    refetchInterval: 30000,
    retry: false,
  });
}

export function useVendorRefresh() {
  const cache = useQueryClient();
  return (id?: string) =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ["vendor-directory"] }),
      id
        ? cache.invalidateQueries({ queryKey: ["vendor-detail", id] })
        : cache.invalidateQueries({ queryKey: ["vendor-detail"] }),
    ]);
}

// The save endpoint replaces core fields on every call, so partial edits are
// merged onto the current record. Publication status is never sent here.
export function profileBody(restaurant: Row, patch: Row = {}) {
  return {
    id: restaurant.id,
    name: restaurant.name,
    category: restaurant.category || "",
    address: restaurant.address || "",
    eta: restaurant.eta ?? null,
    ...patch,
  };
}

export const imageUrl = (id?: string | null) =>
  id ? `/api/backend/catalog-images/${id}` : "";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const money = (value: unknown) =>
  Number.isFinite(Number(value)) && value !== null && value !== ""
    ? naira.format(Number(value))
    : "—";

export function dateOnly(value?: string | null) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export function dateTime(value?: string | null) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      });
}

export const publicationLabels: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
};

export const operationalLabels: Record<string, string> = {
  OPEN: "Open",
  CLOSED: "Closed now",
  TEMPORARILY_CLOSED: "Temporarily closed",
  SUSPENDED: "Suspended",
};

export const orderStatusLabel = (status?: string) =>
  status
    ? status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ").toLowerCase()
    : "Unknown";

// "12 Allen Avenue, Ikeja, Lagos" → "Ikeja, Lagos" for compact table cells.
export function areaOf(address: string) {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && !/^nigeria$/i.test(part));
  if (!parts.length) return "";
  return parts.length > 1 ? parts.slice(-2).join(", ") : parts[0];
}

export function cityOf(address: string) {
  const parts = address
    .split(",")
    .map((part) => part.trim().replace(/\s+state$/i, ""))
    .filter((part) => part && !/^nigeria$/i.test(part) && !/^\d/.test(part));
  return parts.length > 1 ? parts.at(-2)! : parts[0] || "";
}

const allowed = ["image/jpeg", "image/png"];
// Uploads are limited to 1 MB JPEG/PNG. Larger photos are resized in the
// browser so administrators can use ordinary phone pictures.
export async function prepareImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a JPEG or PNG image.");
  const read = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("This image could not be read."));
      reader.readAsDataURL(blob);
    });
  if (allowed.includes(file.type) && file.size <= 950_000) return read(file);
  const source = await read(file);
  const picture = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("This image format is not supported."));
    element.src = source;
  });
  for (const [edge, quality] of [
    [1600, 0.86],
    [1280, 0.8],
    [1024, 0.74],
    [800, 0.7],
  ]) {
    const scale = Math.min(1, edge / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const context = canvas.getContext("2d");
    if (!context) break;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const value = canvas.toDataURL("image/jpeg", quality);
    if ((value.length - 23) * 0.75 <= 950_000) return value;
  }
  throw new Error("This image is too large. Choose a smaller photo.");
}

export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
