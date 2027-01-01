import { test } from "node:test";
import assert from "node:assert/strict";
import { deleteItem, saveEntry, saveItem, startMonth, status, totals } from "../lib/logic.ts";
import { parseWorkbook, sheetMonth } from "../lib/import.ts";
import { dueDate, toPaise } from "../lib/format.ts";
import { emptyData, type Item } from "../lib/types.ts";

const rent: Item = { id: "rent", name: "Rent", amount: 1000, category: "expense", mode: "manual", channel: "", dueDay: 5, variable: false, active: true, sort: 0 };
const card: Item = { ...rent, id: "card", name: "Card", variable: true, sort: 1 };

test("a new month is built from active items and only once", () => {
  const data = startMonth({ ...emptyData, items: [rent, card] }, "2027-01");
  assert.deepEqual(data.entries.map((e) => e.amount), [1000, null]);
  assert.equal(startMonth(data, "2027-01"), data);
});

test("income carries over", () => {
  const data = startMonth({ ...emptyData, months: [{ id: "2027-01", income: 500 }] }, "2027-02");
  assert.equal(data.months[1].income, 500);
});

test("editing an item leaves paid and past entries alone", () => {
  let data = startMonth(startMonth({ ...emptyData, items: [rent] }, "2026-12"), "2027-01");
  data = saveItem(data, { ...rent, amount: 2000 }, "2027-01");
  assert.deepEqual(data.entries.map((e) => e.amount), [1000, 2000]);
  data = deleteItem(data, "rent", "2027-01");
  assert.deepEqual(data.entries.map((e) => e.month), ["2026-12"]);
});

test("a new item joins months already started", () => {
  const data = saveItem(startMonth(emptyData, "2027-01"), rent, "2027-01");
  assert.equal(data.entries.length, 1);
});

test("totals and status", () => {
  const data = startMonth({ ...emptyData, items: [rent, card] }, "2027-01");
  assert.equal(totals(data.entries).pending, 1000);
  assert.equal(totals(data.entries).missing, 1);
  assert.equal(status(data.entries[0], "2027-01-06"), "overdue");
  assert.equal(status(data.entries[0], "2027-01-01"), "soon");
  assert.equal(status(data.entries[0], "2026-12-01"), "pending");
});

test("parsing helpers", () => {
  assert.equal(sheetMonth("August-2026"), "2026-08");
  assert.equal(sheetMonth("Jan-2027"), "2027-01");
  assert.equal(sheetMonth("Notes"), null);
  assert.equal(toPaise("1,88,000"), 18_800_000);
  assert.equal(toPaise(""), null);
  assert.equal(dueDate("2027-02", 31), "2027-02-28");
});

test("workbook import", () => {
  const head = ["Spends", "Amount", "Category", "Status", "Mode of Payment", "Payment Channel", "Date of Payment"];
  const tab = (sheet: string, amount: number) => ({
    sheet,
    data: [head, ["Card ", amount, "Expense", "Done", "Manual", "NA", new Date("2026-08-04")], [null, 5]],
  });
  const data = parseWorkbook([tab("Oct-2026", 3), tab("Aug-2026", 1), tab("Sep-2026", 2)]);
  assert.equal(data.entries.length, 3);
  assert.deepEqual(data.items.map((i) => [i.name, i.variable, i.dueDay, i.amount, i.channel]), [["Card", true, 4, 300, ""]]);
});

test("pausing drops unpaid entries from this month on; resuming brings them back", () => {
  let data = startMonth(startMonth({ ...emptyData, items: [rent] }, "2026-12"), "2027-01");
  data = saveItem(data, { ...rent, active: false }, "2027-01");
  assert.deepEqual(data.entries.map((e) => e.month), ["2026-12"]);
  assert.equal(startMonth(data, "2027-02").entries.length, 1);
  data = saveItem(data, rent, "2027-01");
  assert.deepEqual(data.entries.map((e) => e.month), ["2026-12", "2027-01"]);
});

test("a skipped entry is left out of totals and survives pause and resume", () => {
  let data = startMonth({ ...emptyData, items: [rent, card] }, "2027-01");
  data = saveEntry(data, { ...data.entries[0], skipped: true });
  assert.deepEqual([totals(data.entries).pending, status(data.entries[0], "2027-01-06")], [0, "skipped"]);
  data = saveItem(saveItem(data, { ...rent, active: false }, "2027-01"), rent, "2027-01");
  assert.deepEqual(data.entries.map((e) => [e.itemId, e.skipped]), [["rent", true], ["card", false]]);
});
