"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Entry } from "@/lib/types";
import { addMonths, dueDate, money, monthLabel, todayISO, toPaise } from "@/lib/format";
import { saveEntry, saveItem, setIncome, startMonth, status, totals, type Status } from "@/lib/logic";
import { Modal } from "@/components/Modal";
import { blankLine, LineForm, type Line } from "@/components/LineForm";

const badge: Record<Status, [string, string]> = {
  paid: ["Paid", "text-good"],
  skipped: ["Skipped", "text-muted"],
  overdue: ["Overdue", "text-bad font-semibold"],
  soon: ["Due soon", "text-warn font-semibold"],
  pending: ["Pending", "text-muted"],
};

const filters = ["all", "pending", "paid"] as const;

export default function MonthPage() {
  const { data, update, currency } = useStore();
  const today = todayISO();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [editIncome, setEditIncome] = useState(false);

  const record = data.months.find((m) => m.id === month);
  const entries = data.entries.filter((e) => e.month === month).sort((a, b) => a.sort - b.sort);
  const t = totals(entries);
  const income = record?.income ?? null;
  const fmt = (n: number) => money(n, currency);
  const channels = [...new Set(data.entries.map((e) => e.channel).filter(Boolean))];
  const share = t.planned ? Math.round((t.paid / t.planned) * 100) : 0;
  const ranked = entries.filter((e) => e.amount && !e.skipped).sort((a, b) => b.amount! - a.amount!);

  function togglePaid(entry: Entry) {
    if (entry.skipped) return update((d) => saveEntry(d, { ...entry, skipped: false }));
    if (!entry.paid && entry.amount === null) return setEditing(entry);
    update((d) => saveEntry(d, { ...entry, paid: !entry.paid, paidOn: entry.paid ? null : today }));
  }

  function save(line: Line, form: FormData) {
    const skipped = form.get("skipped") === "on";
    const paid = !skipped && form.get("paid") === "on" && line.amount !== null;
    if (editing === "new") {
      const id = crypto.randomUUID();
      const sort = Math.max(-1, ...data.items.map((i) => i.sort), ...entries.map((e) => e.sort)) + 1;
      update((d) => {
        let next = startMonth(d, month);
        let itemId: string | null = null;
        if (form.get("repeat") === "on") {
          itemId = id;
          next = saveItem(next, { ...line, id, amount: line.amount ?? 0, variable: line.amount === null, active: true, sort }, month);
        }
        const entry: Entry = { ...line, id: itemId ? `${itemId}:${month}` : id, itemId, month, sort, paid, paidOn: paid ? today : null, skipped };
        return saveEntry(next, entry);
      });
    } else if (editing) {
      update((d) => saveEntry(d, { ...editing, ...line, skipped, paid, paidOn: paid ? (editing.paidOn ?? today) : null }));
    }
    setEditing(null);
  }

  function remove(entry: Entry) {
    if (!confirm(`Remove "${entry.name}" from ${monthLabel(month)}?`)) return;
    update((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entry.id) }));
    setEditing(null);
  }

  return (
    <>
      <div className="mb-4 flex items-center gap-2">
        <button className="btn px-2" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
        <h1 className="min-w-44 text-center text-xl font-semibold tracking-tight">{monthLabel(month)}</h1>
        <button className="btn px-2" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
        {record && (
          <button className="btn btn-primary ml-auto hidden sm:inline-flex" onClick={() => setEditing("new")}><Plus size={16} />Add</button>
        )}
      </div>

      {!record ? (
        <div className="card p-8 text-center">
          <p className="mb-4 text-sm text-muted">
            {data.items.length
              ? `${monthLabel(month)} has not been started.`
              : "Nothing here yet. Add your first item, or import your Excel sheet from Settings."}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => (data.items.length ? update((d) => startMonth(d, month)) : setEditing("new"))}
          >
            {data.items.length ? "Start this month" : "Add an item"}
          </button>
        </div>
      ) : (
        <>
          <section className="card mb-4 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-muted">{income === null ? "Still to pay" : "Left over after everything"}</p>
                <p className={`text-4xl font-semibold tracking-tight ${income !== null && income < t.planned ? "text-bad" : ""}`}>
                  {fmt(income === null ? t.pending : income - t.planned)}
                </p>
              </div>
              <button className="btn" onClick={() => setEditIncome(true)}>
                {income === null ? "Add income" : `Income ${fmt(income)}`}
              </button>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Share paid" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${share}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[["Paid", t.paid], ["Pending", t.pending], ["Spending", t.expense], ["Investments", t.investment]].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-lg font-semibold">{fmt(value as number)}</dd>
                </div>
              ))}
            </dl>
            {t.missing > 0 && (
              <p className="mt-3 text-sm text-warn">
                {t.missing} {t.missing === 1 ? "amount is" : "amounts are"} not entered yet, so totals exclude {t.missing === 1 ? "it" : "them"}.
              </p>
            )}
          </section>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section className="card">
              <div className="flex gap-1 border-b border-line p-2">
                {filters.map((f) => (
                  <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1 text-sm capitalize ${filter === f ? "bg-bg font-semibold" : "text-muted"}`}>
                    {f}
                  </button>
                ))}
              </div>
              <ul className="divide-y divide-line">
                {entries
                  .filter((e) => filter === "all" || (!e.skipped && e.paid === (filter === "paid")))
                  .map((e) => {
                    const s = status(e, today);
                    const details = [
                      e.category === "investment" ? "Investment" : null,
                      e.mode === "auto" ? "Auto" : null,
                      e.channel,
                      e.dueDay ? `Due ${Number(dueDate(month, e.dueDay).slice(8))} ${monthLabel(month, "short").split(" ")[0]}` : null,
                    ].filter(Boolean);
                    return (
                      <li key={e.id} className="flex items-center gap-3 px-3">
                        <button
                          onClick={() => togglePaid(e)}
                          aria-pressed={e.paid}
                          aria-label={`${e.skipped ? "Undo skip" : e.paid ? "Mark unpaid" : "Mark paid"}: ${e.name}`}
                          className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition ${e.paid ? "border-accent bg-accent text-white" : "border-muted/50 hover:border-accent"}`}
                        >
                          {e.paid && <Check size={16} strokeWidth={3} />}
                          {e.skipped && <RotateCcw size={14} className="text-muted" />}
                        </button>
                        <button onClick={() => setEditing(e)} className={`flex min-w-0 flex-1 items-center justify-between gap-3 py-3 text-left ${e.skipped ? "opacity-50" : ""}`}>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{e.name}</span>
                            <span className="block truncate text-xs text-muted">{details.join(" · ")}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block font-semibold tabular-nums">
                              {e.amount === null ? <span className="text-accent">Enter amount</span> : fmt(e.amount)}
                            </span>
                            <span className={`block text-xs ${badge[s][1]}`}>{badge[s][0]}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>

            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Where it goes</h2>
              <ul className="space-y-3">
                {ranked.map((e) => (
                  <li key={e.id}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="truncate">{e.name}</span>
                      <span className="shrink-0 text-muted tabular-nums">{Math.round((e.amount! / t.planned) * 100)}%</span>
                    </div>
                    <div className="h-1.5 rounded-r bg-[var(--series-1)]" style={{ width: `${(e.amount! / ranked[0].amount!) * 100}%` }} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      {record && (
        <button className="btn btn-primary fixed bottom-20 right-4 z-10 size-14 rounded-full p-0 shadow-lg sm:hidden" aria-label="Add item" onClick={() => setEditing("new")}>
          <Plus size={24} />
        </button>
      )}

      {editing && (
        <Modal title={editing === "new" ? `Add to ${monthLabel(month)}` : "Edit for this month"} onClose={() => setEditing(null)}>
          <LineForm
            initial={editing === "new" ? blankLine : editing}
            amountOptional
            channels={channels}
            onSave={save}
            onDelete={editing === "new" ? undefined : () => remove(editing)}
          >
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="paid" defaultChecked={editing !== "new" && editing.paid} className="size-4 accent-[var(--accent)]" />
              Already paid
            </label>
            {editing !== "new" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="skipped" defaultChecked={editing.skipped} className="size-4 accent-[var(--accent)]" />
                Skip this month
              </label>
            )}
            {editing === "new" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="repeat" className="size-4 accent-[var(--accent)]" />
                Repeats every month
              </label>
            )}
          </LineForm>
        </Modal>
      )}

      {editIncome && (
        <Modal title={`Income for ${monthLabel(month)}`} onClose={() => setEditIncome(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const value = toPaise(String(new FormData(event.currentTarget).get("income")));
              update((d) => setIncome(d, month, value));
              setEditIncome(false);
            }}
          >
            <input className="field mb-3" name="income" aria-label="Income" inputMode="decimal" autoFocus defaultValue={income === null ? "" : income / 100} />
            <button className="btn btn-primary w-full">Save</button>
          </form>
        </Modal>
      )}
    </>
  );
}
