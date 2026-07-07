"""Server-side Stream Video REST client.

Host controls (mute all, remove participant) and cloud recording are executed
from the backend with a server JWT, so they work regardless of the caller's
in-call permissions. The API secret never leaves this process.
"""

import json
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import List, Optional

import jwt
from fastapi import HTTPException

from .config import settings

BASE_URL = "https://video.stream-io-api.com/api/v2/video"
CALL_TYPE = "default"


def _server_token() -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "server": True,
            "iat": int(now.timestamp()) - 60,
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        settings.stream_api_secret,
        algorithm="HS256",
    )


def _request(method: str, path: str, body: Optional[dict] = None) -> dict:
    if not settings.stream_api_key or not settings.stream_api_secret:
        raise HTTPException(status_code=503, detail="Stream API credentials are not configured")

    url = f"{BASE_URL}{path}?api_key={settings.stream_api_key}"
    req = urllib.request.Request(
        url,
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={
            "Authorization": _server_token(),
            "stream-auth-type": "jwt",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            return json.loads(res.read().decode() or "{}")
    except urllib.error.HTTPError as exc:
        try:
            detail = json.loads(exc.read().decode()).get("message", "Stream API error")
        except Exception:
            detail = "Stream API error"
        raise HTTPException(status_code=exc.code, detail=detail)
    except urllib.error.URLError:
        raise HTTPException(status_code=502, detail="Could not reach the Stream API")


def get_or_create_call(code: str, created_by_id: str) -> dict:
    return _request(
        "POST", f"/call/{CALL_TYPE}/{code}", {"data": {"created_by_id": created_by_id}}
    )


def mute_users(
    code: str,
    muted_by_id: str,
    user_ids: Optional[List[str]] = None,
    audio: bool = True,
    video: bool = False,
) -> dict:
    body: dict = {"muted_by_id": muted_by_id, "audio": audio, "video": video}
    if user_ids:
        body["user_ids"] = user_ids
    else:
        body["mute_all_users"] = True
    return _request("POST", f"/call/{CALL_TYPE}/{code}/mute_users", body)


def block_user(code: str, user_id: str) -> dict:
    """Kicks the user out of the call and prevents rejoining this call."""
    return _request("POST", f"/call/{CALL_TYPE}/{code}/block", {"user_id": user_id})


def start_recording(code: str) -> dict:
    return _request("POST", f"/call/{CALL_TYPE}/{code}/start_recording", {})


def stop_recording(code: str) -> dict:
    return _request("POST", f"/call/{CALL_TYPE}/{code}/stop_recording", {})


def list_recordings(code: str) -> List[dict]:
    return _request("GET", f"/call/{CALL_TYPE}/{code}/recordings").get("recordings", [])
