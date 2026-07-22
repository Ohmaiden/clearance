# Clearance

A rights operations console for music licensing. Search a catalogue of 4,800
recordings, check who owns what, and move ownership disputes through a workflow
that will not let you skip a step.

Built with React 19, TypeScript and Vite. No UI library, no CSS framework, no
backend to stand up.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

---

## What this is

Rights administration is a permissions and workflow problem wearing a data
table. Someone has to answer three questions all day:

1. Which recordings are cleared, and for which territories?
2. When two parties both claim the same share, who decides, and on what evidence?
3. Who is allowed to change any of it?

Clearance is a front end for exactly that. Three screens:

- **Overview** — clearance status across the catalogue, disputes by stage, and a
  live operations feed.
- **Catalogue** — the 4,800 recordings, filterable and sortable, 25 at a time.
  Opening a row shows registration detail and the ownership splits.
- **Disputes** — the queue of contested recordings, each one opening into a five
  step resolution workflow.

## What is real and what is simulated

Being straight about this, because it matters when reading the code.

**Simulated:** there is no server. `src/data/` generates the dataset and
`src/api/` stands in for the network.

**Real:** the GraphQL layer is genuine. `graphql-js` parses and validates every
document against the schema in `api/graphql/schema.ts` before a resolver runs, so
a query asking for a field that does not exist fails the same way it would
against a server. Requests have latency, can be cancelled mid flight, and can
fail. Filtering, sorting and paging happen *before* the response is built, so the
client receives 25 rows and a total count, never the full 4,800.

The schema executes in the browser rather than behind an HTTP endpoint. That
keeps `npm run dev` as the only command needed. Pointing at a hosted endpoint
means changing the transport in `api/graphql/client.ts` and deleting
`resolvers.ts`. The documents themselves would not change.

The dataset comes from a seeded pseudo random generator, so every run of the
app, every test and every CI job sees identical data in identical order. There
is no `Math.random` in the generator. Random fixtures make flaky tests.

There is a **Simulate a flaky connection** switch in the header. Turn it on and
roughly a third of requests fail, which is the fastest way to see the error and
retry paths without editing code.

## Running it

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5173 |
| `npm run build` | Typecheck, then production build to `dist/` |
| `npm run typecheck` | TypeScript only, no build output |
| `npm run lint` | ESLint, zero warnings tolerated |
| `npm test` | Unit, integration and accessibility tests, 94 of them |
| `npm run test:watch` | Same, in watch mode |
| `npm run test:e2e` | Playwright end to end suite |

Node 22 or newer. Everything except the end to end suite runs straight after
`npm install`. Playwright needs its browser downloaded once:

```bash
npx playwright install chromium
npm run test:e2e
```

## File structure

```
src/
├── domain/       Types and rules. No React, no fetching, no DOM.
│   ├── types.ts        Rights records, disputes, splits
│   ├── permissions.ts  The role to permission matrix
│   └── workflow.ts     The dispute state machine and its guards
├── data/         The pretend database
│   ├── generate.ts     Seeded dataset generator
│   └── store.ts        In memory store, only the API layer touches it
├── api/          The network boundary
│   ├── client.ts       Latency, cancellation, failure injection
│   ├── rights.ts       Catalogue query engine and its GraphQL calls
│   ├── disputes.ts     Dispute reads, writes and the live feed
│   └── graphql/
│       ├── schema.ts      SDL: types, enums, inputs, connections
│       ├── documents.ts   The operations the console sends, with fragments
│       ├── resolvers.ts   Stands in for a server, deleted when one exists
│       └── client.ts      Parse, validate, execute, error handling
├── hooks/        useAsyncResource, useDebouncedValue, useActivityStream
├── state/        Session (who you are) and toasts
├── components/   Shared UI: table states, pagination, drawer, pills
│   ├── ErrorBoundary.tsx   Catches a render crash, keeps a way out
│   └── RouteAnnouncer.tsx  Tells screen readers the page changed
├── features/     One folder per screen
├── test/         Render helper and the axe accessibility suite
└── styles/       Design tokens, base, components
```

