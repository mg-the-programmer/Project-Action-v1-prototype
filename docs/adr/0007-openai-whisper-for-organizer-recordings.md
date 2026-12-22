# OpenAI Whisper for organizer recordings

**Status:** accepted, 2026-10-09

Superseded for provider selection on 2026-10-10 by [ADR 0008](0008-scribe-only-organizer-transcription.md), at the owner's request to use ElevenLabs Scribe exclusively.

The owner explicitly requested Whisper instead of ElevenLabs, using the existing OpenAI API key. The connected organizer now sends recordings to the configured OpenAI-compatible `/audio/transcriptions` endpoint with `OPENAI_API_KEY`, model `whisper-1` and `verbose_json`. An ElevenLabs key or an older transcription-model override cannot change that selection.

Whisper's segment timestamps feed the organizer's existing transcript and playback contract. Saved original bytes, filenames and MIME metadata remain unchanged. The outbound adapter sends a byte-backed file and corrects a detected M4A container's request filename and MIME type to `.m4a` and `audio/mp4`.

Transcription retains a ten-minute whole-request cancellation deadline. Bun's separate five-minute socket idle timer is disabled only for that request, since Whisper can take longer to return a response. A known connection refusal permits one fresh-connection recovery within the same deadline; HTTP and timeout failures remain explicit retry/manual recovery decisions. Actual native transport tests cover both a response beyond five minutes and cancellation with retained originals.

This replaces the organizer's provider preference in ADR 0006. ADR 0001 records the separate earlier CLI ingestion pipeline; this decision changes the connected organizer only. Without an OpenAI key, the organizer reports transcription as unconfigured and preserves recordings for retry or a supplied transcript.
