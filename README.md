# PermitFlow

A small **permit-to-work** approval system. A requester files a work permit, it
moves through a **supervisor → safety-officer** approval chain, and every step is
recorded in an immutable audit trail.

![PermitFlow dashboard — permits across the approval lifecycle](docs/dashboard.jpg)

It's a compact but realistic example of the kind of workflow you find in
enterprise line-of-business apps: a clear domain model, a state machine with
role-based rules, validation, and a history you can't tamper with — built with a
typed front end and back end and a test suite.

> This is a demo project. All permits, names and locations are fictional; it is
> not connected to any real site, company or system.

## What it does

- **File a permit** — title, work type (electrical, hot work, confined space, …),
  risk level, location and dates.
- **Approval chain** — a submitted permit waits for a supervisor, then for a
  safety officer. Either can reject with a reason, sending it back to the
  requester to revise and resubmit.
- **Lifecycle** — `Draft → Awaiting supervisor → Awaiting safety officer →
  Approved → In progress → Closed`, plus `Rejected` and `Cancelled`.
- **Role-based actions** — the buttons you see depend on who you are and what
  state the permit is in. A role switcher lets you step into each role to try it.
- **Audit trail** — who did what, when, with the before/after status and any
  comment. The status and its history are written in one transaction, so they
  can never drift apart.

![A permit after full approval, with its audit trail](docs/permit-detail.jpg)

## The workflow

```
          submit            approve             approve
 DRAFT ──────────▶ PENDING_SUPERVISOR ─────▶ PENDING_SAFETY ─────▶ APPROVED
   │                      │  reject               │  reject            │ activate
   │ cancel               ▼                        ▼                   ▼
   ▼                   REJECTED ◀───────────────────                 ACTIVE
 CANCELLED               │ revise                                      │ close
                         └──────────▶ DRAFT                            ▼
                                                                     CLOSED
```

The whole thing is one transition table in
[`server/src/domain/workflow.ts`](server/src/domain/workflow.ts) — which role may
do which action from which state, and where it lands. The engine is **pure** (no
database, no clock of its own), so the rules are easy to read and easy to test.

## Tech stack

| Layer    | Choice |
|----------|--------|
| Language | TypeScript, end to end |
| Back end | Node + Express, SQLite (better-sqlite3) |
| Front end| React 18 + Vite |
| Tests    | Vitest + Supertest |

The project is an npm workspaces monorepo: [`server/`](server) (API + workflow
engine) and [`web/`](web) (React client).

## Running it locally

Requires **Node 20+**.

```bash
npm install
npm run dev
```

That starts the API on `http://localhost:4000` and the web app on
`http://localhost:5173` (Vite proxies `/api` to the server). The database is
seeded with a handful of demo permits the first time it runs.

Other useful commands:

```bash
npm test            # run the server test suite
npm run build       # type-check and build both workspaces
npm run seed        # reseed demo data
```

## API

| Method & path | Does |
|---------------|------|
| `GET /api/permits` | List permits (optional `?status=`) |
| `POST /api/permits` | Create a draft |
| `GET /api/permits/:id?role=` | One permit, with the actions that role can take and its history |
| `PATCH /api/permits/:id` | Edit a draft |
| `POST /api/permits/:id/actions` | Apply a workflow action `{ action, role, actor, comment }` |
| `GET /api/permits/:id/history` | The audit trail |

Invalid moves are refused with a meaningful status: `403` for the wrong role,
`409` for an action that doesn't apply to the current state, `400` for bad input
or a missing rejection comment.

## Project layout

```
permitflow/
├── server/
│   └── src/
│       ├── domain/        # types + the pure workflow engine
│       ├── repository/    # SQL data access
│       ├── routes/        # Express routes + request validation
│       ├── db/            # SQLite setup + demo seed
│       └── app.ts         # Express app factory (used by tests too)
│   └── test/              # workflow unit tests + API integration tests
└── web/
    └── src/
        ├── components/    # list, detail, form, timeline, role switcher
        ├── api.ts         # typed fetch wrapper
        └── App.tsx        # views and state
```

## Ideas for extending it

- Real authentication instead of the role switcher.
- Attachments (gas-test certificates, method statements).
- Email/notification when a permit is waiting on you.
- Configurable approval chains per work type or risk level.

## License

MIT — see [LICENSE](LICENSE).
