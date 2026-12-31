"use client";

import { useEffect, useRef } from "react";

import type { Source } from "@/shared/types/organizer";
import { audio } from "@/shared/workspace/presentation";

type Props = {
  source: Pick<Source, "id">;
  start?: number;
  "aria-label"?: string;
};

export function PassageAudio({ source, start, ...props }: Props) {
  const src = audio(source, start);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const player = audioRef.current;
    if (!player) return;

    if (typeof IntersectionObserver === "undefined") {
      player.preload = "auto";
      return;
    }

    // Buffer the cue before it is clicked without loading every recording in the list.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      player.preload = "auto";
      observer.disconnect();
    }, { rootMargin: "400px 0px" });
    observer.observe(player);
    return () => observer.disconnect();
  }, [src]);

  return (
    <audio
      {...props}
      key={src}
      ref={audioRef}
      controls
      preload="none"
      src={src}
      onEnded={({ currentTarget: player }) => {
        // The URL fragment sets the initial position. Restore it for native replay.
        if (start !== undefined && start > 0 && start < player.duration) {
          player.currentTime = start;
        }
      }}
    />
  );
}
