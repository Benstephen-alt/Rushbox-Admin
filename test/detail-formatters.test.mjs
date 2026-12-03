import test from "node:test";
import assert from "node:assert/strict";
import {
  moneyText,
  scalarText,
  dateText,
  humanStatus,
  phoneText,
  structured,
  sensitiveKey,
  labelFor,
} from "../lib/detail-formatters.mjs";
test("Exact financial presentation preserves kobo and decimal prices", () => {
  assert.equal(moneyText(123456, true), "₦1,234.56");
  assert.equal(moneyText(-1, true), "-₦0.01");
  assert.equal(moneyText("9007199254740993001", true), "₦90,071,992,547,409,930.01");
  assert.equal(moneyText("4500.125"), "₦4,500.125");
  assert.equal(scalarText("rateBps", 125), "1.25%");
  assert.equal(scalarText("commissionRate", 0.15), "15%");
  assert.equal(moneyText(NaN), "Not available");
});
test("Business statuses, phones, dates and missing values", () => {
  assert.equal(humanStatus("INDEPENDENT_PARTNER"), "Independent partner");
  assert.equal(humanStatus("TAXI_DRIVER"), "Taxi driver");
  assert.equal(scalarText("active", false), "No");
  assert.equal(scalarText("name", null), "Not provided");
  assert.equal(phoneText("08133533306"), "+234 813 353 3306");
  assert.match(
    dateText("2026-11-09T23:30:00Z"),
    /10 November 2026.*0:30|10 November 2026.*12:30/,
  );
  assert.equal(dateText("bad-date"), "Not available");
});
test("Structured strings parse safely and malformed information is identified", () => {
  assert.deepEqual(structured('{"name":"Menu"}').value, { name: "Menu" });
  assert.equal(structured("[broken").malformed, true);
  assert.equal(structured("Regular notes").value, "Regular notes");
});
test("Sensitive fields stay protected and empty technical values are readable", () => {
  for (const key of ["livekit_api_secret", "password", "accessToken", "sessionCookie"])
    assert.ok(sensitiveKey(key));
  assert.equal(scalarText("apiKey", "never"), "Protected information");
  assert.equal(scalarText("nin", "12345678901"), "•••• 8901");
  for (const value of [null, undefined, "", "null", "undefined", "[object Object]"])
    assert.equal(scalarText("notes", value), "Not provided");
});

test("timestamp maps keyed by status read as words and West Africa Time", () => {
  assert.equal(labelFor("SEARCHING_DRIVER"), "Searching Driver");
  assert.equal(labelFor("createdAt"), "Created");
  assert.equal(
    scalarText("SEARCHING_DRIVER", "2026-11-29T21:14:35.708Z"),
    "29 November 2026 at 10:14 pm",
  );
});
