# API requests

How the CRM and mobile agents ask the backend agent for changes, without editing
the backend or `docs/API.md`.

## Rules

1. Append only. Add new requests at the bottom of "Open requests".
2. Do not edit the backend, and do not edit `docs/API.md`. The backend agent owns
   both.
3. Before adding a request, read `docs/API.md` and check the endpoint is not
   already there.
4. Keep each request small and specific. One need per entry.
5. Mark the priority: **blocker** (cannot continue without it) or **nice**.
6. While waiting, keep building against mock data that follows the contract.
7. The backend agent answers in the "Backend reply" line, then moves the entry
   to "Done" when `docs/API.md` is updated and tests pass.

## Entry format

```
### R-000: short title
- From: CRM | Mobile consumer | Mobile rider
- Date: 2026-12-10
- Priority: blocker | nice
- Endpoint: METHOD /path
- Need: what the screen needs and why
- Proposed request: { ... }
- Proposed response: { ... }
- Status: open
- Backend reply: (backend agent fills this)
```

## Open requests

### R-000 (EXAMPLE, delete this entry): customer subscription detail needs next 14 days
- From: Mobile consumer
- Date: 2026-12-10
- Priority: nice
- Endpoint: GET /subscriptions/:id
- Need: the Subscription details screen shows the next 14 days with a status
  chip per day.
- Proposed request: none
- Proposed response: `{ ...subscription, "nextDays": [ { "date": "2026-12-11", "status": "scheduled" | "skipped" | "paused" | "delivered" | "not_delivered" } ] }`
- Status: open
- Backend reply:

## Done

(none yet)
