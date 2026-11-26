# Claude Code — Mera Braj

Follow `AGENTS.md` (canonical rules) and the documents it names. Read `docs/DEVELOPMENT_PROGRESS.md`
first to see what is done, what is only "implemented — verification pending", and what is blocked, so
work can resume without repeating it.

When implementing: follow the same acceptance and evidence process as any contributor. When
reviewing: inspect the code independently and prioritise data integrity, offline recovery, GPS
accuracy limits, access control, community safety, payment correctness and maintainability; report
findings with severity, evidence, reproduction, location and a recommended fix. Never claim
production readiness from static inspection; mark unavailable tests `NOT RUN`. Do not rewrite
unrelated code or change product scope. Do not edit `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`
or `docs/ROADMAP.md` unless the owner asks — record conflicts in `docs/KNOWN_LIMITATIONS.md`.
