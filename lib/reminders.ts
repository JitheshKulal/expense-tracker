import type { Data, Entry, Item } from "./types.ts";
import { addMonths, dueDate, money } from "./format.ts";
import { startMonth } from "./logic.ts";

export const LEAD_DAYS = 3;

/** What the reminder database function returns: no income, only entries still to pay. */
export interface ReminderData {
  items: Item[];
  entries: Entry[];
  months: string[];
}

export interface Reminder {
  name: string;
  amount: number | null;
  due: string; // YYYY-MM-DD
  days: number; // negative = overdue
  auto: boolean;
}

export function reminders(source: ReminderData, today: string) {
  let data: Data = {
    items: source.items,
    entries: source.entries,
    months: source.months.map((id) => ({ id, income: null })),
  };
  // The app only creates a month when opened, so fill in this one and the next here.
  const month = today.slice(0, 7);
  data = startMonth(startMonth(data, month), addMonths(month, 1));

  const list: Reminder[] = [];
  for (const e of data.entries) {
    if (e.paid || e.skipped || !e.dueDay) continue;
    const due = dueDate(e.month, e.dueDay);
    const days = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
    if (days <= LEAD_DAYS) list.push({ name: e.name, amount: e.amount, due, days, auto: e.mode === "auto" });
  }
  return list.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

/** Email 3 days ahead, on the day, and daily while something is overdue. */
export const shouldSend = (list: Reminder[]) => list.some((r) => r.days <= 0 || r.days === LEAD_DAYS);

const when = ({ days }: Reminder) =>
  days < 0 ? `${-days} day${days === -1 ? "" : "s"} overdue` : days === 0 ? "due today" : `due in ${days} day${days === 1 ? "" : "s"}`;

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const line = (r: Reminder) =>
  [r.name, r.amount === null ? "amount not entered" : money(r.amount), `${dayLabel(r.due)} (${when(r)})`, r.auto ? "auto-debit" : ""]
    .filter(Boolean)
    .join(" · ");

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function email(list: Reminder[], appUrl: string) {
  const overdue = list.filter((r) => r.days < 0).length;
  const total = list.reduce((sum, r) => sum + (r.amount ?? 0), 0);
  const subject = `${list.length} payment${list.length === 1 ? "" : "s"} to check, ${money(total)}${overdue ? ` (${overdue} overdue)` : ""}`;
  const footer = "Mark items paid in the app to stop their reminders.";
  const text = [...list.map(line), "", footer, appUrl].join("\n");
  const html = `<ul>${list.map((r) => `<li>${escape(line(r))}</li>`).join("")}</ul><p>${footer}</p>${
    appUrl ? `<p><a href="${escape(appUrl)}">Open Expense Tracker</a></p>` : ""
  }`;
  return { subject, text, html };
}
