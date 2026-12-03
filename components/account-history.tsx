"use client";
import { humanStatus, moneyText } from "../lib/detail-formatters.mjs";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
export default function AccountHistory({
  resource,
  record,
}: {
  resource: "customers" | "partners";
  record: Record<string, any>;
}) {
  const [page, setPage] = useState(1);
  const id = record.userId || record.id;
  const query = useQuery({
    queryKey: ["account-history", resource, id, page],
    queryFn: async () => {
      const response = await fetch(`/api/backend/${resource}/${id}/history?page=${page}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    retry: false,
  });
  return (
    <section className="action-form">
      <h3>Booking history</h3>
      {query.isPending && <p className="form-note">Loading history…</p>}
      {query.error && <p className="error">{query.error.message}</p>}
      {query.data && (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Value (NGN)</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {query.data.rows.map((job: any) => (
                  <tr key={job.id}>
                    <td title={job.id}>{humanStatus(job.type)}</td>
                    <td>{humanStatus(job.status)}</td>
                    <td>{moneyText(job.amount)}</td>
                    <td>{humanStatus(job.paymentStatus)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!query.data.rows.length && (
              <p className="form-note">No booking history yet.</p>
            )}
          </div>
          <footer className="pagination">
            <span>
              {query.data.total} {query.data.total === 1 ? "record" : "records"} · page{" "}
              {page}
            </span>
            <div>
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <button
                disabled={page * query.data.size >= query.data.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          </footer>
        </>
      )}
    </section>
  );
}
