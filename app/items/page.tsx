"use client";

import { useState } from "react";
import { Pause, Play, Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Item } from "@/lib/types";
import { money, todayISO } from "@/lib/format";
import { deleteItem, saveItem, startMonth } from "@/lib/logic";
import { Modal } from "@/components/Modal";
import { blankLine, LineForm, type Line } from "@/components/LineForm";

export default function ItemsPage() {
  const { data, update, currency } = useStore();
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const items = [...data.items].sort((a, b) => Number(b.active) - Number(a.active) || a.sort - b.sort);
  const channels = [...new Set(data.items.map((i) => i.channel).filter(Boolean))];
  const month = todayISO().slice(0, 7);

  function save(line: Line, form: FormData) {
    const base = editing === "new" || !editing
      ? { id: crypto.randomUUID(), sort: Math.max(-1, ...data.items.map((i) => i.sort)) + 1 }
      : editing;
    const item: Item = {
      ...base,
      ...line,
      amount: line.amount ?? 0,
      variable: form.get("variable") === "on",
      active: editing === "new" || !editing || editing.active,
    };
    update((d) => saveItem(startMonth(d, month), item, month));
    setEditing(null);
  }

  function togglePause(item: Item) {
    update((d) => saveItem(startMonth(d, month), { ...item, active: !item.active }, month));
  }

  return (
    <>
      <div className="mb-1 flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Recurring items</h1>
        <button className="btn btn-primary" onClick={() => setEditing("new")}><Plus size={16} />Add</button>
      </div>
      <p className="mb-4 text-sm text-muted">Each new month is built from these. Changes apply to unpaid entries from this month on. Pause an item to leave it out until you resume it.</p>

      {items.length === 0 ? (
        <p className="card p-8 text-center text-sm text-muted">No recurring items yet.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex items-center">
              <button onClick={() => setEditing(i)} className={`flex min-w-0 flex-1 justify-between gap-3 py-3 pl-4 pr-2 text-left ${i.active ? "" : "opacity-50"}`}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{i.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {[i.category === "investment" ? "Investment" : "Expense", i.mode === "auto" ? "Auto" : "Manual", i.channel, i.dueDay ? `Day ${i.dueDay}` : null, i.active ? null : "Paused"].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{i.variable ? "Varies" : money(i.amount, currency)}</span>
              </button>
              <button
                onClick={() => togglePause(i)}
                className="mr-2 shrink-0 rounded-lg p-2 text-muted"
                aria-label={`${i.active ? "Pause" : "Resume"} ${i.name}`}
                title={i.active ? "Pause" : "Resume"}
              >
                {i.active ? <Pause size={16} /> : <Play size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Modal title={editing === "new" ? "New recurring item" : "Edit recurring item"} onClose={() => setEditing(null)}>
          <LineForm
            initial={editing === "new" ? blankLine : editing}
            amountOptional
            channels={channels}
            onSave={save}
            onDelete={
              editing === "new"
                ? undefined
                : () => {
                    if (!confirm(`Delete "${editing.name}"? Unpaid entries from this month on are removed. History is kept.`)) return;
                    update((d) => deleteItem(d, editing.id, month));
                    setEditing(null);
                  }
            }
          >
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="variable" defaultChecked={editing !== "new" && editing.variable} className="size-4 accent-[var(--accent)]" />
              Amount changes every month (ask me each time)
            </label>
          </LineForm>
        </Modal>
      )}
    </>
  );
}
