"""Thin Supabase client for the worker (PostgREST RPC + Storage over HTTPS). The service-role key lives only in the
worker's environment (Modal secret or a local shell), never in the mobile app. The worker can only do what the
`bhajan_worker_*` SQL functions allow, plus read the source recording and write the output file."""
from __future__ import annotations

import os
from typing import Any, Protocol

import requests

BUCKET = "bhajans"


class Backend(Protocol):
    def rpc(self, name: str, payload: dict) -> Any: ...
    def select(self, table: str, params: dict) -> list[dict]: ...
    def download(self, path: str) -> bytes: ...
    def upload(self, path: str, data: bytes, content_type: str) -> None: ...
    def delete(self, path: str) -> None: ...


class SupabaseBackend:
    def __init__(self, url: str | None = None, service_key: str | None = None, timeout: int = 60):
        self.url = (url or os.environ.get("SUPABASE_URL", "")).rstrip("/")
        self.key = service_key or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
        if not self.url or not self.key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the worker environment")
        self.timeout = timeout
        # Legacy JWT service key: apikey + Bearer. New-style secret key (sb_secret_...): it is NOT a JWT, so it goes in the
        # apikey header only and the gateway maps it to the service role (sending it as a Bearer token is rejected).
        self.h = {"apikey": self.key} if self.key.startswith("sb_secret_") else {"apikey": self.key, "Authorization": f"Bearer {self.key}"}

    def rpc(self, name: str, payload: dict) -> Any:
        r = requests.post(f"{self.url}/rest/v1/rpc/{name}", json=payload, headers={**self.h, "Content-Type": "application/json"}, timeout=self.timeout)
        r.raise_for_status()
        return r.json() if r.content else None

    def select(self, table: str, params: dict) -> list[dict]:
        r = requests.get(f"{self.url}/rest/v1/{table}", params=params, headers=self.h, timeout=self.timeout)
        r.raise_for_status()
        return r.json()

    def download(self, path: str) -> bytes:
        r = requests.get(f"{self.url}/storage/v1/object/{BUCKET}/{path}", headers=self.h, timeout=300)
        r.raise_for_status()
        return r.content

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        r = requests.post(f"{self.url}/storage/v1/object/{BUCKET}/{path}", data=data, headers={**self.h, "Content-Type": content_type, "x-upsert": "true"}, timeout=300)
        r.raise_for_status()

    def delete(self, path: str) -> None:
        r = requests.delete(f"{self.url}/storage/v1/object/{BUCKET}/{path}", headers=self.h, timeout=self.timeout)
        if r.status_code not in (200, 204, 404):
            r.raise_for_status()
