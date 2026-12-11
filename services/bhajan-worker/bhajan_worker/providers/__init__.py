"""Provider adapters. Each declares what it really supports; callers must check `capabilities` first."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Protocol


@dataclass(frozen=True)
class Capabilities:
    name: str
    cover: bool              # follows a supplied vocal recording
    keeps_source_vocal: bool # the output contains the ORIGINAL voice unchanged (never true for singing synthesis)
    melody_fidelity: str     # 'unverified' | 'verified' | 'style_only'
    languages: tuple[str, ...]
    verified_by_execution: bool


@dataclass(frozen=True)
class CoverRequest:
    source_audio: Path
    caption: str
    lyrics: str
    language: str            # 'hi', 'gu', 'en', ...
    duration_s: float
    cover_strength: float
    seed: int | None = None
    steps: int | None = None  # inference steps override (None = the model's own default, 8 for turbo)


@dataclass(frozen=True)
class CoverResult:
    audio_path: Path
    provider: str
    model: str
    settings: dict
    elapsed_s: float


class CoverProvider(Protocol):
    capabilities: Capabilities

    def generate_cover(self, req: CoverRequest, out_dir: Path) -> CoverResult: ...
