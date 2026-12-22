"use client";

import { useEffect, useRef, useState } from "react";
import { SketchIcon } from "./investigation-prototype.shared";

export function VoiceAnswer({ url, setUrl, setHasVoice }: { url: string; setUrl: (url: string) => void; setHasVoice: (value: boolean) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const recordingSession = useRef(0);
  const keepRecording = useRef(false);
  const [recording, setRecording] = useState(false);
  const [pending, setPending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; recordingSession.current++; keepRecording.current = false; if (recorder.current) { recorder.current.onstop = null; if (recorder.current.state === "recording") recorder.current.stop(); } stream.current?.getTracks().forEach((track) => track.stop()); };
  }, []);
  useEffect(() => { if (!recording) return; const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000); return () => window.clearInterval(timer); }, [recording]);
  async function record() {
    if (recording) { keepRecording.current = true; recorder.current?.stop(); setRecording(false); return; }
    if (pending) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setError("Voice recording isn't available in this browser. You can type your answer instead."); return; }
    const session = ++recordingSession.current;
    setPending(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || recordingSession.current !== session) { media.getTracks().forEach((track) => track.stop()); return; }
      stream.current = media;
      const recordingParts: Blob[] = [];
      const active = new MediaRecorder(media);
      recorder.current = active;
      active.ondataavailable = (event) => { if (event.data.size) recordingParts.push(event.data); };
      keepRecording.current = false;
      active.onstop = () => { media.getTracks().forEach((track) => track.stop()); if (!mounted.current || recordingSession.current !== session || !keepRecording.current) return; setUrl(URL.createObjectURL(new Blob(recordingParts, { type: active.mimeType }))); setHasVoice(true); setRecording(false); };
      active.start(); setSeconds(0); setRecording(true);
    } catch { stream.current?.getTracks().forEach((track) => track.stop()); if (mounted.current && recordingSession.current === session) setError("Microphone unavailable. Your typed answer works just as well."); }
    finally { if (mounted.current && recordingSession.current === session) setPending(false); }
  }
  return <div className="ji-voice-answer"><button type="button" className={`ji-voice-button ${recording ? "is-recording" : ""}`} onClick={() => void record()} aria-pressed={recording} disabled={pending}><SketchIcon name={recording ? "pause" : "mic"} size={18} />{pending ? "Waiting for your microphone…" : recording ? `Stop recording · ${seconds}s` : url ? "Record again" : "Say it out loud"}</button>{url && !recording && <div className="ji-recorded-answer"><audio controls src={url} aria-label="Your recorded answer" /><button type="button" className="ji-link" onClick={() => { setUrl(""); setHasVoice(false); }}>Remove</button></div>}{recording && <span role="status" className="ji-small">Listening. Stop to keep your answer before continuing.</span>}{url && <span className="ji-small">Your voice stays in this preview. No automatic transcript is generated.</span>}{error && <span role="status" className="ji-small">{error}</span>}</div>;
}

