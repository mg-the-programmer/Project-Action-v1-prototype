"""Real Uvicorn requests keep private source names and search text out of logs."""
from __future__ import annotations

import asyncio
import socket

import httpx
import uvicorn

from backend.app.main import app


def test_native_uvicorn_access_log_redacts_source_name_and_query(tmp_path, monkeypatch, caplog):
    monkeypatch.setenv("ORGANIZER_DIRECTORY", str(tmp_path))
    monkeypatch.setenv("ACTION_WORKSPACE_STORAGE", "local")

    async def exercise():
        listener = socket.socket()
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        server = uvicorn.Server(uvicorn.Config(
            app, log_config=None, access_log=True, lifespan="on"))
        running = asyncio.create_task(server.serve(sockets=[listener]))
        try:
            for _ in range(100):
                if server.started:
                    break
                if running.done():
                    await running
                await asyncio.sleep(.01)
            assert server.started
            async with httpx.AsyncClient() as client:
                assert (await client.get(f"http://127.0.0.1:{port}/api/workspace")).status_code == 200
                assert (await client.get(f"http://127.0.0.1:{port}/api/workspace", headers={'Origin': 'https://foreign.example'})).status_code == 403
                response = await client.get(f"http://127.0.0.1:{port}/api/sources/private-source-title?query=private-reflection-text")
                assert response.status_code == 404
        finally:
            server.should_exit = True
            await asyncio.wait_for(running, 5)
            listener.close()

    with caplog.at_level("INFO", logger="uvicorn.access"):
        asyncio.run(exercise())
    access = [record.getMessage() for record in caplog.records if record.name == "uvicorn.access"]
    assert access and any("/api/sources/:id" in message for message in access)
    polling = [message for message in access if '/api/workspace' in message]
    assert len(polling) == 1 and '403' in polling[0]
    assert all(
        "private-source-title" not in message and "private-reflection-text" not in message for message in access)
