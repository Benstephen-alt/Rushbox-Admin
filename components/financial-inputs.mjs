// UI unit conversion only. Backend monetary formulas remain authoritative.
export function displayHundredths(value) {
  if (value === null || value === undefined || value === "") return "";
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Invalid stored financial value");
  const amount = BigInt(value);
  return String(amount / 100n) + "." + String(amount % 100n).padStart(2, "0");
}
export function parseHundredths(value, nullable = false) {
  const text = String(value ?? "").trim();
  if (nullable && !text) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text))
    throw new Error("Enter a positive amount with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (amount > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Amount exceeds the supported limit.");
  return Number(amount);
}
