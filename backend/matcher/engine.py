"""INCEPTRON adapter for one private instance of the pinned Resume Matcher API."""

import asyncio
import os
import socket
import sys
from pathlib import Path
from threading import Thread

os.environ["LITELLM_LOCAL_MODEL_COST_MAP"] = "True"
os.environ["LITELLM_TELEMETRY"] = "False"
os.environ["DO_NOT_TRACK"] = "1"
sys.path.insert(
    0, str(Path(__file__).resolve().parents[2] / "scratch/matcher/apps/backend")
)


def run() -> None:
    import uvicorn
    from app import llm
    from app.database import MasterResumeLimitError, db
    from app.main import app
    from app.routers.resumes import download_resume_pdf
    from app.schemas import ResumeData
    from app.schemas.models import PrintSettings, TemplateSettings
    from fastapi import HTTPException
    from fastapi.responses import JSONResponse
    from pydantic import BaseModel, Field
    from qwen import complete
    from starlette.requests import Request

    secret = os.environ.pop("MATCHER_SERVICE")
    external = os.getenv("MATCHER_EXTERNAL") == "yes"
    original_route = llm._route_acompletion

    async def route(config, transport, **params):
        if (
            config.provider == "ollama"
            and config.model == "qwen3-vl:2b"
            and (config.api_base or "").rstrip("/")
            in ("", "http://localhost:11434", "http://127.0.0.1:11434")
            and not config.reasoning_effort
        ):
            return await complete(config.model, **params)
        return await original_route(config, transport, **params)

    llm._route_acompletion = route

    class ImportMaster(BaseModel):
        name: str = Field(min_length=1, max_length=100)
        original: str = Field(min_length=1, max_length=50000)
        data: ResumeData

    @app.post("/portal/import")
    async def copy_master(item: ImportMaster) -> dict:
        try:
            row = await db.create_resume_atomic_master(
                content=item.original,
                original_markdown=item.original,
                title=item.name,
                filename=item.name + ".txt",
                processed_data=item.data.model_dump(mode="json"),
                processing_status="ready",
                replay_if=lambda existing: existing.get("content") == item.original,
            )
        except MasterResumeLimitError as exc:
            raise HTTPException(
                409, "This workspace already has five masters."
            ) from exc
        return {"id": row["resume_id"]}

    @app.get("/portal/pdf/{resume_id}")
    async def export_version(resume_id: str):
        row = await db.get_resume(resume_id)
        if not row:
            raise HTTPException(404, "Resume unavailable.")
        saved = TemplateSettings.model_validate(row.get("template_settings") or {})
        args = saved.model_dump(exclude={"margins", "spacing", "fontSize", "listStyle"})
        args.update(
            {"margin" + k.title(): v for k, v in saved.margins.model_dump().items()}
        )
        args.update(
            {"list" + k.title(): v for k, v in saved.listStyle.model_dump().items()}
        )
        args.update(
            saved.fontSize.model_dump(exclude={"base"}),
            fontSize=saved.fontSize.base,
            sectionSpacing=saved.spacing.section,
            itemSpacing=saved.spacing.item,
            lineHeight=saved.spacing.lineHeight,
        )
        return await download_resume_pdf(resume_id, PrintSettings.model_validate(args))

    @app.middleware("http")
    async def provider_policy(request: Request, call_next):
        # Keep college work offline. No credential inheritance from the portal host.
        path = request.url.path.rstrip("/")
        if not external and ("chatgpt" in path or path.startswith("/auth/")):
            return JSONResponse(
                {"detail": "External sign-in is disabled for this workspace."}, 403
            )
        if request.method in ("PUT", "POST", "PATCH") and path.startswith(
            "/api/v1/config/"
        ):
            if not external and path.endswith("/api-keys"):
                return JSONResponse(
                    {"detail": "Use a local model in this workspace."}, 403
                )
            if path.endswith(("/llm-api-key", "/llm-test")):
                try:
                    payload = await request.json() if await request.body() else {}
                    if not isinstance(payload, dict):
                        raise TypeError()
                except (TypeError, ValueError):
                    return JSONResponse({"detail": "Invalid settings."}, 400)
                if not external:
                    model = str(payload.get("model") or "")
                    base = payload.get("api_base") or ""
                    if (
                        payload.get("provider") not in (None, "ollama", "agent")
                        or payload.get("api_key")
                        or "cloud" in model.lower()
                        or not isinstance(base, str)
                        or base.rstrip("/")
                        not in ("", "http://127.0.0.1:11434", "http://localhost:11434")
                    ):
                        return JSONResponse(
                            {
                                "detail": "Choose local Ollama or agent mode for private work."
                            },
                            403,
                        )
        return await call_next(request)

    async def protected(scope, receive, send) -> None:
        if scope["type"] == "http":
            prefix = "/" + secret
            if not scope["path"].startswith(prefix + "/"):
                await JSONResponse({"detail": "Unauthorized"}, 401)(
                    scope, receive, send
                )
                return
            scope["path"] = scope["path"][len(prefix) :]
            scope["raw_path"] = scope["path"].encode()
        await app(scope, receive, send)

    async def serve() -> None:
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(
            uvicorn.Config(
                protected,
                interface="asgi3",
                access_log=False,
                log_level="error",
                proxy_headers=False,
                ws="none",
            )
        )
        task = asyncio.create_task(server.serve(sockets=[sock]))
        while not task.done() and not server.started:
            await asyncio.sleep(0.1)
        if not server.started:
            await task
            raise SystemExit(1)
        print("PORT", sock.getsockname()[1], flush=True)

        def watch_parent() -> None:
            sys.stdin.buffer.read()
            server.should_exit = True

        Thread(target=watch_parent, daemon=True).start()
        await task

    asyncio.run(serve())


if __name__ == "__main__":
    if "--mcp" in sys.argv:
        from app.mcp_server.server import main

        main()
    else:
        run()
