# CapTable-Dashboard

## Session Startup
Run `git pull` at the start of each session.

## Stack
- Frontend: React + TypeScript + Vite + shadcn/ui + Tailwind + recharts
- Backend: Go + chi + pgxpool + PostgreSQL
- Auth: PaperOS SSO (JWT tokens, same pattern as Portfolio-Dashboard)

## Dev
- Frontend: `bun install && bun dev` (proxies /api → localhost:8083)
- Backend: `cd cmd/captable-api && go run .`
- DB: set DATABASE_URL in .env

## Concepts
- Workspace: one company's cap table
- ShareClass: equity class (Common, Preferred, Options, Warrants, SAFEs)
- Round: named funding round with valuation data
- Stakeholder: equity holder (founder, investor, employee, advisor, option pool)
- Holding: a stakeholder's position in a share class, optionally tied to a round
