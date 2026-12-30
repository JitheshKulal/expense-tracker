import { createClient } from "@supabase/supabase-js";
import { email, reminders, shouldSend, type ReminderData } from "../../../lib/reminders.ts";

export const dynamic = "force-dynamic";

/** Run daily by Vercel Cron (see vercel.json), which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const { CRON_SECRET, RESEND_API_KEY, REMINDER_TO, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = process.env;
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!RESEND_API_KEY || !REMINDER_TO || !NEXT_PUBLIC_SUPABASE_URL || !NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return Response.json({ error: "Reminders are not configured" }, { status: 500 });
  }

  const supabase = createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("reminder_data", { secret: CRON_SECRET });
  if (error) return Response.json({ error: error.message }, { status: 502 });
  if (!data) return Response.json({ error: "The database does not accept CRON_SECRET" }, { status: 500 });

  // en-CA formats as YYYY-MM-DD; the server itself runs on UTC.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: process.env.REMINDER_TZ || "Asia/Kolkata" }).format(new Date());
  const list = reminders(data as ReminderData, today);
  if (!shouldSend(list)) return Response.json({ sent: false, due: list.length });

  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      // Stops a repeated cron run from sending the same day's email twice.
      "Idempotency-Key": `reminder-${today}`,
    },
    body: JSON.stringify({
      from: "Expense Tracker <onboarding@resend.dev>",
      to: [REMINDER_TO],
      ...email(list, host ? `https://${host}` : ""),
    }),
  });
  if (!res.ok) return Response.json({ error: `Email failed (${res.status}): ${await res.text()}` }, { status: 502 });
  return Response.json({ sent: true, due: list.length });
}
