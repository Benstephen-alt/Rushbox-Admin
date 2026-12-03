"use client";
import { useState } from "react";

export default function RecordReference({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!value || value.length <= 22) return <span>{value || "—"}</span>;
  return (
    <span className="reference-control">
      <button
        type="button"
        className="copy-id"
        title={value}
        aria-label={`Copy reference ${value}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setFailed(false);
          } catch {
            setFailed(true);
          }
        }}
      >
        {copied ? "Copied" : `${value.slice(0, 10)}…${value.slice(-6)}`}
      </button>
      <span className="sr-only" role="status">
        {copied ? "Full reference copied" : ""}
      </span>
      <details>
        <summary>Full reference</summary>
        <code>{value}</code>
      </details>
      {failed && <small>Select the full reference to copy it.</small>}
    </span>
  );
}
