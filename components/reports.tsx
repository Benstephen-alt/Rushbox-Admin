"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ReportExport } from "./search-and-reports";

function ReportTable({
  rows,
  columns,
}: {
  rows: Record<string, any>[];
  columns: string[];
}) {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const filtered = rows.filter(
    (row) => !query || JSON.stringify(row).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <label className="search report-search">
        <input
          aria-label="Search report rows"
          placeholder="Search report…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
      </label>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column.replace(/([A-Z])/g, " $1")}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(page * 20, page * 20 + 20).map((row, index) => (
              <tr key={row.id || index}>
                {columns.map((column) => (
                  <td key={column}>
                    {row[column] === null || row[column] === undefined
                      ? "Not recorded"
                      : typeof row[column] === "number"
                        ? row[column].toLocaleString()
                        : String(row[column]).replaceAll("_", " ")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="empty">No records for this period.</p>}
      </div>
      {filtered.length > 20 && (
        <footer className="pagination">
          <span>
            Page {page + 1} · {filtered.length} rows
          </span>
          <div>
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button
              disabled={(page + 1) * 20 >= filtered.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </footer>
      )}
    </>
  );
}
export default function ReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useQuery({
    queryKey: ["analytics", from, to],
    queryFn: async () => {
      const values = new URLSearchParams({
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      });
      const response = await fetch(`/api/backend/analytics?${values}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    retry: false,
  });
  const data = query.data;
  const sections = data
    ? [
        {
          title: "Service performance",
          resource: "service-performance",
          rows: data.serviceRows,
          columns: [
            "service",
            "requests",
            "completed",
            "cancelled",
            "active",
            "averageFulfilmentMinutes",
            "timingSamples",
          ],
        },
        ...(data.partnerRows
          ? [
              {
                title: "Partner acceptance & fulfilment",
                resource: "partner-performance",
                rows: data.partnerRows,
                columns: [
                  "name",
                  "category",
                  "offered",
                  "accepted",
                  "acceptancePercent",
                  "completed",
                ],
              },
            ]
          : []),
        ...(data.revenueRows
          ? [
              {
                title: "Revenue by service (NGN)",
                resource: "revenue-breakdown",
                rows: data.revenueRows,
                columns: ["service", "fulfilledValue", "accruedRevenue"],
              },
            ]
          : []),
        ...(data.fleetRows
          ? [
              {
                title: "Company fleet performance (NGN)",
                resource: "fleet-performance",
                rows: data.fleetRows,
                columns: [
                  "company",
                  "completed",
                  "accruedRevenue",
                  "postedVehicleCosts",
                  "fixedCompensation",
                  "jobCompensation",
                ],
              },
            ]
          : []),
        ...(data.customerRows
          ? [
              {
                title: "Customer activity",
                resource: "customer-activity",
                rows: data.customerRows,
                columns: ["id", "name", "requests", "completed", "cancelled"],
              },
            ]
          : []),
      ]
    : [];
  return (
    <div className="reports-page">
      <section className="panel">
        <header>
          <div>
            <h2>Reporting period</h2>
            <p>
              Amounts reconcile to immutable ledger records. Accrued revenue and collected
              money are reported separately.
            </p>
          </div>
          <div className="report-export">
            <label>
              From{" "}
              <input
                type="date"
                aria-label="Analytics start date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label>
              To{" "}
              <input
                type="date"
                aria-label="Analytics end date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </label>
          </div>
        </header>
      </section>
      {query.isPending && <p className="form-note">Loading backend reports…</p>}
      {query.error && <p className="error">{query.error.message}</p>}
      {data?.financialSummary && (
        <section className="panel">
          <header>
            <div>
              <h2>Financial position</h2>
              <p>
                Wallet and cash balances are as of the end date. Refunds use the selected
                period.
              </p>
            </div>
          </header>
          <div className="financial-summary">
            {Object.entries(data.financialSummary).map(([key, value]) => (
              <article key={key}>
                <span>{key.replace(/([A-Z])/g, " $1")}</span>
                <strong>
                  {value === null
                    ? "Provider not connected"
                    : "₦" + Number(value).toLocaleString()}
                </strong>
              </article>
            ))}
          </div>
        </section>
      )}
      {data?.revenueRows && (
        <section className="panel">
          <header>
            <div>
              <h2>Accrued revenue by service</h2>
              <p>
                Confirmed service contracts; this chart does not assert that cash was
                collected.
              </p>
            </div>
          </header>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenueRows}>
                <CartesianGrid strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="service" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value) => "₦" + Number(value).toLocaleString()} />
                <Bar
                  name="Accrued platform revenue"
                  dataKey="accruedRevenue"
                  fill="#ff7b20"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      {sections.map((section) => (
        <section className="panel" key={section.resource}>
          <header>
            <h2>{section.title}</h2>
            <ReportExport resource={section.resource} fromDate={from} toDate={to} />
          </header>
          <ReportTable rows={section.rows} columns={section.columns} />
        </section>
      ))}
      <p className="form-note">
        Timing and acceptance rates use recorded events only. Legacy records without
        verified financial terms remain unreconciled. Exports exclude undated records when
        a date filter is applied.
      </p>
    </div>
  );
}
