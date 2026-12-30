"use client";

import { useState } from "react";
import type { Category, Mode } from "@/lib/types";
import { toPaise } from "@/lib/format";

/** The fields shared by a month's entry and a recurring item. */
export interface Line {
  name: string;
  amount: number | null;
  category: Category;
  mode: Mode;
  channel: string;
  dueDay: number | null;
}

export const blankLine: Line = { name: "", amount: null, category: "expense", mode: "manual", channel: "", dueDay: null };

export function LineForm({
  initial,
  amountOptional,
  channels,
  onSave,
  onDelete,
  children,
}: {
  initial: Line;
  amountOptional?: boolean;
  channels: string[];
  onSave(line: Line, form: FormData): void;
  onDelete?(): void;
  children?: React.ReactNode;
}) {
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const raw = String(form.get("amount")).trim();
    const amount = toPaise(raw);
    const name = String(form.get("name")).trim();
    if (!name) return setError("Enter a name.");
    if (amount === null && (raw || !amountOptional)) return setError("Enter an amount of 0 or more.");
    onSave(
      {
        name,
        amount,
        category: form.get("category") as Category,
        mode: form.get("mode") as Mode,
        channel: String(form.get("channel")).trim(),
        dueDay: Number(form.get("dueDay")) || null,
      },
      form,
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block">
        <span className="label">Name</span>
        <input className="field" name="name" defaultValue={initial.name} required />
      </label>
      <label className="block">
        <span className="label">Amount</span>
        <input className="field" name="amount" inputMode="decimal" defaultValue={initial.amount === null ? "" : initial.amount / 100} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Category</span>
          <select className="field" name="category" defaultValue={initial.category}>
            <option value="expense">Expense</option>
            <option value="investment">Investment</option>
          </select>
        </label>
        <label>
          <span className="label">Payment</span>
          <select className="field" name="mode" defaultValue={initial.mode}>
            <option value="manual">Manual</option>
            <option value="auto">Auto</option>
          </select>
        </label>
        <label>
          <span className="label">Account</span>
          <input className="field" name="channel" list="channels" defaultValue={initial.channel} />
          <datalist id="channels">{channels.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label>
          <span className="label">Due day of month</span>
          <input className="field" name="dueDay" type="number" min={1} max={31} defaultValue={initial.dueDay ?? ""} />
        </label>
      </div>
      {children}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <div className="flex justify-between gap-2 pt-2">
        {onDelete ? <button type="button" className="btn text-bad" onClick={onDelete}>Delete</button> : <span />}
        <button className="btn btn-primary">Save</button>
      </div>
    </form>
  );
}
