export const currencies = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];

export function money(paise: number, currency = "INR") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

/** "1,88,000" or "825.50" to paise. Returns null for blank or invalid input. */
export function toPaise(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, "");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addMonths(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(month: string, style: "long" | "short" = "long") {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", {
    month: style,
    year: style === "long" ? "numeric" : "2-digit",
  });
}

/** Due date for a day-of-month, clamped so day 31 works in short months. */
export function dueDate(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${pad(Math.min(day, new Date(y, m, 0).getDate()))}`;
}
