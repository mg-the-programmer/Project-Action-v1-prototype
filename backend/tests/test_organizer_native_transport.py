"""Opt-in real socket checks for Scribe's idle and whole-operation deadlines."""
from __future__ import annotations

import asyncio
import json
import os
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
import httpx

from backend.app.features.organizer.providers import ConfiguredProviders
from backend.app.features.organizer.service import Upload


@contextmanager
def delayed_provider(delay):
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            self.rfile.read(int(self.headers["Content-Length"]))
            time.sleep(delay)
            body = json.dumps({"text": "The orchard was quiet.", "words": [
                              {"text": "The orchard was quiet.", "start": 4, "end": 9}]}).encode()
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    worker = threading.Thread(target=lambda: server.serve_forever(poll_interval=.01), daemon=True)
    worker.start()
    try:
        async def transport(url, **kwargs):
            async with httpx.AsyncClient(timeout=None) as client:
                return await client.post(f"http://127.0.0.1:{server.server_port}/v1/speech-to-text", **kwargs)
        yield ConfiguredProviders(transport, env={"ELEVENLABS_API_KEY": "fictional-local-key"})
    finally:
        server.shutdown()
        server.server_close()
        worker.join(timeout=1)


@pytest.mark.skipif(os.environ.get("ORGANIZER_RUN_SLOW_NATIVE_TEST") != "1", reason="Opt-in native transport test takes 310 seconds")
def test_scribe_native_transport_survives_more_than_five_minutes_of_silence():
    with delayed_provider(310) as provider:
        result = asyncio.run(provider.transcribe(
            Upload("orchard.wav", "audio/wav", b"fictional recording")))
    assert result["text"] == "The orchard was quiet."
    assert result["segments"] == [{"text": "The orchard was quiet.", "start": 4, "end": 9}]


def test_native_socket_is_cancelled_by_whole_operation_deadline(monkeypatch):
    real_timeout = asyncio.timeout
    deadlines = []

    def shortened_deadline(seconds):
        deadlines.append(seconds)
        return real_timeout(.1)

    monkeypatch.setattr(asyncio, "timeout", shortened_deadline)
    with delayed_provider(.25) as provider:
        with pytest.raises(TimeoutError):
            asyncio.run(provider.transcribe(
                Upload("orchard.wav", "audio/wav", b"fictional recording")))
    assert deadlines == [600]
