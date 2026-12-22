"""Style presets used by the worker: one per style the app offers (apps/mobile/src/features/bhajan/bhajan-catalogue.ts).
tests/test_styles.py fails if the app adds or renames a style and this table is not updated, so a request the app can
make never reaches the worker as an 'unknown style'. `caption` is the text prompt for AI engines; it never names a
real singer. The synthesiser renders only some instruments; the rest are listed in the job report as not rendered."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Style:
    id: str
    instruments: tuple[str, ...]
    rhythm: str            # 'free' | 'keherwa' | 'sankirtan' | 'dadra'
    density: str           # 'sparse' | 'medium' | 'full'
    caption: str
    mood: str


STYLES: dict[str, Style] = {
    "braj": Style("braj", ('harmonium', 'tabla', 'tanpura', 'manjira'), "keherwa", "medium",
                   "traditional Braj devotional bhajan, heartfelt, clear pronunciation, gentle harmonium and tabla, Hindi devotional singing, no electronic drums", "devotional"),
    "krishna": Style("krishna", ('harmonium', 'bansuri', 'tanpura', 'tabla'), "dadra", "medium",
                   "peaceful Krishna bhajan, soft bansuri, tanpura drone, calm and sweet, Hindi devotional singing, no electronic drums", "peaceful"),
    "radha": Style("radha", ('harmonium', 'bansuri', 'tanpura', 'manjira'), "dadra", "medium",
                   "tender Radha Rani bhajan, loving and gentle, soft harmonium and bansuri, Hindi devotional singing, no electronic drums", "devotional"),
    "temple": Style("temple", ('harmonium', 'mridangam', 'kartal', 'bells'), "sankirtan", "full",
                   "Vrindavan temple kirtan, call and response, kartal and mridangam, sacred atmosphere, Hindi devotional singing, no electronic drums", "joyful"),
    "classical": Style("classical", ('tanpura', 'harmonium', 'tabla', 'sarangi'), "free", "sparse",
                   "classical Indian devotional, spacious, tanpura drone, subtle tabla, Hindi devotional singing, no electronic drums", "meditative"),
    "mahamantra": Style("mahamantra", ('harmonium', 'kartal', 'mridangam', 'chorus'), "sankirtan", "full",
                   "Hare Krishna maha-mantra kirtan, building energy, mridangam and kartal, Hindi devotional singing, no electronic drums", "joyful"),
    "rasik": Style("rasik", ('harmonium', 'tabla', 'tanpura', 'sarangi'), "free", "sparse",
                   "rasik bhajan, intimate and slow, expressive harmonium, Hindi devotional singing, no electronic drums", "longing"),
    "morning": Style("morning", ('tanpura', 'bansuri', 'harmonium', 'bells'), "free", "sparse",
                   "morning devotional, gentle sunrise feeling, tanpura and soft bansuri, Hindi devotional singing, no electronic drums", "peaceful"),
    "aarti": Style("aarti", ('harmonium', 'dholak', 'manjira', 'bells'), "keherwa", "full",
                   "evening aarti, steady rhythm, temple bells, dholak and manjira, Hindi devotional singing, no electronic drums", "devotional"),
    "viraha": Style("viraha", ('harmonium', 'sarangi', 'tanpura', 'bansuri'), "free", "sparse",
                   "emotional viraha bhajan, yearning, slow, sarangi and bansuri, Hindi devotional singing, no electronic drums", "longing"),
    "sankirtan": Style("sankirtan", ('dholak', 'kartal', 'manjira', 'harmonium'), "sankirtan", "full",
                   "energetic sankirtan, fast, group response, dholak and kartal, Hindi devotional singing, no electronic drums", "joyful"),
    "meditative": Style("meditative", ('tanpura', 'bells', 'bansuri'), "free", "sparse",
                   "meditative mantra chanting, drone, very sparse, no percussion, Hindi devotional singing, no electronic drums", "meditative"),
    "gujarati": Style("gujarati", ('harmonium', 'dholak', 'manjira', 'tabla'), "keherwa", "medium",
                   "Gujarati devotional bhajan, sweet, simple, dholak and harmonium, Hindi devotional singing, no electronic drums", "joyful"),
    "folk": Style("folk", ('dholak', 'harmonium', 'manjira', 'bansuri'), "keherwa", "medium",
                   "folk devotional, rustic and warm, dholak and manjira, Hindi devotional singing, no electronic drums", "joyful"),
    "acoustic": Style("acoustic", ('guitar', 'bansuri', 'tanpura', 'piano'), "free", "medium",
                   "modern acoustic devotional, soft guitar, bansuri, warm and minimal, Hindi devotional singing, no electronic drums", "peaceful"),
    "ashtayam": Style("ashtayam", ('tanpura', 'harmonium', 'tabla', 'bansuri'), "free", "sparse",
                   "Ashtayam-inspired devotional, slow, spacious, reverent, Hindi devotional singing, no electronic drums", "devotional"),
}


def get_style(style_id: str) -> Style:
    try:
        return STYLES[style_id]
    except KeyError as e:
        raise ValueError(f"unknown style {style_id!r}; available: {sorted(STYLES)}") from e
