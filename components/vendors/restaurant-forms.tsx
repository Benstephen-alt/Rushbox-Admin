"use client";
import { useEffect, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, Search, X } from "lucide-react";
import { importLibrary } from "@googlemaps/js-api-loader";
import { loadAdminGoogleMaps } from "../../lib/google-map-loader";
import { weekdayNames, weekdays } from "./vendor-data";
import { Field } from "./vendor-ui";

export type Point = { latitude: number; longitude: number };
const lagos = { lat: 6.5244, lng: 3.3792 };
const validPoint = (point?: Point | null): point is Point =>
  Boolean(
    point &&
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      Math.abs(point.latitude) <= 90 &&
      Math.abs(point.longitude) <= 180,
  );

export function LocationPicker({
  value,
  address,
  onChange,
}: {
  value: Point | null;
  address: string;
  onChange: (point: Point | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const [latitude, setLatitude] = useState(value ? String(value.latitude) : "");
  const [longitude, setLongitude] = useState(value ? String(value.longitude) : "");
  useEffect(() => {
    setLatitude(value ? String(value.latitude) : "");
    setLongitude(value ? String(value.longitude) : "");
  }, [value?.latitude, value?.longitude]);
  useEffect(() => {
    let cancelled = false;
    loadAdminGoogleMaps()
      .then(({ maps, mapId }) => {
        if (cancelled || !container.current) return;
        const start = validPoint(value) ? { lat: value.latitude, lng: value.longitude } : lagos;
        map.current = new maps.Map(container.current, {
          center: start,
          zoom: validPoint(value) ? 16 : 11,
          mapId,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: "cooperative",
        });
        marker.current = new maps.marker.AdvancedMarkerElement({
          map: validPoint(value) ? map.current : null,
          position: start,
          gmpDraggable: true,
          title: "Restaurant location",
        });
        const place = (lat: number, lng: number) => {
          marker.current!.position = { lat, lng };
          marker.current!.map = map.current;
          latest.current({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
          });
        };
        marker.current.addListener("dragend", () => {
          const position = marker.current!.position as google.maps.LatLngLiteral;
          place(Number(position.lat), Number(position.lng));
        });
        map.current.addListener("click", (event: google.maps.MapMouseEvent) => {
          if (event.latLng) place(event.latLng.lat(), event.latLng.lng());
        });
        setStatus("ready");
      })
      .catch((error: Error) => {
        if (cancelled) return;
        setStatus("failed");
        setMessage(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (status !== "ready" || !marker.current || !map.current) return;
    if (validPoint(value)) {
      marker.current.position = { lat: value.latitude, lng: value.longitude };
      marker.current.map = map.current;
    } else marker.current.map = null;
  }, [status, value?.latitude, value?.longitude]);
  const findAddress = async () => {
    if (address.trim().length < 3) {
      setMessage("Enter the street address first.");
      return;
    }
    setSearching(true);
    setMessage("");
    try {
      const { Geocoder } = (await importLibrary("geocoding")) as google.maps.GeocodingLibrary;
      const { results } = await new Geocoder().geocode({
        address,
        componentRestrictions: { country: "NG" },
      });
      const location = results[0]?.geometry.location;
      if (!location) throw new Error("No match");
      map.current?.panTo(location);
      map.current?.setZoom(17);
      marker.current!.position = location;
      marker.current!.map = map.current;
      onChange({
        latitude: Number(location.lat().toFixed(6)),
        longitude: Number(location.lng().toFixed(6)),
      });
      setMessage("Pin placed from the address. Drag it to the exact entrance if needed.");
    } catch {
      setMessage("That address could not be found. Click the map to place the pin instead.");
    } finally {
      setSearching(false);
    }
  };
  const applyTyped = (lat: string, lng: string) => {
    const point = { latitude: Number(lat), longitude: Number(lng) };
    if (lat !== "" && lng !== "" && validPoint(point)) {
      onChange(point);
      map.current?.panTo({ lat: point.latitude, lng: point.longitude });
    } else if (lat === "" && lng === "") onChange(null);
  };
  return (
    <div className="vx-location">
      <div className="vx-location-bar">
        <span>
          <MapPin size={16} />
          {validPoint(value)
            ? "Pin placed — drag it or click the map to adjust."
            : "Click the map to drop the restaurant pin."}
        </span>
        <div>
          {status === "ready" && (
            <button type="button" className="vx-button secondary small" onClick={findAddress} disabled={searching}>
              {searching ? <Loader2 size={14} className="vx-spin" /> : <Search size={14} />} Find address
            </button>
          )}
          {validPoint(value) && (
            <button type="button" className="vx-button ghost small" onClick={() => onChange(null)}>
              <X size={14} /> Clear pin
            </button>
          )}
        </div>
      </div>
      <div className="vx-map">
        {/* Google Maps owns this element's children, so React must not render into it. */}
        <div className="vx-map-canvas" ref={container} aria-label="Restaurant location map" />
        {status === "loading" && (
          <span className="vx-map-note">
            <Loader2 size={18} className="vx-spin" /> Loading map…
          </span>
        )}
        {status === "failed" && (
          <span className="vx-map-note">
            <Crosshair size={18} /> The map is unavailable ({message}). Enter the coordinates
            below instead.
          </span>
        )}
      </div>
      {message && status === "ready" && <p className="vx-hint">{message}</p>}
      <div className="vx-form-grid two">
        <Field label="Latitude">
          <input
            inputMode="decimal"
            value={latitude}
            placeholder="6.524400"
            onChange={(event) => setLatitude(event.target.value)}
            onBlur={() => applyTyped(latitude, longitude)}
          />
        </Field>
        <Field label="Longitude">
          <input
            inputMode="decimal"
            value={longitude}
            placeholder="3.379200"
            onChange={(event) => setLongitude(event.target.value)}
            onBlur={() => applyTyped(latitude, longitude)}
          />
        </Field>
      </div>
    </div>
  );
}

export type Hours = { enabled: boolean; open: string; close: string; days: number[] };
export const defaultHours: Hours = {
  enabled: true,
  open: "08:00",
  close: "22:00",
  days: [0, 1, 2, 3, 4, 5, 6],
};

export function HoursEditor({
  hours,
  eta,
  onChange,
  onEta,
}: {
  hours: Hours;
  eta: number | "";
  onChange: (hours: Hours) => void;
  onEta: (eta: number | "") => void;
}) {
  const overnight = hours.enabled && hours.close <= hours.open && hours.close !== hours.open;
  return (
    <div className="vx-hours">
      <div className="vx-segment" role="radiogroup" aria-label="Order availability">
        {[
          [false, "Always accepting orders"],
          [true, "Scheduled opening hours"],
        ].map(([enabled, label]) => (
          <button
            key={String(enabled)}
            type="button"
            role="radio"
            aria-checked={hours.enabled === enabled}
            className={hours.enabled === enabled ? "active" : ""}
            onClick={() => onChange({ ...hours, enabled: enabled as boolean })}
          >
            {label as string}
          </button>
        ))}
      </div>
      {hours.enabled && (
        <>
          <div className="vx-form-grid two">
            <Field label="Opens at" hint="Lagos time">
              <input
                type="time"
                value={hours.open}
                onChange={(event) => onChange({ ...hours, open: event.target.value })}
                required
              />
            </Field>
            <Field
              label="Closes at"
              hint={
                hours.open === hours.close
                  ? "Same time as opening means open all day."
                  : overnight
                    ? "Closes after midnight."
                    : "Lagos time"
              }
            >
              <input
                type="time"
                value={hours.close}
                onChange={(event) => onChange({ ...hours, close: event.target.value })}
                required
              />
            </Field>
          </div>
          <div className="vx-week" role="group" aria-label="Open days">
            {weekdayNames.map((name, day) => {
              const open = hours.days.includes(day);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={open}
                  className={open ? "open" : ""}
                  onClick={() => {
                    const days = open
                      ? hours.days.filter((value) => value !== day)
                      : [...hours.days, day].sort();
                    if (days.length) onChange({ ...hours, days });
                  }}
                >
                  <strong>{weekdays[day]}</strong>
                  <small>{open ? `${hours.open}–${hours.close}` : "Closed"}</small>
                </button>
              );
            })}
          </div>
          <p className="vx-hint">
            Tap a day to mark it closed. At least one day must stay open; the same opening
            times apply to every open day.
          </p>
        </>
      )}
      <Field label="Preparation time" hint="Minutes the kitchen needs before a rider collects an order.">
        <input
          type="number"
          min={1}
          max={240}
          value={eta}
          onChange={(event) => onEta(event.target.value === "" ? "" : Number(event.target.value))}
        />
      </Field>
    </div>
  );
}

export function CuisineInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const tags = value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const set = (next: string[]) => onChange(next.join(", ").slice(0, 80));
  const add = () => {
    const tag = draft.trim();
    if (tag && !tags.some((current) => current.toLowerCase() === tag.toLowerCase()))
      set([...tags, tag]);
    setDraft("");
  };
  return (
    <div className="vx-tags">
      {tags.map((tag) => (
        <span key={tag}>
          {tag}
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            onClick={() => set(tags.filter((current) => current !== tag))}
          >
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        placeholder={tags.length ? "Add another" : "e.g. Nigerian, Grills"}
        aria-label="Add cuisine category"
        onChange={(event) => setDraft(event.target.value.replace(",", ""))}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add();
          }
          if (event.key === "Backspace" && !draft && tags.length) set(tags.slice(0, -1));
        }}
        onBlur={add}
      />
    </div>
  );
}

export const phonePattern = /^\+?[0-9 ()-]{7,20}$/;
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
