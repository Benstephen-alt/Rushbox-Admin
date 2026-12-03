"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
export default function ZoneEditor({
  record,
  csrf,
  done,
}: {
  record: Record<string, any>;
  csrf: string;
  done: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const circle = useRef<L.Circle | null>(null);
  const [selected, setSelected] = useState("");
  const [latitude, setLatitude] = useState(6.4541);
  const [longitude, setLongitude] = useState(3.3947);
  const [radius, setRadius] = useState(5000);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    const instance = L.map(host.current).setView([latitude, longitude], 12);
    map.current = instance;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(instance);
    instance.on("click", (event) => {
      setLatitude(event.latlng.lat);
      setLongitude(event.latlng.lng);
    });
    return () => {
      instance.remove();
      map.current = null;
      circle.current = null;
    };
  }, []);
  useEffect(() => {
    if (
      !map.current ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      radius < 1
    )
      return;
    circle.current?.remove();
    circle.current = L.circle([latitude, longitude], {
      radius,
      color: "#ff6b00",
      weight: 2,
      fillOpacity: 0.12,
    }).addTo(map.current);
  }, [latitude, longitude, radius]);
  const zone = record.zones?.find(
    (zone: any) => zone.id === selected || zone.name === selected,
  );
  return (
    <section className="zone-editor">
      <h3>Service areas & restrictions</h3>
      <p className="form-note">
        Choose a zone or create a circular area. Click the map to set its centre.
        Restrictions apply to pickup and destination points.
      </p>
      <label>
        Zone
        <select
          value={selected}
          onChange={(event) => {
            const value = event.target.value;
            setSelected(value);
            const zone = record.zones?.find(
              (zone: any) => (zone.id || zone.name) === value,
            );
            if (zone) {
              setLatitude(zone.latitude);
              setLongitude(zone.longitude);
              setRadius(zone.radiusMetres);
              map.current?.setView([zone.latitude, zone.longitude], 12);
            }
          }}
        >
          <option value="">Create a new zone</option>
          {record.zones?.map((zone: any) => (
            <option key={zone.id || zone.name} value={zone.id || zone.name}>
              {zone.name}
              {zone.enabled === false ? " (disabled)" : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="zone-map" ref={host} />
      <form
        key={selected}
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          setBusy(true);
          try {
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            const next = {
              id: zone?.id || crypto.randomUUID(),
              name: fields.name,
              latitude,
              longitude,
              radiusMetres: radius,
              adjustment: Number(fields.adjustment),
              enabled: fields.enabled === "ACTIVE",
              restricted: fields.type === "RESTRICTED",
            };
            const zones = [
              ...(record.zones || []).filter(
                (item: any) => (item.id || item.name) !== selected,
              ),
              next,
            ];
            if (
              !window.confirm(
                "Apply this service area? New quotes will use the updated boundary.",
              )
            )
              return;
            const response = await fetch("/api/backend/settings/pricing", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
              body: JSON.stringify({
                id: record.id,
                reason: fields.reason,
                values: { zones },
              }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            done();
          } catch (error) {
            setError((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Zone name
          <input name="name" required defaultValue={zone?.name} maxLength={60} />
        </label>
        <div className="coordinate-fields">
          <label>
            Latitude
            <input
              type="number"
              step="any"
              min={-90}
              max={90}
              value={latitude}
              onChange={(event) => setLatitude(Number(event.target.value))}
              required
            />
          </label>
          <label>
            Longitude
            <input
              type="number"
              step="any"
              min={-180}
              max={180}
              value={longitude}
              onChange={(event) => setLongitude(Number(event.target.value))}
              required
            />
          </label>
        </div>
        <label>
          Radius (metres)
          <input
            type="number"
            min={500}
            max={200000}
            value={radius}
            onChange={(event) => setRadius(Number(event.target.value))}
            required
          />
        </label>
        <label>
          Area type
          <select name="type" defaultValue={zone?.restricted ? "RESTRICTED" : "SERVICE"}>
            <option value="SERVICE">Operational area</option>
            <option value="RESTRICTED">Restricted pickup / destination area</option>
          </select>
        </label>
        <label>
          Availability
          <select
            name="enabled"
            defaultValue={zone?.enabled === false ? "DISABLED" : "ACTIVE"}
          >
            <option>ACTIVE</option>
            <option>DISABLED</option>
          </select>
        </label>
        <label>
          Pickup zone surcharge (NGN)
          <input
            name="adjustment"
            type="number"
            min={0}
            max={100000}
            defaultValue={zone?.adjustment || 0}
            required
          />
        </label>
        <label>
          Change reason
          <input name="reason" minLength={5} maxLength={500} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Saving area…" : "Save service area"}
        </button>
      </form>
    </section>
  );
}