The rule the structure enforces: **domain rules do not import React, and React
components do not contain domain rules.** A permission change is one line in
`permissions.ts`. A workflow change is one function in `workflow.ts`. Neither
requires opening a component.

## Decisions, and why

### Loading and refreshing are different states

`useAsyncResource` distinguishes four states, not three:

```
loading     first fetch, nothing on screen yet, show skeletons
refreshing  a later fetch, old data still visible, dim it slightly
success     data is current
error       last attempt failed, offer a retry
```

Collapsing `refreshing` into `loading` is the common shortcut, and it makes the
table blank out on every keystroke in the search box. Keeping the previous rows
visible while the next page loads is the difference between a tool that feels
solid and one that feels like it is thrashing.

### Requests are cancelled, not just ignored

Every fetch gets an `AbortController`. When the query changes, the in flight
request is aborted rather than left to resolve and overwrite newer data. Without
this, typing quickly can land results out of order and show you page 2 of a
search you already moved on from.

### Denied actions are disabled, not hidden

`PermissionButton` keeps the control in the DOM, marks it `aria-disabled`, and
attaches a note naming which roles *can* perform it. Hiding the button leaves
someone hunting for a feature they were told exists. Showing it greyed with
"Viewer cannot resolve disputes. Available to: Rights manager, Administrator"
tells them who to ask.

Use the **Acting as** dropdown in the header to see the same screen through each
role.

### The workflow rules are pure functions

`advance()` in `workflow.ts` takes a dispute and returns a new one. It never
mutates its input and never touches React. Every rule (two evidence items before
review, an outcome and 24 characters of reasoning before closing, permission
checks at each step) is a unit test with no rendering involved.

`blockingReason()` is the same logic used to *explain* the block, so the message
on screen and the rule that enforces it can never drift apart.

### Ownership splits get their own visual

Every recording's ownership is drawn as a segmented bar, coloured by party role,
with the percentages listed underneath. Roughly one record in forty has splits
that do not total 100, and those are flagged in words as well as colour.

This is deliberate. A silent rounding error in a splits table is how royalties
end up in the wrong account, so the interface refuses to round it away. There is
an **Unbalanced splits only** filter to find them.

### GraphQL errors are not the same as network errors

A GraphQL service answers 200 OK and puts refusals in an `errors` array. Code
that checks only the transport treats that as success and renders an empty
table with no explanation.

`execute()` handles both shapes. A transport failure throws `ApiError`; a
populated `errors` array throws `GraphQLRequestError`, which keeps the
structured errors for anything that wants to inspect them. There is an
`allowPartial` option for the case GraphQL is specifically built for: a response
carrying data *and* errors, where showing most of a screen beats showing none.

### Filters are omitted, not sent as "ALL"

The internal query engine uses `'ALL'` as its no constraint sentinel. The schema
does not: every filter field is nullable, and the client drops the field
entirely. Omission is how GraphQL expresses "no opinion". A magic string would
have to be understood by both sides and kept in sync forever.

### Offset paging, not cursors

Cursor paging is the GraphQL default answer and it is the wrong one here. The
console lets an operator jump straight to page 47, and a cursor cannot express
that without walking every page in between. `PageInfo` carries a page number and
a page count, which is what the control on screen actually needs.

Cursors would be right if this were an infinite feed. It is a table with a page
picker.

### A crash on one screen does not take the console with it

`ErrorBoundary` sits above the router. Without it, one thrown error during
render unmounts the entire tree and leaves a white page with no way back. With
it, the operator gets an explanation and two ways out.

It is the only class component in the codebase. Error boundaries have no hook
equivalent, because `getDerivedStateFromError` has no hook API. That is a
deliberate exception, not a leftover.

