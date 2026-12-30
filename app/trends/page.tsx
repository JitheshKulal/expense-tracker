"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/lib/store";
import { money, monthLabel } from "@/lib/format";
import { totals } from "@/lib/logic";

const axis = { tick: { fill: "var(--muted)", fontSize: 12 }, tickLine: false, stroke: "var(--line)" };

export default function TrendsPage() {
  const { data, currency } = useStore();
  const months = data.months.map((m) => m.id).sort().slice(-12);
  const compact = (n: number) => new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { notation: "compact" }).format(n);

  // Variable bills (cards), capped at the four series colors.
  const variable = data.items.filter((i) => i.variable).sort((a, b) => a.sort - b.sort).slice(0, 4);

  const rows = months.map((id) => {
    const entries = data.entries.filter((e) => e.month === id);
    const t = totals(entries);
    const bills = Object.fromEntries(
      variable.map((i) => {
        const amount = entries.find((e) => e.itemId === i.id)?.amount;
        return [i.id, amount == null ? null : amount / 100];
      }),
    );
    return { id, label: monthLabel(id, "short").replace(" ", " ’"), Spending: t.expense / 100, Investments: t.investment / 100, ...bills };
  });

  const tooltip = (
    <Tooltip
      formatter={(value) => money(Math.round(Number(value) * 100), currency)}
      cursor={{ fill: "var(--line)" }}
      contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12 }}
      labelStyle={{ color: "var(--ink)" }}
      itemStyle={{ color: "var(--ink)" }}
    />
  );
  const legend = <Legend itemSorter={null} formatter={(name) => <span style={{ color: "var(--muted)" }}>{name}</span>} />;

  if (!rows.length) return <p className="card p-8 text-center text-sm text-muted">Trends appear once you have a month of data.</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Trends</h1>

      <section className="card p-4">
        <h2 className="mb-3 font-semibold">Spending and investments</h2>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={rows}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" {...axis} />
            <YAxis tickFormatter={compact} width={48} {...axis} axisLine={false} />
            {tooltip}
            {legend}
            <Bar dataKey="Spending" stackId="a" fill="var(--series-1)" stroke="var(--card)" strokeWidth={2} maxBarSize={48} />
            <Bar dataKey="Investments" stackId="a" fill="var(--series-2)" stroke="var(--card)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ResponsiveContainer>
      </section>

      {variable.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Bills that vary</h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={rows}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" {...axis} padding={{ left: 12, right: 12 }} />
              <YAxis tickFormatter={compact} width={48} {...axis} axisLine={false} />
              {tooltip}
              {legend}
              {variable.map((item, n) => (
                <Line key={item.id} dataKey={item.id} name={item.name} stroke={`var(--series-${n + 1})`} strokeWidth={2} dot={{ r: 4, fill: `var(--series-${n + 1})` }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </section>
      )}

      <section className="card overflow-x-auto p-4">
        <table className="w-full text-right text-sm tabular-nums">
          <thead className="text-muted">
            <tr>{["Month", "Spending", "Investments", ...variable.map((i) => i.name)].map((h) => <th key={h} className="whitespace-nowrap px-2 py-1 font-medium first:text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="whitespace-nowrap px-2 py-2 text-left">{r.label}</td>
                {["Spending", "Investments", ...variable.map((i) => i.id)].map((k) => {
                  const value = (r as unknown as Record<string, number | null>)[k];
                  return <td key={k} className="px-2 py-2">{value == null ? "–" : money(Math.round(value * 100), currency)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
