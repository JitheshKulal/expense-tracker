import { createClient } from "@supabase/supabase-js";
import { emptyData, type Data } from "./types.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;

export interface Storage {
  load(): Promise<Data>;
  save(prev: Data, next: Data): Promise<void>;
}

const LOCAL_KEY = "expense-tracker:data:v1";

export const localStore: Storage = {
  async load() {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Data) : emptyData;
  },
  async save(_prev, next) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  },
};

type Row = Record<string, unknown>;
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const rename = (row: object, fn: (s: string) => string) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [fn(k), v]));

async function loadTable(table: keyof Data) {
  const rows: Row[] = [];
  // Supabase returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select("*").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const { user_id: _, ...row } of data as Row[]) rows.push(rename(row, camel));
    if (data.length < 1000) return rows;
  }
}

async function saveTable(table: keyof Data, userId: string, prev: { id: string }[], next: { id: string }[]) {
  const old = new Map(prev.map((r) => [r.id, r]));
  const added: Row[] = [];
  const changed: Row[] = [];
  for (const row of next) {
    const before = old.get(row.id);
    old.delete(row.id);
    if (before === row || JSON.stringify(before) === JSON.stringify(row)) continue;
    (before ? changed : added).push({ ...rename(row, snake), user_id: userId });
  }
  const db = supabase!.from(table);
  for (const [rows, ignoreDuplicates] of [[added, true], [changed, false]] as const) {
    if (!rows.length) continue;
    // New rows never overwrite: another device may have created and edited them already.
    const { error } = await db.upsert(rows, { onConflict: "user_id,id", ignoreDuplicates });
    if (error) throw new Error(error.message);
  }
  const removed = [...old.keys()];
  for (let i = 0; i < removed.length; i += 100) {
    const { error } = await supabase!.from(table).delete().in("id", removed.slice(i, i + 100));
    if (error) throw new Error(error.message);
  }
}

export const cloudStore = (userId: string): Storage => ({
  async load() {
    const [items, entries, months] = await Promise.all([loadTable("items"), loadTable("entries"), loadTable("months")]);
    return { items, entries, months } as unknown as Data;
  },
  async save(prev, next) {
    for (const table of ["items", "entries", "months"] as const) {
      await saveTable(table, userId, prev[table], next[table]);
    }
  },
});
