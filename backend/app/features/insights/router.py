"""Historical retrieval and journal insights; existing root URLs stay compatible."""
from __future__ import annotations
from datetime import datetime
from pathlib import Path
from typing import Any, Literal
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from backend.mcp_server import server as knowledge_base
from backend.scripts.extract_actions import extract_current_journals
from backend.shared.clients import create_supabase_client
from backend.shared.journal_actions import get_journal_context, list_action_items, list_journals, review_action_item
from backend.shared.environment import resolve_source_path
from backend.app.core.config import REPOSITORY_ROOT
from .schemas import SearchRequest, IngestRequest, TriggerWordRequest, ActionReviewRequest, ActionExtractionRequest

router = APIRouter(tags=["Insights"])
RETRIEVAL_LOG_FIELDS = "id,query,results,rating,comment,created_at"

def _domain_call(call: Any, *args: Any, **kwargs: Any) -> Any:
    """Translate known input errors from the shared application boundary."""
    try:
        return call(*args, **kwargs)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post("/search")
def search(request: SearchRequest) -> dict[str, Any]:
    """Return logged hybrid retrieval results through the shared search layer."""
    return _domain_call(knowledge_base.search_entries, request.query, request.top_k, request.weight)


@router.get("/entries")
def list_entries(
    tag: str | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    source_type: Literal["voice_memo", "notion_note"] | None = None,
) -> list[dict[str, Any]]:
    """List entries using any combination of the dashboard's supported filters."""
    return _domain_call(
        knowledge_base.list_entries,
        tag=tag,
        start=start.isoformat() if start else None,
        end=end.isoformat() if end else None,
        source_type=source_type,
    )


@router.get("/entries/{entry_id}/context")
def entry_context(entry_id: str) -> list[dict[str, Any]]:
    """Return the target entry and adjacent chunks from the same source."""
    return _domain_call(knowledge_base.get_entry_context, entry_id)


@router.get("/entries/{entry_id}/audio")
def entry_audio(entry_id: str) -> FileResponse:
    """Serve the local voice-memo source so a dashboard timestamp can seek it."""
    context = _domain_call(knowledge_base.get_entry_context, entry_id)
    entry = next((item for item in context if item.get("id") == entry_id), None)
    source_file = entry.get("source_file") if isinstance(entry, dict) else None
    if not isinstance(source_file, str) or not source_file:
        raise HTTPException(status_code=404, detail="No source file exists for the supplied entry")
    source_path = _resolve_audio_source(source_file)
    if source_path is None:
        raise HTTPException(status_code=404, detail="The source audio file is unavailable")
    return FileResponse(source_path)


def _resolve_audio_source(source_file: str) -> Path | None:
    """Find an original memo beside its transcript without allowing path escape."""
    transcript_path = resolve_source_path(source_file)
    if REPOSITORY_ROOT not in transcript_path.parents:
        return None
    original_path = Path(str(transcript_path).removesuffix(".json"))
    candidates = [
        original_path,
        *(path for path in original_path.parent.glob(f"{original_path.name}.*")
          if path.suffix.lower() in {".m4a", ".mp3", ".mp4", ".wav", ".webm"}),
    ]
    return next((path for path in candidates if path.is_file()), None)


@router.post("/ingest")
def ingest(request: IngestRequest) -> dict[str, Any]:
    """Embed, tag, and store one direct journal or note entry."""
    recorded_at = request.recorded_at.isoformat() if request.recorded_at else None
    return _domain_call(knowledge_base.ingest_entry, request.text, request.source_type, recorded_at)


@router.get("/journals")
def journals() -> list[dict[str, Any]]:
    """Inventory ingested voice journals without exposing duplicate strategies."""
    return list_journals(client=create_supabase_client())


@router.get("/journals/context")
def journal_context(source_file: str = Query(min_length=1)) -> list[dict[str, Any]]:
    """Return the canonical chunk context for one voice journal."""
    return _domain_call(get_journal_context, source_file, client=create_supabase_client())


@router.get("/journal-actions")
def journal_actions(status: Literal["suggested", "approved", "dismissed"] | None = None) -> list[dict[str, Any]]:
    """List local-only action suggestions and their source evidence."""
    return _domain_call(list_action_items, status, client=create_supabase_client())


@router.post("/journal-actions/{action_id}/review")
def review_journal_action(action_id: str, request: ActionReviewRequest) -> dict[str, Any]:
    """Record a human review decision; this never creates an external task."""
    return _domain_call(review_action_item, action_id, request.status, client=create_supabase_client())


@router.post("/journal-actions/extract")
def extract_journal_actions(request: ActionExtractionRequest) -> dict[str, int]:
    """Run the explicit OpenAI-compatible backfill for current voice journals."""
    import asyncio
    return asyncio.run(extract_current_journals(client=create_supabase_client(), dry_run=request.dry_run))


@router.get("/trigger-words")
def trigger_words() -> list[dict[str, Any]]:
    """List exact-match boost terms, newest first."""
    return knowledge_base.list_trigger_words()


@router.post("/trigger-words")
def add_trigger_word(request: TriggerWordRequest) -> dict[str, Any]:
    """Add an exact-match boost term, treating existing terms as successful."""
    return _domain_call(knowledge_base.add_trigger_word, request.word)


@router.delete("/trigger-words/{word}")
def remove_trigger_word(word: str) -> dict[str, Any]:
    """Remove one exact-match boost term from the dashboard manager."""
    return _domain_call(knowledge_base.remove_trigger_word, word)


@router.get("/retrieval-logs")
def retrieval_logs(limit: int = Query(default=50, ge=1, le=200)) -> list[dict[str, Any]]:
    """Return recent retrieval interactions and their optional user ratings."""
    return (
        create_supabase_client()
        .table("retrieval_logs")
        .select(RETRIEVAL_LOG_FIELDS)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )
