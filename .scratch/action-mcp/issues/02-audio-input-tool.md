# Audio input for Action MCP

Status: resolved

## Goal

"Create a another mcp tool to accept audio inputs."

An attached local recording can be handed directly to `upload_audio`, preserving its original and using Action's existing background transcription/analysis pipeline.

## Acceptance

- [x] MCP audio uploads preserve exact bytes, produce a timestamped transcript and expose completion through `get_action_record`. Falsifier: isolated MCP-to-HTTP processing journey loses bytes or cannot read ready status. Evidence: `test_audio_mcp_upload_processes_once_and_preserves_original_after_restart`.
- [x] Identical audio reuses the saved journal without another provider call. Falsifier: repeated-upload test creates another source or transcribes twice. Evidence: same integration test and live duplicate-only stdio check.
- [x] Invalid paths, formats, empty/oversize files, invalid reflection inputs and remote backend targets fail safely. Falsifier: validation tests mutate the workspace or send audio to a remote backend. Evidence: `test_audio_mcp_rejects_invalid_files_before_changing_workspace`, `test_audio_mcp_transport_guards_backend_and_gives_duplicate_safe_retry`.
- [x] Current-mode journals stay within an existing open reflection and provider failures preserve the original. Falsifier: isolated processing/failure journeys lose the recording or bypass reflection validation. Evidence: `test_audio_mcp_current_journal_uses_open_reflection_without_finishing`, `test_audio_mcp_failure_keeps_recording_and_exposes_safe_status`.
- [x] Tool registration, existing MCP behavior and usage documentation agree. Falsifier: MCP regression suite or documented invocation fails. Evidence: 37 MCP tests passed; 42 Organizer tests passed, 1 skipped; fresh stdio MCP advertised 21 tools and accepted `upload_audio`.

## Constraints

Keep the existing HTTP/storage/processing owner. Do not confirm AI interpretations, restart the running backend or reprocess the supplied journal as part of verification. Existing unrelated workspace changes remain intact.

## Decisions

The input is an absolute file path on the local stdio server machine, matching downloaded chat attachments. Upload returns promptly; existing `get_action_record` supplies processing status. Content deduplication belongs to the existing backend. Focused integration tests provide the independent boundary checks for this additive adapter; no agent delegation is needed.

## Answer

Added `upload_audio(audio_path, title?, mode="historical", thread_id?)`, documented in `docs/action-mcp.md`. Live verification used the supplied attachment only after checking its SHA-256 against the previously saved recording; Action returned `duplicates=1`, the same journal ID `ede0bdc8-1830-465b-b6f9-e6a692f16f21`, status `ready`, analysis version 1 and 32 segments. Reconnect the existing MCP client to refresh its tool catalog; no backend restart is required for this adapter.
