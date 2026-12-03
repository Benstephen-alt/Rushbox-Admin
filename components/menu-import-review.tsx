"use client";
import { ReadableFields, ReadableValue } from "./record-details-drawer";
import { useQuery } from "@tanstack/react-query";
import { readAdminResponse } from "../lib/api-response.mjs";

type Row = Record<string, any>;
export default function MenuImportReview({
  inspect,
}: {
  inspect: (record: Row) => void;
}) {
  const query = useQuery<Row>({
    queryKey: ["menu-import-review"],
    queryFn: async () =>
      readAdminResponse(await fetch("/api/backend/vendors/import-review")),
    refetchInterval: 30000,
  });
  if (query.isPending)
    return (
      <section className="panel">
        <p role="status">Checking restaurant imports…</p>
      </section>
    );
  if (query.error)
    return (
      <section className="panel">
        <p className="error" role="alert">
          {query.error.message}
        </p>
        <button className="secondary" onClick={() => query.refetch()}>
          Retry import review
        </button>
      </section>
    );
  const data = query.data!;
  if (!data.restaurantsDetected) return null;
  return (
    <section className="panel menu-import-review">
      <header>
        <div>
          <h2>Restaurant menu import review</h2>
          <p>{data.source} · Imported records remain draft until setup and approval.</p>
        </div>
      </header>
      <div className="financial-summary">
        {[
          ["Restaurants detected", data.restaurantsDetected],
          ["Restaurants imported", data.restaurantsImported],
          ["Categories", data.categoriesImported],
          ["Source menu items", data.productsImported],
          ["With images", data.productsWithImages],
          ["Awaiting images", data.productsWithoutImages],
          ["Unconfirmed prices", data.priceReview],
          ["Pending setup", data.pendingSetup],
        ].map(([label, value]) => (
          <article key={String(label)}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      {data.failedImports.length > 0 && (
        <div className="error" role="alert">
          <strong>Import conflicts / failures</strong>
          <ReadableValue field="Import conflicts" value={data.failedImports} />
        </div>
      )}
      {(data.imageSearchFailures?.length > 0 || data.imageErrors?.length > 0) && (
        <details className="financial-notice">
          <summary>
            Image sourcing / storage error report (
            {(data.imageSearchFailures?.length || 0) + (data.imageErrors?.length || 0)})
          </summary>
          <p>
            These items remain pending rather than receiving an unrelated photo.
            Successful imports are preserved.
          </p>
          {[...(data.imageSearchFailures || []), ...(data.imageErrors || [])].map(
            (item: Row, index: number) => (
              <p key={index}>
                {item.restaurant} · {item.name || item.product} ·{" "}
                {item.reason || item.error}
              </p>
            ),
          )}
        </details>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Restaurant</th>
              <th>Products / categories</th>
              <th>Setup & review</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.restaurants
              .filter(
                (vendor: Row) =>
                  vendor.importSource?.catalogue === "rushbox-restaurant-menus",
              )
              .map((vendor: Row) => (
                <tr key={vendor.id}>
                  <td>
                    <strong>{vendor.name}</strong>
                    <br />
                    <span
                      className={`badge ${vendor.status === "PUBLISHED" ? "green" : "amber"}`}
                    >
                      {vendor.status === "PUBLISHED"
                        ? "Published"
                        : "Draft / Pending setup"}
                    </span>
                  </td>
                  <td>
                    {vendor.items.length} products · {vendor.menuCategories.length}{" "}
                    categories
                  </td>
                  <td>
                    {[
                      !vendor.profileImageId && "Logo",
                      !vendor.address && "Address",
                      !vendor.location && "GPS",
                      vendor.identityReview && "Identity",
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Setup complete"}
                    <details>
                      <summary>Review source notes & products</summary>
                      {(vendor.sourceNotes || []).map((note: string, index: number) => (
                        <p key={index}>{note}</p>
                      ))}
                      {vendor.items.map((item: Row) => (
                        <p key={item.id}>
                          <strong>{item.name}</strong> · {item.category} ·{" "}
                          {item.importSource?.priceText || item.price}
                          <br />
                          {item.reviewReasons?.join(" · ")}
                          {!item.imageId && " · Image pending"}
                        </p>
                      ))}
                    </details>
                  </td>
                  <td>
                    <button className="secondary" onClick={() => inspect(vendor)}>
                      Review setup & menu
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
