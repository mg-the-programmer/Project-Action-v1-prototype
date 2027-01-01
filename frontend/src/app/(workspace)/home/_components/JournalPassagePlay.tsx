"use client";

import { useRef, useState } from "react";
import { passageTiming, type Source, type TodoJournal } from "@/shared/types/organizer";
import { audio } from "@/shared/workspace/presentation";
import styles from "./home.module.css";

export function JournalPassagePlay({ source, passage }: { source?: Source; passage: TodoJournal }) {
  if (!source?.audioFile) return null;
  const transcript = (source.sourceVersion ?? 1) === passage.version
    ? source
    : source.versions?.find((version) => version.version === passage.version);
  const timing = transcript && passageTiming(transcript, passage.quote);
  const src = audio(source, timing?.start) + (timing?.end === undefined ? "" : `,${timing.end}`);
  return <PassagePlayer key={src} src={src} timing={timing} />;
}

function PassagePlayer({ src, timing }: { src: string; timing?: { start: number; end?: number } }) {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const label = playing ? "Pause audio" : timing ? "Play journal passage" : "Play full journal recording";

  function stopAtEnd(element: HTMLAudioElement) {
    element.pause();
    setPlaying(false);
    if (timing && timing.start < element.duration) element.currentTime = timing.start;
  }

  return <span className={styles.passagePlayer}>
    <button type="button" className={styles.passagePlay} aria-label={label} title={label} onClick={() => {
      const element = player.current;
      if (!element) return;
      if (!element.paused) {
        element.pause();
        return;
      }
      if (timing && element.readyState) {
        const reachedEnd = timing.end !== undefined && element.currentTime >= timing.end - 0.05;
        if (element.ended || reachedEnd || element.currentTime < timing.start) element.currentTime = timing.start;
      }
      setError(false);
      void element.play().catch((failure: Error) => {
        if (failure.name !== "AbortError") setError(true);
      });
    }}>
      <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
    </button>
    <audio data-home-passage ref={player} src={src} preload="none"
      onPlay={({ currentTarget }) => {
        document.querySelectorAll<HTMLAudioElement>("audio[data-home-passage]").forEach((other) => {
          if (other !== currentTarget) other.pause();
        });
        setPlaying(true);
      }}
      onPause={() => setPlaying(false)}
      onEnded={({ currentTarget }) => stopAtEnd(currentTarget)}
      onError={() => { setError(true); setPlaying(false); }}
      onTimeUpdate={({ currentTarget }) => {
        if (timing?.end !== undefined && currentTarget.currentTime >= timing.end) stopAtEnd(currentTarget);
      }} />
    {error && <span className="oa-muted" role="status">Audio unavailable</span>}
  </span>;
}
