"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { Source } from "@/shared/types/organizer";
import { audio } from "@/shared/workspace/presentation";
import styles from "./passage-audio.module.css";

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

type Props = {
  source: Pick<Source, "id">;
  start?: number;
  caption?: string;
  "aria-label"?: string;
};

export function PassageAudio({ source, start, caption, ...props }: Props) {
  const src = audio(source, start);
  const audioRef = useRef<HTMLAudioElement>(null);
  const speedId = useId();
  const [speed, setSpeed] = useState(1);
  const options = speeds.includes(speed) ? speeds : [...speeds, speed].sort((a, b) => a - b);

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

  useEffect(() => {
    const player = audioRef.current;
    if (player) {
      player.defaultPlaybackRate = speed;
      player.playbackRate = speed;
    }
  }, [src, speed]);

  return (
    <div className={styles.player}>
      <div className={styles.toolbar}>
        {caption && <span>{caption}</span>}
        <div className={styles.speed}>
          <label htmlFor={speedId}>Playback speed</label>
          <select id={speedId} value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}>
            {options.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </div>
      </div>
      <audio
        {...props}
        className={styles.audio}
        key={src}
        ref={audioRef}
        controls
        preload="none"
        src={src}
        onRateChange={({ currentTarget }) => setSpeed(currentTarget.playbackRate)}
        onEnded={({ currentTarget: player }) => {
          // The URL fragment sets the initial position. Restore it for native replay.
          if (start !== undefined && start > 0 && start < player.duration) {
            player.currentTime = start;
          }
        }}
      />
    </div>
  );
}
