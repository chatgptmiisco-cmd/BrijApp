# ADR-003 — Owner theme palettes supersede the spec §4.1 palette

- **Status:** Accepted (owner instruction) · **Review:** Phase 02 design review
- **Context:** Spec §4.1 proposed ivory `#FAF5E9` / maroon `#742C32` / gold `#A57937`. The owner's
  later palette sheet (`docs/design-references/theme-palettes.png`) defines four themes — Vrindavan
  (default), Shyam (dark), Radha Rani (rose), Govardhan (nature) — and the owner's prompt states that
  the latest instructions win.
- **Decision:** Record the owner's swatches verbatim in `packages/design-tokens` (`themePalettes`).
  Phase 02 derives semantic tokens (background, surface, primary, accent, text, border, status,
  gradients) from them and builds the theme engine plus a System (follow device) mode.
- **Consequences:** The five swatches per theme are not role-labelled in the source image; the order
  `[background, primary, accent, surface, ink/secondary]` is an inference to be confirmed in Phase 02.
  Every theme's text/background pairs must be checked against WCAG 2.2 AA; failing pairs are adjusted
  and documented here rather than shipped. Gold must not be used as low-contrast body text.
