# ADR-002: Prisma ORM for PostgreSQL Data Access

- **Status:** Accepted
- **Recorded:** 2026-12-26 (retrospective). The decision was made earlier. This record was written from the code, the design documents and the index entry that already existed.
- **Verified against:** commit `e3602e52`

## Context

The domain is relational: a user joins many circles, a message belongs to a channel and a member, and an RSVP is unique per event, user and occurrence date. Several operations must write related rows together.

## Decision

Use PostgreSQL 16 with Prisma. `apps/backend/prisma/schema.prisma` is the schema source, and versioned migrations live beside it. Composite unique keys enforce one RSVP per occurrence and one receipt per reader. Dependent writes use Prisma transactions.

## Alternatives

- **TypeORM.** Integrates with NestJS decorators, with weaker inference for partial selections.
- **A document database.** Nested documents duplicate membership data because one user belongs to many circles.

## Consequences

- Query results are typed from the schema.
- Foreign keys cannot express that a sender and a channel share a circle. The chat service checks this before writing.
- Schema changes need a migration that is compatible with rollback.
