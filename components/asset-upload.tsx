"use client";
import { useState } from "react";
export default function AssetUpload({
  module,
  record,
  csrf,
  done,
}: {
  module: string;
  record: Record<string, any>;
  csrf: string;
  done: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fleet = module === "fleet";
  if (
    !["fleet", "vendors"].includes(module) ||
    (!fleet && (!Array.isArray(record.items) || !record.items.length))
  )
    return null;
  return (
    <form
      className="action-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        setBusy(true);
        try {
          const fields = new FormData(event.currentTarget);
          const file = fields.get("file") as File;
          if (!file?.size || file.size > (fleet ? 3000000 : 1000000))
            throw new Error(`Choose a file smaller than ${fleet ? "3 MB" : "1 MB"}.`);
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error("File could not be read."));
            reader.readAsDataURL(file);
          });
          const payload = fleet
            ? {
                vehicleId: record.id,
                purpose: fields.get("purpose"),
                expiresAt: fields.get("expiresAt"),
                dataUrl,
              }
            : { vendorId: record.id, productId: fields.get("productId"), dataUrl };
          const response = await fetch(
            `/api/backend/${fleet ? "fleet/document" : "vendors/image"}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
              body: JSON.stringify(payload),
            },
          );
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
      <h3>{fleet ? "Upload a vehicle document" : "Upload a product image"}</h3>
      {fleet ? (
        <>
          <label>
            Document type
            <select name="purpose">
              <option value="REGISTRATION">Vehicle registration</option>
              <option value="INSURANCE">Insurance</option>
              <option value="ROADWORTHINESS">Roadworthiness</option>
            </select>
          </label>
          <label>
            Expiry date
            <input type="date" name="expiresAt" required />
          </label>
        </>
      ) : (
        <label>
          Menu product
          <select name="productId">
            {record.items.map((product: any) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {fleet ? "JPEG, PNG or PDF · maximum 3 MB" : "JPEG or PNG · maximum 1 MB"}
        <input
          name="file"
          type="file"
          accept={fleet ? "image/jpeg,image/png,application/pdf" : "image/jpeg,image/png"}
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>
        {busy
          ? "Uploading…"
          : fleet
            ? "Upload private document"
            : "Publish product image"}
      </button>
    </form>
  );
}
