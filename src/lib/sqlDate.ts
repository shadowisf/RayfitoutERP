import { escape } from "mysql2";

// A few dashboard routes put the date filter straight into the SQL text.
// Only accept a plain date (optionally with a time), then escape it, so a
// request can't close the quote and add its own SQL.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/;

export function sqlDate(value: unknown): string {
  const text = String(value);
  if (!DATE_PATTERN.test(text)) {
    throw new Error("Invalid date filter");
  }
  return escape(text);
}