### Refs are written in effects, never during render

Two hooks hold a value in a ref so that a changing prop does not tear down a
subscription or retrigger a fetch. Both write to the ref inside an effect.

Writing `ref.current = value` in the render body is a common shortcut and it is
not safe: React can render a component without committing it, so the ref ends up
holding a value from a render that never happened. ESLint's `react-hooks/refs`
rule catches this, which is a good argument for having the linter in CI rather
than trusting review to spot it.

### Pagination collapses, and says what it is showing

192 pages does not mean 192 buttons. `paginationRange()` keeps the first page,
the last page, and a window around the current one, with static ellipses that
are never focusable buttons that do nothing.

The summary line ("Showing 51 to 75 of 4,800 records") sits in a polite live
region, so a screen reader user hears the page change rather than guessing.

## Accessibility

Treated as part of the build, not a pass at the end.

- Skip link to the main region, first thing in the tab order
- Drawers move focus in on open, trap Tab while open, return focus on close,
  and close on Escape
- `aria-sort` on sortable table headers, updated as the direction flips
- `aria-current="step"` on the dispute stepper, with the state of every other
  step available to a screen reader
- Live regions on pagination summaries and toasts
- Status is never carried by colour alone: pills carry their own label, and
  clearance status uses a square marker against the round one used by priority
- Visible focus rings everywhere, never removed
- `prefers-reduced-motion` respected
- Tables use `<caption>` and `scope`, and every control has a real label
- Route changes announce the new screen and move focus to the main region,
  because a single page app is otherwise silent when the content swaps

The end to end suite includes keyboard only paths, because those are the ones
that break silently during a refactor.

## Testing

94 unit, integration and accessibility tests across 11 files, plus an end to
end suite.

| Layer | Where | What it covers |
| --- | --- | --- |
| Unit | `domain/*.test.ts` | Permission matrix, workflow guards, immutability |
| Unit | `api/*.test.ts` | Query engine, paging maths, cancellation, failure |
| Unit | `api/graphql/client.test.ts` | Schema validity, document validation, variables, error shapes |
| Unit | `lib.test.ts` | Range summaries, page collapsing |
| Integration | `features/**/*.test.tsx` | Real user paths through the rendered UI |
| Integration | `components/*.test.tsx` | Pagination behaviour and its ARIA contract |
| Accessibility | `test/accessibility.test.tsx` | axe across every screen, plus loading and error states |
| End to end | `e2e/*.spec.ts` | Full flows in a browser, including keyboard only |

The integration tests render with a `role` prop, so the same flow can be run as
a viewer and as a rights manager to prove the permission gating is real rather
than decorative.

CI runs typecheck, lint, tests and build on every push, with end to end in a
separate job.

### Why the accessibility tests are split in two

axe catches mechanical failures: missing labels, broken ARIA references,
controls with no accessible name. It cannot tell you whether the focus order
makes sense or whether a live region says something a person can act on. Those
are in `e2e/accessibility.spec.ts` as keyboard only paths.

Colour contrast is switched off in the jsdom suite deliberately. jsdom has no
paint step, so axe cannot read a computed colour and the rule passes without
checking anything. Contrast belongs in a real browser, which is where the
Playwright suite runs.

## Known limits

- No persistence. Refreshing the page resets any dispute you moved.
- The activity feed is generated client side on a timer. A real one would be a
  WebSocket or an EventSource, but the subscribe and unsubscribe shape in
  `subscribeActivity` is the same, so the consuming hook would not change.
- Splits can be viewed but not edited. The **Amend splits** button opens a
  confirmation and nothing more.
- The audit log permission exists in the matrix but has no screen behind it.
- Territory data is a list of codes, not a real rights grant model with
  overlapping windows and carve outs.
- Response types in `graphql/documents.ts` are hand written. A larger project
  would generate them from the schema with GraphQL Code Generator.

## Licence

MIT. See [LICENSE](LICENSE).
