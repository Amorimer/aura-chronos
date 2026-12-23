"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  return (
    <button className="text-xs font-semibold text-accent" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("fail"); }
      setTimeout(() => setState("idle"), 2000);
    }}>{state === "ok" ? "Copiado" : state === "fail" ? "Não deu para copiar" : "Copiar texto"}</button>
  );
}

/** One-tap follow-ups under a revised or translated text. */
export function AskButtons({ options, onAsk }: { options: { id: string; title: string; ask: string }[]; onAsk?: (text: string) => void }) {
  if (!onAsk) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} onClick={() => onAsk(o.ask)} className="px-3 h-10 rounded-full border border-line text-xs font-medium hover:border-accent">{o.title}</button>
      ))}
    </div>
  );
}
