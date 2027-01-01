import type { Category, Data, Entry, Item, Month } from "./types.ts";

export interface SheetInput {
  sheet: string;
  data: unknown[][];
}

const names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "August-2026" or "Jan-2027" to "2026-08" / "2027-01". */
export function sheetMonth(name: string) {
  const match = name.trim().match(/^([a-z]{3})[a-z]*[\s\-_]*(\d{4})$/i);
  const index = match ? names.indexOf(match[1].toLowerCase()) : -1;
  return index < 0 ? null : `${match![2]}-${String(index + 1).padStart(2, "0")}`;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";

function dayOf(v: unknown): number | null {
  if (v instanceof Date) return v.getUTCDate();
  if (typeof v === "number") return new Date(Date.UTC(1899, 11, 30) + v * 86_400_000).getUTCDate();
  return null;
}

/** Turns the monthly-tab workbook into app data. The tab name decides the month. */
export function parseWorkbook(sheets: SheetInput[]): Data {
  const tabs = sheets
    .map((s) => ({ ...s, month: sheetMonth(s.sheet) }))
    .filter((s): s is SheetInput & { month: string } => s.month !== null)
    .sort((a, b) => a.month.localeCompare(b.month));

  const months: Month[] = [];
  const entries: Entry[] = [];
  const latest = new Map<string, Entry>();
  const amounts = new Map<string, Set<number>>();
  const days = new Map<string, number>();

  for (const { month, data } of tabs) {
    const header = data.findIndex((r) => r.some((c) => text(c) === "Spends"));
    if (header < 0) continue;
    const col = (title: string) => data[header].findIndex((c) => text(c).toLowerCase() === title.toLowerCase());
    const at = {
      name: col("Spends"),
      amount: col("Amount"),
      category: col("Category"),
      status: col("Status"),
      mode: col("Mode of Payment"),
      channel: col("Payment Channel"),
      date: col("Date of Payment"),
    };

    let income: number | null = null;
    for (const row of data) {
      const i = row.findIndex((c) => text(c).toLowerCase() === "salary");
      if (i >= 0 && typeof row[i + 1] === "number") income = Math.round((row[i + 1] as number) * 100);
    }
    months.push({ id: month, income });

    const seen = new Map<string, number>();
    data.slice(header + 1).forEach((row, sort) => {
      const name = text(row[at.name]);
      if (!name) return;
      const base = slug(name);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const itemId = count > 1 ? `${base}-${count}` : base;

      const raw = row[at.amount];
      const amount = typeof raw === "number" ? Math.round(raw * 100) : null;
      const channel = text(row[at.channel]);
      const day = dayOf(row[at.date]);
      if (day) days.set(itemId, day);
      if (amount !== null) amounts.set(itemId, (amounts.get(itemId) ?? new Set()).add(amount));

      const entry: Entry = {
        id: `${itemId}:${month}`,
        itemId,
        month,
        name,
        amount,
        category: (text(row[at.category]).toLowerCase() === "investment" ? "investment" : "expense") as Category,
        mode: text(row[at.mode]).toLowerCase() === "auto" ? "auto" : "manual",
        channel: channel.toUpperCase() === "NA" ? "" : channel,
        dueDay: day,
        paid: text(row[at.status]).toLowerCase() === "done",
        paidOn: null,
        skipped: false,
        sort,
      };
      entries.push(entry);
      latest.set(itemId, entry);
    });
  }

  // Recurring items are the lines of the most recent tab.
  const last = months.at(-1)?.id;
  const items: Item[] = [...latest.values()]
    .filter((e) => e.month === last)
    .map((e) => ({
      id: e.itemId!,
      name: e.name,
      amount: e.amount ?? 0,
      category: e.category,
      mode: e.mode,
      channel: e.channel,
      dueDay: days.get(e.itemId!) ?? null,
      // Three or more different amounts means it is not a fixed bill.
      variable: (amounts.get(e.itemId!)?.size ?? 0) >= 3,
      active: true,
      sort: e.sort,
    }));

  return { items, entries, months };
}
