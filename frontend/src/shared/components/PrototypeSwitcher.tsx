"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function PrototypeSwitcher({ variants, current }: { variants: { key: string; name: string }[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const index = variants.findIndex((variant) => variant.key === current);
  function cycle(direction: number) {
    const params = new URLSearchParams(search);
    params.set("variant", variants[(index + direction + variants.length) % variants.length].key);
    router.replace(`${pathname}?${params}`, { scroll: false });
  }
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, audio, video, [contenteditable="true"], [role="tablist"]')) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        cycle(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [search, index]);
  if (process.env.NODE_ENV === "production") return null;
  return <nav className="jp-switcher" aria-label="Prototype layouts">
    <span className="jp-switcher-tag">PROTOTYPE</span>
    <button aria-label="Previous layout" onClick={() => cycle(-1)}>←</button>
    <span aria-live="polite">{current} · {variants[index].name}</span>
    <button aria-label="Next layout" onClick={() => cycle(1)}>→</button>
    <small>{index + 1} / {variants.length}</small>
  </nav>;
}
