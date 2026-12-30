"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function Modal({ title, onClose, children }: { title: string; onClose(): void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="card rise m-auto mb-0 max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-b-none p-5 text-ink backdrop:bg-black/50 sm:mb-auto sm:rounded-b-2xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-muted hover:text-ink">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
