"use client";
import { useAdminAccess } from "./admin-access";
import { useEffect, useState } from "react";

type Row = Record<string, any>;
async function readImage(file: File | null) {
  if (!file?.size) return undefined;
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 1000000)
    throw new Error("Choose a JPEG or PNG image smaller than 1 MB.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read image."));
    reader.readAsDataURL(file);
  });
}
function ImageField({
  name,
  label,
  required = false,
}: {
  name: string;
  label: string;
  required?: boolean;
}) {
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  return (
    <label>
      {label}
      <input
        name={name}
        type="file"
        accept="image/jpeg,image/png"
        required={required}
        onChange={async (event) => {
          setError("");
          try {
            setPreview((await readImage(event.target.files?.[0] || null)) || "");
          } catch (failure) {
            event.target.value = "";
            setPreview("");
            setError((failure as Error).message);
          }
        }}
      />
      <small>JPEG or PNG · maximum 1 MB. Select another file to replace.</small>
      {preview && (
        <img
          src={preview}
          alt="Selected image preview"
          style={{ width: 120, height: 100, objectFit: "cover", borderRadius: 14 }}
        />
      )}
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </label>
  );
}
export default function RestaurantManager({
  record,
  csrf,
  done,
}: {
  record?: Row;
  csrf: string;
  done: () => void;
}) {
  const { can, canAction } = useAdminAccess();
  const [open, setOpen] = useState(!record);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [productId, setProductId] = useState("");
  const product = (Array.isArray(record?.items) ? record.items : []).find(
    (item: Row) => item.id === productId,
  );
  const [options, setOptions] = useState<Row[]>([]);
  useEffect(() => setOptions(product?.variations || []), [productId]);
  async function submit(
    event: React.FormEvent<HTMLFormElement>,
    endpoint: string,
    convert: (form: FormData) => Promise<Row> | Row,
  ) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = await convert(new FormData(event.currentTarget));
      const response = await fetch(`/api/backend/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save.");
      done();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const field = (
    name: string,
    label: string,
    value?: any,
    type = "text",
    required = true,
  ) => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        step={type === "number" ? "any" : undefined}
        required={required}
        maxLength={name === "description" ? 2000 : 300}
      />
    </label>
  );
  if (
    !canAction("vendors/save") &&
    !canAction("vendors/product") &&
    !canAction("vendors/promotion")
  )
    return null;
  return (
    <div className="admin-actions restaurant-manager">
      {record && !record.profileImageId && (
        <p className="error" role="status">
          Profile picture missing. Upload one before publishing restaurant changes.
        </p>
      )}
      <button onClick={() => setOpen(!open)}>
        {record ? "Edit restaurant & menu" : "Add Restaurant"}
      </button>
      {open && (
        <>
          {canAction("vendors/save") && (
            <form
              className="action-form"
              onSubmit={(event) =>
                submit(event, "vendors/save", async (form) => {
                  const profileImage = await readImage(form.get("profileImage") as File);
                  if (
                    !record?.profileImageId &&
                    !profileImage &&
                    (!record?.importSource || form.get("status") === "PUBLISHED")
                  )
                    throw new Error(
                      "Please upload a restaurant profile picture to continue.",
                    );
                  const body: Row = {
                    id: record?.id,
                    name: form.get("name"),
                    category: form.get("category"),
                    address: form.get("address"),
                    description: form.get("description"),
                    contactPhone: form.get("contactPhone"),
                    ownerUserId: form.get("ownerUserId"),
                    contactEmail: form.get("contactEmail"),
                    active: form.get("active") === "ACTIVE",
                    eta: form.get("eta") === "" ? null : Number(form.get("eta")),
                    ...(record?.importSource
                      ? {
                          status: form.get("status"),
                          identityConfirmed: form.get("identityConfirmed") === "on",
                        }
                      : {}),
                    ...(form.get("commissionRate") !== ""
                      ? { commissionRate: Number(form.get("commissionRate")) }
                      : {}),
                    profileImage,
                    coverImage: await readImage(form.get("coverImage") as File),
                    hours: {
                      enabled: form.get("scheduled") === "SCHEDULED",
                      open: form.get("open"),
                      close: form.get("close"),
                      days: String(form.get("days")).split(",").map(Number),
                    },
                    deliveryPricing: Object.fromEntries(
                      ["base", "perKm", "service"]
                        .filter((key) => form.get(key) !== "")
                        .map((key) => [key, Number(form.get(key))]),
                    ),
                  };
                  if (form.get("latitude") !== "" && form.get("longitude") !== "")
                    body.location = {
                      latitude: Number(form.get("latitude")),
                      longitude: Number(form.get("longitude")),
                    };
                  return body;
                })
              }
            >
              <h3>{record ? "Restaurant details" : "Add Restaurant"}</h3>
              <p>
                Profile picture is required. Cover image is optional. JPEG or PNG, maximum
                1 MB each.
              </p>
              <fieldset className="form-section">
                <legend>Profile & cover images</legend>
                {record?.profileImageId && (
                  <img
                    alt="Current restaurant profile"
                    src={`/api/backend/catalog-images/${record.profileImageId}`}
                    style={{
                      width: 80,
                      height: 80,
                      objectFit: "cover",
                      borderRadius: 40,
                    }}
                  />
                )}
                <ImageField
                  name="profileImage"
                  label="Restaurant profile picture"
                  required={!record?.profileImageId && !record?.importSource}
                />
                <ImageField name="coverImage" label="Cover image (optional)" />
              </fieldset>
              <fieldset className="form-section">
                <legend>Restaurant identity</legend>
                {field("name", "Restaurant name", record?.name)}
                {field("category", "Cuisine category", record?.category)}
                {field("description", "Description", record?.description, "text", false)}
              </fieldset>
              <fieldset className="form-section">
                <legend>Address & location</legend>
                {field(
                  "address",
                  "Address",
                  record?.address,
                  "text",
                  !record?.importSource,
                )}
                {field(
                  "ownerUserId",
                  "Partner account user ID (must have verified phone)",
                  record?.ownerUserId,
                  "text",
                  false,
                )}
                {field(
                  "latitude",
                  "Latitude",
                  record?.location?.latitude,
                  "number",
                  false,
                )}
                {field(
                  "longitude",
                  "Longitude",
                  record?.location?.longitude,
                  "number",
                  false,
                )}
              </fieldset>
              <fieldset className="form-section">
                <legend>Contact details</legend>
                {field(
                  "contactPhone",
                  "Contact phone",
                  record?.contactPhone,
                  "tel",
                  false,
                )}
                {field(
                  "contactEmail",
                  "Contact email",
                  record?.contactEmail,
                  "email",
                  false,
                )}
              </fieldset>
              <fieldset className="form-section">
                <legend>Operational settings</legend>
                {record?.importSource && (
                  <>
                    <label>
                      Publication status
                      <select name="status" defaultValue={record.status || "DRAFT"}>
                        <option value="DRAFT">Draft / Pending setup</option>
                        {can("restaurants.approve") && (
                          <option value="PUBLISHED">Approve & publish restaurant</option>
                        )}
                      </select>
                    </label>
                    <p className="form-note">
                      Publication requires a logo, address, GPS coordinates, confirmed
                      identity and at least one confirmed menu item.
                    </p>
                    {record.identityReview && (
                      <label className="checkbox-field">
                        <input type="checkbox" name="identityConfirmed" />I have confirmed
                        and corrected this restaurant's identity.
                      </label>
                    )}
                  </>
                )}
                {field(
                  "eta",
                  "Preparation minutes (not delivery ETA)",
                  record?.eta ?? 30,
                  "number",
                )}
                <label>
                  Status
                  <select
                    name="active"
                    defaultValue={
                      record?.importSource && record.status !== "PUBLISHED"
                        ? "ACTIVE"
                        : record?.active === false
                          ? "INACTIVE"
                          : "ACTIVE"
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>
                <label>
                  Operating hours
                  <select
                    name="scheduled"
                    defaultValue={record?.hours?.enabled ? "SCHEDULED" : "ALWAYS_OPEN"}
                  >
                    <option value="ALWAYS_OPEN">Always open</option>
                    <option value="SCHEDULED">Scheduled hours</option>
                  </select>
                </label>
                {field(
                  "open",
                  "Opens (Lagos time)",
                  record?.hours?.open ?? "08:00",
                  "time",
                )}
                {field(
                  "close",
                  "Closes (Lagos time)",
                  record?.hours?.close ?? "22:00",
                  "time",
                )}
                {field(
                  "days",
                  "Open days: 0=Sun through 6=Sat",
                  (record?.hours?.days ?? [0, 1, 2, 3, 4, 5, 6]).join(","),
                )}
              </fieldset>
              <fieldset className="form-section">
                <legend>Commission & delivery pricing</legend>
                {field(
                  "commissionRate",
                  "Independent restaurant commission (0–0.5)",
                  record?.commissionRate ?? (record?.importSource ? "" : 0),
                  "number",
                  !record?.importSource,
                )}
                {["base", "perKm", "service"].map((name) => (
                  <div key={name}>
                    {field(
                      name,
                      `Delivery ${name} (NGN; blank uses platform rate)`,
                      record?.deliveryPricing?.[name],
                      "number",
                      false,
                    )}
                  </div>
                ))}
              </fieldset>
              <button className="primary" disabled={busy}>
                {busy ? "Saving…" : "Save restaurant"}
              </button>
            </form>
          )}
          {record && canAction("vendors/product") && (
            <form
              className="action-form"
              onSubmit={(event) =>
                submit(event, "vendors/product", (form) => ({
                  vendorId: record.id,
                  id: productId || undefined,
                  name: form.get("name"),
                  description: form.get("description"),
                  category: form.get("category"),
                  price: form.get("price") === "" ? null : Number(form.get("price")),
                  variations: options.map((option, index) => ({
                    id: option.id,
                    label: String(form.get(`option-label-${index}`)),
                    price: Number(form.get(`option-price-${index}`)),
                    available: option.available !== false,
                  })),
                  confirmSource: form.get("confirmSource") === "on",
                  available: form.get("available") === "AVAILABLE",
                }))
              }
            >
              <h3>Menu categories & food items</h3>
              <label>
                Food item
                <select
                  aria-label="Food item"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                >
                  <option value="">Add new food item</option>
                  {(Array.isArray(record.items) ? record.items : []).map((item: Row) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <div key={productId}>
                {field("name", "Food name", product?.name)}
                {field("category", "Menu category", product?.category, "text", false)}
                {field(
                  "description",
                  "Food description",
                  product?.description,
                  "text",
                  false,
                )}
                {field(
                  "price",
                  "Price (whole NGN; blank if pending or using portions)",
                  product?.price,
                  "number",
                  false,
                )}
                {product?.importSource && (
                  <div className="financial-notice">
                    <p>
                      Source page {product.importSource.page}:{" "}
                      {product.importSource.priceText}
                    </p>
                    <p>{(product.reviewReasons || []).join(" · ")}</p>
                    <label className="checkbox-field">
                      <input type="checkbox" name="confirmSource" />I have confirmed the
                      product name, price and portion choices.
                    </label>
                  </div>
                )}
                <fieldset>
                  <legend>Selectable portion variations</legend>
                  {options.map((option, index) => (
                    <div className="settings-grid" key={option.id || index}>
                      <label>
                        Portion label
                        <input
                          name={`option-label-${index}`}
                          defaultValue={option.label}
                          required
                          maxLength={80}
                        />
                      </label>
                      <label>
                        Price (whole NGN)
                        <input
                          name={`option-price-${index}`}
                          type="number"
                          min="0"
                          max="1000000"
                          step="1"
                          defaultValue={option.price}
                          required
                        />
                      </label>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          setOptions((current) =>
                            current.filter((_, position) => position !== index),
                          )
                        }
                      >
                        Remove option
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      setOptions((current) => [...current, { label: "", price: "" }])
                    }
                  >
                    Add portion option
                  </button>
                </fieldset>
                <label>
                  Availability
                  <select
                    name="available"
                    defaultValue={
                      product?.available === false ? "UNAVAILABLE" : "AVAILABLE"
                    }
                  >
                    <option value="AVAILABLE">Available</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </label>
              </div>
              <button className="primary" disabled={busy}>
                Save food item
              </button>
              {product && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        "Archive this menu item? Existing order history will be preserved.",
                      )
                    )
                      return;
                    setBusy(true);
                    try {
                      const response = await fetch(
                        "/api/backend/vendors/product-archive",
                        {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            "X-CSRF-Token": csrf,
                          },
                          body: JSON.stringify({ vendorId: record.id, id: product.id }),
                        },
                      );
                      const value = await response.json();
                      if (!response.ok) throw new Error(value.error);
                      done();
                    } catch (failure) {
                      setError((failure as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Archive selected item
                </button>
              )}
              <p>Upload food photos using the image uploader below.</p>
            </form>
          )}
          {canAction("vendors/promotion") && (
            <form
              className="action-form"
              onSubmit={(event) =>
                submit(event, "vendors/promotion", async (form) => ({
                  title: form.get("title"),
                  subtitle: form.get("subtitle"),
                  enabled: form.get("enabled") === "SHOW",
                  image: await readImage(form.get("image") as File),
                }))
              }
            >
              <h3>Customer food promotion</h3>
              {field("title", "Banner heading")}
              {field("subtitle", "Banner subtitle", undefined, "text", false)}
              <ImageField name="image" label="Promotional image (optional)" />
              <label>
                Visibility
                <select name="enabled">
                  <option value="SHOW">Show to customers</option>
                  <option value="HIDE">Hide from customers</option>
                </select>
              </label>
              <button className="primary" disabled={busy}>
                Save promotion
              </button>
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
