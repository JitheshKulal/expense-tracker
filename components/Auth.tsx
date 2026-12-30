"use client";

import { useState } from "react";
import { supabase } from "@/lib/storage";

export function Auth() {
  const [signUp, setSignUp] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = { email: String(form.get("email")), password: String(form.get("password")) };
    setBusy(true);
    setMessage("");
    const { data, error } = signUp
      ? await supabase!.auth.signUp({ ...credentials, options: { emailRedirectTo: location.origin } })
      : await supabase!.auth.signInWithPassword(credentials);
    setBusy(false);
    if (error) setMessage(error.message);
    else if (signUp && !data.session) setMessage("Check your email to confirm your account, then sign in.");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Expense Tracker</h1>
      <p className="mb-6 text-sm text-muted">{signUp ? "Create your account." : "Sign in to see your months."}</p>
      <form onSubmit={submit} className="card space-y-3 p-5">
        <label className="block">
          <span className="label">Email</span>
          <input className="field" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input className="field" name="password" type="password" minLength={8} autoComplete={signUp ? "new-password" : "current-password"} required />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{signUp ? "Create account" : "Sign in"}</button>
        {message && <p role="status" className="text-sm text-muted">{message}</p>}
      </form>
      <button className="mt-4 text-sm text-accent" onClick={() => { setSignUp(!signUp); setMessage(""); }}>
        {signUp ? "I already have an account" : "Create an account"}
      </button>
    </main>
  );
}
