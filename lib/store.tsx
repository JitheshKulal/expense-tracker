"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { emptyData, type Data } from "./types.ts";
import { cloudStore, localStore, supabase, type Storage } from "./storage.ts";
import { startMonth } from "./logic.ts";
import { todayISO } from "./format.ts";

interface Store {
  data: Data;
  ready: boolean;
  signedOut: boolean;
  email: string | null;
  error: string | null;
  update(change: (data: Data) => Data): void;
  currency: string;
  setCurrency(code: string): void;
}

const Context = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error("StoreProvider missing");
  return store;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [data, setData] = useState<Data>(emptyData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currency, setCurrencyState] = useState("INR");
  const current = useRef<Data>(emptyData);
  const storage = useRef<Storage | null>(null);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    setCurrencyState(localStorage.getItem("currency") ?? "INR");
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const apply = (next: Data) => {
    current.current = next;
    setData(next);
  };

  // Writes run one at a time, in order.
  const persist = useCallback((prev: Data, next: Data) => {
    const target = storage.current!;
    pending.current++;
    queue.current = queue.current
      .then(() => target.save(prev, next))
      .then(() => setError(null))
      .catch(async (e: Error) => {
        setError(`Could not save: ${e.message}`);
        // Show what is actually stored rather than a change that was lost.
        const stored = await target.load().catch(() => null);
        if (stored && storage.current === target) apply(stored);
      })
      .finally(() => void pending.current--);
  }, []);

  const userId = session?.user.id;

  const reload = useCallback(async () => {
    const target = storage.current;
    if (!target || pending.current) return;
    try {
      const loaded = await target.load();
      if (storage.current !== target || pending.current) return;
      const month = todayISO().slice(0, 7);
      const next = loaded.items.length ? startMonth(loaded, month) : loaded;
      apply(next);
      setReady(true);
      setError(null);
      if (next !== loaded) persist(loaded, next);
    } catch (e) {
      setError(`Could not load: ${(e as Error).message}`);
    }
  }, [persist]);

  useEffect(() => {
    if (session === undefined) return;
    storage.current = supabase ? (userId ? cloudStore(userId) : null) : localStore;
    apply(emptyData);
    setReady(false);
    void reload();
    // Pick up changes made on another device.
    const onFocus = () => document.visibilityState === "visible" && void reload();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, session === undefined, reload]);

  const update = useCallback(
    (change: (d: Data) => Data) => {
      const prev = current.current;
      const next = change(prev);
      if (next === prev) return;
      apply(next);
      persist(prev, next);
    },
    [persist],
  );

  const setCurrency = (code: string) => {
    localStorage.setItem("currency", code);
    setCurrencyState(code);
  };

  return (
    <Context.Provider
      value={{ data, ready, signedOut: !!supabase && session === null, email: session?.user.email ?? null, error, update, currency, setCurrency }}
    >
      {children}
    </Context.Provider>
  );
}
