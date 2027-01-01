export type Category = "expense" | "investment";
export type Mode = "auto" | "manual";

/** A recurring line: the template each new month is built from. */
export interface Item {
  id: string;
  name: string;
  /** Money is always integer paise, to avoid float rounding. */
  amount: number;
  category: Category;
  mode: Mode;
  channel: string;
  dueDay: number | null;
  /** Amount changes every month (card bills), so new months ask for it. */
  variable: boolean;
  active: boolean;
  sort: number;
}

export interface Entry {
  id: string;
  itemId: string | null;
  month: string; // YYYY-MM
  name: string;
  amount: number | null; // null = not entered yet
  category: Category;
  mode: Mode;
  channel: string;
  dueDay: number | null;
  paid: boolean;
  paidOn: string | null; // YYYY-MM-DD
  /** Not being paid this month: left out of totals and reminders. */
  skipped: boolean;
  sort: number;
}

export interface Month {
  id: string; // YYYY-MM
  income: number | null;
}

export interface Data {
  items: Item[];
  entries: Entry[];
  months: Month[];
}

export const emptyData: Data = { items: [], entries: [], months: [] };
