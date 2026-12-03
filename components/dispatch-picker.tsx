"use client";
import { useState } from "react";
export default function DispatchPicker({
  service,
  record,
  csrf,
}: {
  service: string;
  record: Record<string, any>;
  csrf: string;
}) {
  const [partners, setPartners] = useState<Record<string, any>[]>([]);
  const [latitude, setLatitude] = useState(
    String(record.pickupCoordinates?.latitude || ""),
  );
  const [longitude, setLongitude] = useState(
    String(record.pickupCoordinates?.longitude || ""),
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <div className="dispatch-picker">
      {service === "orders" && !record.pickupCoordinates && (
        <>
          <p className="form-note">
            Confirm the pickup coordinates before finding a nearby rider.
          </p>
          <label>
            Pickup latitude
            <input
              name="pickupLatitude"
              type="number"
              step="any"
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
            />
          </label>
          <label>
            Pickup longitude
            <input
              name="pickupLongitude"
              type="number"
              step="any"
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
            />
          </label>
        </>
      )}
      <button
        type="button"
        className="secondary"
        disabled={loading}
        onClick={async () => {
          setError("");
          setLoading(true);
          try {
            if (
              service === "orders" &&
              !record.pickupCoordinates &&
              (!latitude || !longitude)
            )
              throw new Error("Enter confirmed pickup coordinates.");
            const response = await fetch("/api/backend/dispatch/recommendations", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
              body: JSON.stringify({
                id: record.id,
                service,
                pickup: record.pickupCoordinates || {
                  latitude: Number(latitude),
                  longitude: Number(longitude),
                },
              }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            setPartners(result);
            if (!result.length)
              setError(
                "No available partners with a current GPS fix and road route to pickup.",
              );
          } catch (error) {
            setError((error as Error).message);
          } finally {
            setLoading(false);
          }
        }}
      >
        {loading ? "Checking GPS and road routes…" : "Find eligible nearby partners"}
      </button>
      <label>
        Assign partner
        <select name={service === "packages" ? "riderId" : "driverId"}>
          <option value="">Choose for assignment</option>
          {partners.map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name} · {Math.ceil(partner.route.durationSeconds / 60)} min ·{" "}
              {partner.vehicle}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="form-note" role="status">
          {error}
        </p>
      )}
    </div>
  );
}
