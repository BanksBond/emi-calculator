/**
 * Formatting helpers for showing and entering rupee amounts with Indian digit grouping
 * (lakh and crore: `1,00,00,000` rather than `10,000,000`).
 *
 * @module
 */

/** Shared INR currency formatter, always with 2 decimal places. Created once because building one is costly. */
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an amount as Indian rupees for display.
 *
 * @param n - Amount in rupees.
 * @returns The amount with the ₹ symbol, Indian grouping and 2 decimals.
 *
 * @example
 * formatINR(1316050.034); // "₹13,16,050.03"
 */
export const formatINR = (n: number) => inr.format(n);

/**
 * Adds Indian digit grouping to raw number text, for antd `InputNumber`'s `formatter`.
 *
 * Unlike {@link formatINR}, this keeps the decimal part exactly as typed, including a
 * trailing `.`, so it doesn't fight the user's typing.
 *
 * @param value - Raw value from the input. May be empty while the user is typing.
 * @returns The grouped text, or `""` for an empty value.
 *
 * @example
 * groupIndian(1000000);      // "10,00,000"
 * groupIndian("12345678.5"); // "1,23,45,678.5"
 */
export function groupIndian(value: string | number | undefined): string {
  if (value === undefined || value === "") return "";
  const [int, dec] = String(value).split(".");
  const grouped = int.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

/**
 * Removes `₹`, commas and whitespace from input text so it can be parsed as a number.
 * Used as the reverse of {@link groupIndian} in antd `InputNumber`'s `parser`.
 *
 * @param value - Displayed input text.
 * @returns The bare numeric string, e.g. `"₹ 10,00,000"` gives `"1000000"`.
 */
export const parseNumber = (value: string | undefined) => (value ?? "").replace(/[₹,\s]/g, "");
