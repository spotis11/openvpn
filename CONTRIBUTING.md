# contributing

1. Read `docs/architecture.md`.
2. Change catalog data in `data/` and run `node scripts/make-catalogs.mjs`.
3. Run the tests: `node --test core/test` and (after `cd desktop && npm install --ignore-scripts`) `node --test desktop/test`.
4. Keep the UI monochrome. New colors need a design discussion.
5. Never label a simulated session as a real tunnel. Demo paths must not create
   interfaces or route traffic.

Commits follow `type(scope): summary` (for example
`feat(android): add session log`).

By contributing you agree that your work is licensed under the MIT license.
