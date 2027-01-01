import type { Data, Entry, Item, Month } from "./types.ts";
import { dueDate } from "./format.ts";

const entryFor = (item: Item, month: string): Entry => ({
  id: `${item.id}:${month}`,
  itemId: item.id,
  month,
  name: item.name,
  amount: item.variable ? null : item.amount,
  category: item.category,
  mode: item.mode,
  channel: item.channel,
  dueDay: item.dueDay,
  paid: false,
  paidOn: null,
  skipped: false,
  sort: item.sort,
});

/** Creates a month from the active recurring items. Does nothing if it exists. */
export function startMonth(data: Data, id: string): Data {
  if (data.months.some((m) => m.id === id)) return data;
  const byId = [...data.months].sort((a, b) => a.id.localeCompare(b.id));
  const earlier = byId.filter((m) => m.id < id && m.income !== null).at(-1);
  const income = (earlier ?? byId.find((m) => m.income !== null))?.income ?? null;
  return {
    ...data,
    months: [...data.months, { id, income }],
    entries: [...data.entries, ...data.items.filter((i) => i.active).map((i) => entryFor(i, id))],
  };
}

/**
 * Saves a recurring item and carries the change into unpaid entries from
 * `from` onwards. Paid entries and earlier months are history and stay as is.
 */
export function saveItem(data: Data, item: Item, from: string): Data {
  const before = data.items.find((i) => i.id === item.id);
  const items = before ? data.items.map((i) => (i.id === item.id ? item : i)) : [...data.items, item];
  const open = (e: Entry) => e.itemId === item.id && !e.paid && e.month >= from;

  // A skipped month stays, so that resuming does not bring the payment back.
  if (!item.active) return { ...data, items, entries: data.entries.filter((e) => !open(e) || e.skipped) };

  let entries = data.entries.map((e) =>
    open(e)
      ? {
          ...e,
          name: item.name,
          category: item.category,
          mode: item.mode,
          channel: item.channel,
          dueDay: item.dueDay,
          sort: item.sort,
          amount: item.variable ? e.amount : item.amount,
        }
      : e,
  );
  if (!before || !before.active) {
    const missing = data.months
      .filter((m) => m.id >= from && !entries.some((e) => e.itemId === item.id && e.month === m.id))
      .map((m) => entryFor(item, m.id));
    entries = [...entries, ...missing];
  }
  return { ...data, items, entries };
}

export function deleteItem(data: Data, id: string, from: string): Data {
  return {
    ...data,
    items: data.items.filter((i) => i.id !== id),
    entries: data.entries.filter((e) => !(e.itemId === id && !e.paid && e.month >= from)),
  };
}

export function saveEntry(data: Data, entry: Entry): Data {
  const exists = data.entries.some((e) => e.id === entry.id);
  return {
    ...data,
    entries: exists ? data.entries.map((e) => (e.id === entry.id ? entry : e)) : [...data.entries, entry],
  };
}

export function setIncome(data: Data, id: string, income: number | null): Data {
  const month: Month = { id, income };
  return { ...data, months: [...data.months.filter((m) => m.id !== id), month] };
}

export function totals(entries: Entry[]) {
  const t = { planned: 0, paid: 0, pending: 0, expense: 0, investment: 0, missing: 0 };
  for (const e of entries) {
    if (e.skipped) continue;
    if (e.amount === null) {
      t.missing++;
      continue;
    }
    t.planned += e.amount;
    t[e.paid ? "paid" : "pending"] += e.amount;
    t[e.category] += e.amount;
  }
  return t;
}

export type Status = "paid" | "skipped" | "overdue" | "soon" | "pending";

export function status(e: Entry, today: string): Status {
  if (e.paid) return "paid";
  if (e.skipped) return "skipped";
  if (!e.dueDay) return "pending";
  const due = dueDate(e.month, e.dueDay);
  if (due < today) return "overdue";
  const days = (Date.parse(due) - Date.parse(today)) / 86_400_000;
  return days <= 5 ? "soon" : "pending";
}
