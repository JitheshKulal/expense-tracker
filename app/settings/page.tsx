"use client";

import { useState } from "react";
import { Download, LogOut, Moon, Sun, Upload } from "lucide-react";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/storage";
import { parseWorkbook } from "@/lib/import";
import { currencies, todayISO } from "@/lib/format";

// Stops spreadsheet apps from running a cell that starts like a formula.
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};

export default function SettingsPage() {
  const { data, update, currency, setCurrency, email } = useStore();
  const [message, setMessage] = useState("");

  async function importFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const parsed = parseWorkbook(await readXlsxFile(file));
      if (!parsed.months.length) return setMessage("No monthly tabs found. Tabs need names like Jan-2027 and a 'Spends' column.");
      if (data.entries.length && !confirm("This replaces everything currently in the app with the file's contents. Continue?")) return;
      update(() => parsed);
      setMessage(`Imported ${parsed.months.length} months and ${parsed.items.length} recurring items.`);
    } catch (e) {
      setMessage(`Could not read that file: ${(e as Error).message}`);
    }
  }

  function exportCsv() {
    const header = ["Month", "Name", "Amount", "Category", "Status", "Payment", "Account", "Due day", "Paid on"];
    const rows = [...data.entries]
      .sort((a, b) => a.month.localeCompare(b.month) || a.sort - b.sort)
      .map((e) => [e.month, e.name, e.amount === null ? "" : e.amount / 100, e.category, e.paid ? "Done" : e.skipped ? "Skipped" : "Pending", e.mode, e.channel, e.dueDay, e.paidOn]);
    const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `expenses-${todayISO()}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleTheme() {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  }

  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Appearance</h2>
        <button className="btn" onClick={toggleTheme}>
          <Sun size={16} className="hidden dark:block" />
          <Moon size={16} className="dark:hidden" />
          Switch light or dark
        </button>
        <label className="block">
          <span className="label">Currency symbol (amounts are not converted)</span>
          <select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {currencies.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Your data</h2>
        <p className="text-sm text-muted">Import the Excel sheet with one tab per month, or download everything as CSV.</p>
        <div className="flex flex-wrap gap-2">
          <label className="btn cursor-pointer focus-within:border-accent">
            <Upload size={16} />Import Excel
            <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => importFile(e.currentTarget)} />
          </label>
          <button className="btn" onClick={exportCsv} disabled={!data.entries.length}><Download size={16} />Export CSV</button>
        </div>
        {message && <p role="status" className="text-sm">{message}</p>}
      </section>

      {supabase && (
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Account</h2>
          <p className="text-sm text-muted">{email}</p>
          <button className="btn" onClick={() => supabase!.auth.signOut()}><LogOut size={16} />Sign out</button>
        </section>
      )}
    </div>
  );
}
