"""Scribe word timings normalized for journal playback and the ingestion pipeline."""
from __future__ import annotations

import math
from typing import Any


def normalize_transcript(data: dict[str, Any], *, include_word_starts: bool = False) -> dict[str, Any]:
    raw_words = data.get("words", [])
    timed_words = [word for word in raw_words if isinstance(word, dict)
                   and isinstance(word.get("text"), str) and word["text"].strip()
                   and all(isinstance(word.get(key), (int, float))
                           and not isinstance(word[key], bool) and math.isfinite(word[key])
                           for key in ("start", "end"))
                   and 0 <= word["start"] <= word["end"]] if isinstance(raw_words, list) else []
    words = [{"word": word["text"].strip(), "start": word["start"], "end": word["end"]}
             for word in timed_words]
    segments, current = [], []
    previous_speaker = None
    for raw_word, word in zip(timed_words, words):
        speaker = raw_word.get("speaker_id")
        if current and (word["start"] - current[-1]["end"] > 1.0 or speaker != previous_speaker):
            _append_segment(segments, current, include_word_starts)
            current = []
        current.append(word)
        previous_speaker = speaker
    if current:
        _append_segment(segments, current, include_word_starts)
    return {"text": data.get("text", ""), "segments": segments, "words": words}


def _append_segment(segments, words, include_word_starts):
    segments.append({"start": words[0]["start"], "end": words[-1]["end"],
                     "text": " ".join(word["word"] for word in words)})
    if include_word_starts and len(words) > 1 and all(len(word["word"].split()) == 1 for word in words):
        segments[-1]["wordStarts"] = [word["start"] for word in words]
