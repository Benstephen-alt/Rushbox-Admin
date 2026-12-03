"use client";
import { humanStatus } from "../lib/detail-formatters.mjs";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
export default function PartnerCapacity({
  record,
  csrf,
  done,
}: {
  record: Record<string, any>;
  csrf: string;
  done: () => void;
}) {
  const services = Array.isArray(record.services) ? record.services : [];
  const [service, setService] = useState<string>(services[0] || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const zones = useQuery({
    queryKey: ["operating-zones"],
    queryFn: async () => {
      const response = await fetch("/api/backend/fleet/zones");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    retry: false,
  });
  const profile = record.deliveryPreferences || {};
  const selected =
    service === "TAXI_DRIVER" ? record.taxiZoneIds || [] : profile.zoneIds || [];
  if (!services.length)
    return (
      <p className="form-note">
        No authorized services recorded. Review the partner application before configuring
        capacity.
      </p>
    );
  return (
    <section className="action-form">
      <h3>Operating areas & capacity</h3>
      <label>
        Partner service
        <select value={service} onChange={(event) => setService(event.target.value)}>
          {services.map((service: string) => (
            <option key={service} value={service}>
              {humanStatus(service)}
            </option>
          ))}
        </select>
      </label>
      {zones.error && <p className="error">{zones.error.message}</p>}
      <form
        key={service}
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          setBusy(true);
          try {
            const values = new FormData(event.currentTarget);
            const response = await fetch("/api/backend/partners/capacity", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
              body: JSON.stringify({
                userId: record.userId,
                service,
                zoneIds: values.getAll("zones"),
                enabled: values.get("enabled") === "ENABLED",
                maxWeightKg: Number(values.get("maxWeightKg")),
                sizes: values.getAll("sizes"),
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
        <fieldset>
          <legend>
            {service === "TAXI_DRIVER"
              ? "Allowed pickup zones"
              : "Allowed pickup and destination zones"}
          </legend>
          <p className="form-note">
            Leave all unchecked to allow every enabled service area.
          </p>
          {zones.data?.[service]?.map((zone: any) => (
            <label className="checkbox-field" key={zone.id}>
              <input
                type="checkbox"
                name="zones"
                value={zone.id}
                defaultChecked={selected.includes(zone.id)}
              />
              {zone.name}
            </label>
          ))}
        </fieldset>
        {service === "DELIVERY_RIDER" && (
          <>
            <label>
              Delivery availability
              <select
                name="enabled"
                defaultValue={profile.enabled === false ? "DISABLED" : "ENABLED"}
              >
                <option value="ENABLED">Enabled</option>
                <option value="DISABLED">Disabled</option>
              </select>
            </label>
            <label>
              Maximum package weight (kg)
              <input
                name="maxWeightKg"
                type="number"
                min={0.1}
                max={100}
                step="0.1"
                defaultValue={profile.maxWeightKg || 20}
                required
              />
            </label>
            <fieldset>
              <legend>Accepted package sizes</legend>
              {["small", "medium", "large"].map((size) => (
                <label className="checkbox-field" key={size}>
                  <input
                    type="checkbox"
                    name="sizes"
                    value={size}
                    defaultChecked={(profile.sizes || ["small", "medium"]).includes(size)}
                  />
                  {size}
                </label>
              ))}
            </fieldset>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || !zones.data}>
          {busy ? "Saving…" : "Save operating rules"}
        </button>
      </form>
    </section>
  );
}
