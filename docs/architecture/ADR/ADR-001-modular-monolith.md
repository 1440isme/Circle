# ADR-001: Modular Monolith Architecture over Microservices

- **Status:** Accepted
- **Recorded:** 2026-12-26 (retrospective). The decision was made earlier. This record was written from the code, the design documents and the index entry that already existed.
- **Verified against:** commit `e3602e52`

## Context

Two engineers build a backend that covers accounts, circles, chat, calls, moments, group tools, moderation and support. Most operations read or write circle membership, so domains share one transactional data set.

## Decision

Keep one NestJS application with one module per domain under `apps/backend/src/modules`. Controllers stay thin, services own business rules, and modules expose only the services they export.

## Alternatives

- **Microservices.** Independent deployment, at the cost of service discovery, distributed transactions and several pipelines for a two-person team.
- **Unstructured Express application.** Less framework code, with no enforced module boundary.

## Consequences

- One build, one test run and local transactions across domains.
- Any backend change redeploys the whole application.
- `circle-tools` grew into the largest module and had to be split into internal services (`8c59d352`). Module size needs watching.
