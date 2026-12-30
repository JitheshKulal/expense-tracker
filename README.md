# Expense Tracker

A monthly checklist for bills and investments. Next.js, Supabase and Tailwind.

## Run locally

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3000. Without Supabase keys the app keeps data in that browser only.
Import your sheet from **Settings > Import Excel**.

## Put it online (free)

### 1. Supabase (database and sign-in)
1. Create an account at supabase.com and a new project (pick a region near you).
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
3. From **Project Settings > API keys**, copy the project URL and the publishable (anon) key.
   Never use the secret / service_role key in this app.
4. To test locally, copy `.env.example` to `.env.local`, fill in both values and restart `npm run dev`.

### 2. GitHub
Create a **private** repository, then from this folder:

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "Expense tracker"
```

```powershell
git remote add origin https://github.com/YOUR-NAME/expense-tracker.git
```

```powershell
git push -u origin main
```

`.gitignore` keeps spreadsheets, CSV exports and `.env` files out of the repository.

### 3. Vercel (hosting)
1. Sign in at vercel.com with GitHub, choose **Add New > Project** and import the repository.
2. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Deploy, and note the address you get.

### 4. Finish up
1. In Supabase, **Authentication > URL Configuration**: set *Site URL* to your Vercel address.
2. Open your app, create your account and confirm the email.
3. In Supabase, **Authentication > Sign In / Providers**: turn off new sign-ups, so nobody else can register.
4. Import your Excel sheet from Settings.
5. On your phone, open the address and choose **Add to Home Screen**.

## Email reminders (optional)
A daily job emails you 3 days before a due date, on the day, and while anything is overdue.
It runs between about 7:30 and 8:30 am India time (`vercel.json`; change `REMINDER_TZ` for another zone).

1. Create a free account at resend.com with the address that should get reminders, and create an API key.
2. In Supabase's **SQL Editor**, run `supabase/reminders.sql` and copy the `CRON_SECRET` it shows.
3. In Vercel, **Settings > Environment Variables**, add `CRON_SECRET`, `RESEND_API_KEY` and `REMINDER_TO`.
4. Redeploy. To try it, use **Run** next to the job under **Settings > Cron Jobs**.

Without your own domain, Resend only delivers to your account's address and treats this as testing.

## Good to know
- Importing **replaces** everything in the app with the file's contents.
- A new month is created when you open the app in it. Card bills (amounts that vary) start blank.
- Vercel's Hobby plan is for non-commercial use. A free Supabase project pauses after a week
  of very little activity and can be restored from its dashboard.

## Tests

```powershell
npm test
```
