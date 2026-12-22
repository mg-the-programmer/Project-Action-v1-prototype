# ElevenLabs Scribe v2 for organizer transcription

**Status:** accepted, 2026-10-10. Supersedes ADR 0007's provider selection.

The owner requested ElevenLabs Scribe exclusively after Whisper returned a short, inaccurate transcript of a Tamil-English workshop journal. Recordings now use authenticated `/v1/speech-to-text` with `model_id=scribe_v2` and word timestamps. The server accepts `ELEVENLABS_API_KEY` and the owner's existing `ELEVENLAB_API_KEY`; keys are never exposed to the frontend. Missing credentials or provider failure never triggers an OpenAI transcription fallback.

Language detection stays automatic for multilingual journals. The shared Scribe normalizer converts timed words into segments using pauses and speaker changes, preserving the existing playback contract. Saved original bytes and MIME metadata remain unchanged. The ten-minute request deadline and single recovery for connection refusal remain in place.

OpenAI-compatible journal analysis and semantic memory remain independently configured. This decision replaces the connected organizer's transcription provider; ADR 0001 continues to describe the separate CLI ingestion path.
