"""Check composition and endpoint discovery independently of live integrations."""
from fastapi.testclient import TestClient

from backend.app.application import create_app
from backend.app.core.config import REPOSITORY_ROOT, Settings, get_settings


def test_factory_owns_workspace_lifespan_and_reports_readiness(tmp_path):
    app = create_app(Settings(organizer_directory=tmp_path))
    assert not (tmp_path / "workspace.sqlite").exists()
    with TestClient(app, base_url="http://127.0.0.1:8000") as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ready"}
        assert response.headers["cache-control"] == "no-store"
        assert client.get("/api/workspace").json()["sources"] == []
        store = app.state.store
    import pytest
    import sqlite3
    with pytest.raises(sqlite3.ProgrammingError):
        store.read()


def test_feature_routes_are_documented_and_have_unique_operation_ids(tmp_path):
    schema = create_app(Settings(organizer_directory=tmp_path)).openapi()
    paths = schema["paths"]
    required = {"/api/workspace": "get", "/api/upload": "post", "/api/items/{item_id}": "patch",
                "/api/sources/{source_id}/audio": "get", "/api/notion/sync": "post",
                "/api/ask": "post", "/api/restore": "post", "/search": "post"}
    for path, method in required.items():
        assert paths[path][method]["tags"]
    assert "/api/{path}" not in paths
    assert not any(path.startswith("/api/legacy") for path in paths)
    operations = [operation["operationId"] for path in paths.values() for operation in path.values()]
    assert len(operations) == len(set(operations))


def test_relative_workspace_configuration_stays_at_repository_root(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("ORGANIZER_DIRECTORY", ".local/alternate")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:3000, http://127.0.0.1:3000/")
    settings = get_settings()
    assert settings.organizer_directory == REPOSITORY_ROOT / ".local" / "alternate"
    assert settings.allowed_origins == ("http://localhost:3000", "http://127.0.0.1:3000")
