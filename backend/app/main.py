from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .routers import meetings, recordings, stream, users

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="LinkUp API",
    description="FastAPI backend for the LinkUp video conferencing platform (Zoom clone)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(meetings.router)
app.include_router(recordings.router)
app.include_router(stream.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
