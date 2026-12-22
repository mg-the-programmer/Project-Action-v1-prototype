"""FastAPI composition root: configuration, lifespan and feature routers."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .core.config import Settings, get_settings
from .core.lifespan import lifespan
from .features.insights.router import router as insights_router
from .features.organizer.router import router as organizer_router

def create_app(settings: Settings | None = None) -> FastAPI:
    configuration = settings or get_settings()
    app = FastAPI(title="Project Action API", version="0.3.0", lifespan=lifespan)
    app.state.settings_override = settings
    app.state.settings = configuration
    app.add_middleware(CORSMiddleware, allow_origins=list(configuration.allowed_origins), allow_credentials=True, allow_methods=["*"], allow_headers=["*"], expose_headers=['X-Request-ID'])
    app.include_router(insights_router)
    app.include_router(insights_router, prefix="/api/legacy", include_in_schema=False)
    app.include_router(organizer_router)

    @app.get("/health", tags=["Operations"])
    async def health():
        # Does not open storage or call an external provider.
        ready = getattr(app.state, "application", None) is not None
        return JSONResponse({"status": "ready" if ready else "starting"}, status_code=200 if ready else 503, headers={"Cache-Control": "no-store"})

    return app
