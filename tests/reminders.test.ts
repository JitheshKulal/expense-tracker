import { test } from "node:test";
import assert from "node:assert/strict";
import { email, reminders, shouldSend, type ReminderData } from "../lib/reminders.ts";
import { GET } from "../app/api/reminders/route.ts";
import type { Item } from "../lib/types.ts";

const rent: Item = { id: "rent", name: "Rent", amount: 100000, category: "expense", mode: "manual", channel: "", dueDay: 2, variable: false, active: true, sort: 0 };
const card: Item = { ...rent, id: "card", name: "Card <A&B>", variable: true, dueDay: 20 };
const source: ReminderData = { items: [rent, card], entries: [], months: ["2026-12"] };

test("looks into a month the app has not created yet", () => {
  const list = reminders(source, "2026-12-30");
  assert.deepEqual(list.map((r) => [r.name, r.due, r.days]), [["Rent", "2027-01-02", 3]]);
  assert.equal(shouldSend(list), true);
});

test("sends 3 days ahead, on the day and while overdue, not in between", () => {
  const on = (today: string) => shouldSend(reminders({ ...source, items: [rent] }, today));
  assert.equal(on("2026-12-29"), false); // 4 days ahead
  assert.equal(on("2026-12-31"), false); // 2 days ahead
  assert.equal(on("2027-01-02"), true);
  assert.equal(on("2027-01-05"), true);
});

test("paid entries are not repeated from the recurring item", () => {
  // A started month with no unpaid entries: the database sends none.
  const list = reminders({ ...source, months: ["2026-12", "2027-01"] }, "2027-01-02");
  assert.deepEqual(list, []);
});

test("email shows missing amounts and escapes names", () => {
  const mail = email(reminders({ ...source, items: [card] }, "2027-01-20"), "https://example.test");
  assert.match(mail.text, /amount not entered/);
  assert.match(mail.html, /Card &lt;A&amp;B&gt;/);
});

test("route needs the secret, then sends through Resend", async (t) => {
  Object.assign(process.env, {
    CRON_SECRET: "test-secret",
    RESEND_API_KEY: "test-key",
    REMINDER_TO: "me@example.test",
    NEXT_PUBLIC_SUPABASE_URL: "http://supabase.test",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
  });
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-30T02:30:00Z") });
  const calls: { url: string; body: string }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body) });
    return Response.json(String(url).includes("reminder_data") ? source : { id: "1" });
  });
  const run = (token: string) => GET(new Request("http://app.test/api/reminders", { headers: { authorization: `Bearer ${token}` } }));

  assert.equal((await run("wrong")).status, 401);
  assert.equal(calls.length, 0);
  assert.deepEqual(await (await run("test-secret")).json(), { sent: true, due: 1 });
  assert.equal(calls[1].url, "https://api.resend.com/emails");
  assert.deepEqual(JSON.parse(calls[1].body).to, ["me@example.test"]);
});

test("a skipped payment is not reminded about", () => {
  const skipped = { id: "rent:2027-01", itemId: "rent", month: "2027-01", name: "Rent", amount: 100000, category: "expense", mode: "manual", channel: "", dueDay: 2, paid: false, paidOn: null, skipped: true, sort: 0 } as const;
  assert.deepEqual(reminders({ items: [rent], entries: [skipped], months: ["2027-01", "2027-02"] }, "2027-01-02"), []);
});
