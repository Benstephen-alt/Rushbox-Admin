import test from "node:test";
import assert from "node:assert/strict";
import { displayHundredths, parseHundredths } from "../components/financial-inputs.mjs";

test("financial UI amounts preserve every kobo through naira/percentage round trips", () => {
  for (const value of [0, 1, 10, 99, 100, 125, 123456789, Number.MAX_SAFE_INTEGER]) {
    assert.equal(parseHundredths(displayHundredths(value)), value);
  }
  assert.equal(parseHundredths("0.29"), 29);
  assert.equal(parseHundredths("12.35"), 1235);
  assert.equal(parseHundredths("", true), null);
  assert.equal(displayHundredths(null), "");
});

test("financial UI rejects rounding, exponent notation, negative and unsafe values", () => {
  for (const value of [
    "0.001",
    "1e3",
    "-1",
    "NaN",
    "Infinity",
    "",
    "1,000",
    "90071992547409.92",
  ]) {
    assert.throws(() => parseHundredths(value));
  }
  assert.throws(() => displayHundredths(1.5));
  assert.equal(parseHundredths("90071992547409.91"), Number.MAX_SAFE_INTEGER);
});
