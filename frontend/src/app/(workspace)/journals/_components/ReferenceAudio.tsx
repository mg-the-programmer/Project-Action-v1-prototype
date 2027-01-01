import { PassageAudio } from "@/shared/components/PassageAudio";
import { passageStart, type Source } from "@/shared/types/organizer";

type Props = { source?: Source; quote: string; version?: number };

export function ReferenceAudio({ source, quote, version }: Props) {
  if (!source?.audioFile) return null;

  const transcript = !version || version === (source.sourceVersion ?? 1)
    ? source
    : source.versions?.find((entry) => entry.version === version);
  const start = transcript && quote ? passageStart(transcript, quote) : undefined;
  const label = start === undefined ? "Full reference recording" : "Listen from the quoted passage";
  const caption = start === undefined ? label : "From the quoted passage";

  return <PassageAudio source={source} start={start} caption={caption} aria-label={label} />;
}
