"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
export function GlobalSearch({ navigate }: { navigate: (module: string) => void }) {
  const [query, setQuery] = useState("");
  const result = useQuery({
    queryKey: ["global-search", query],
    enabled: query.trim().length >= 2,
    queryFn: async () => {
      const response = await fetch(`/api/backend/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    retry: false,
  });
  return (
    <div className="global-search">
      <label className="search">
        <Search size={16} />
        <input
          aria-label="Search across workspace"
          placeholder="Search workspace…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {query.length >= 2 && (
        <div className="search-results">
          {result.isPending && <p>Searching…</p>}
          {result.error && <p>{result.error.message}</p>}
          {result.data?.rows.map((row: any) => (
            <button
              key={`${row.resource}-${row.id}`}
              onClick={() => {
                navigate(row.resource);
                setQuery("");
              }}
            >
              <strong>{row.name}</strong>
              <small>
                {row.resource} · {row.status || "Record"}
              </small>
            </button>
          ))}
          {result.data && !result.data.rows.length && (
            <p>No matching records in your authorized modules.</p>
          )}
        </div>
      )}
    </div>
  );
}
export function ReportExport({
  resource,
  fromDate,
  toDate,
}: {
  resource: string;
  fromDate?: string;
  toDate?: string;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  if (
    ![
      "ledger",
      "rides",
      "packages",
      "orders",
      "customers",
      "partners",
      "wallets",
      "settlements",
      "vendor-settlements",
      "service-performance",
      "partner-performance",
      "revenue-breakdown",
      "fleet-performance",
      "customer-activity",
    ].includes(resource)
  )
    return null;
  const snapshot = ["wallets", "vendor-settlements"].includes(resource);
  const effectiveFrom = snapshot ? "" : (fromDate ?? from);
  const effectiveTo = snapshot ? "" : (toDate ?? to);
  const query = new URLSearchParams({
    resource,
    ...(effectiveFrom ? { from: effectiveFrom } : {}),
    ...(effectiveTo ? { to: effectiveTo } : {}),
  });
  return (
    <div className="report-export">
      {!snapshot && fromDate === undefined && (
        <>
          <label>
            From{" "}
            <input
              aria-label="Report start date"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            To{" "}
            <input
              aria-label="Report end date"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </>
      )}
      <a className="secondary" href={`/api/backend/reports?${query}&format=csv`}>
        Export CSV
      </a>
      <a className="secondary" href={`/api/backend/reports?${query}&format=xlsx`}>
        Export Excel
      </a>
    </div>
  );
}
