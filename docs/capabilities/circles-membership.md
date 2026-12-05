# Circles & Membership Capabilities

Capabilities governing circle spaces, channel creation, invite codes, and community membership management.

---

## Capabilities in this Cluster

| ID | Title | Actor | Status |
|---|---|---|---|
| `CAP-CIRCLE-01` | Circle Creation & Customization | User | Planned |
| `CAP-CIRCLE-02` | Invite Code Generation & Joining | User | Planned |
| `CAP-CIRCLE-03` | Role & Permission Assignment | Circle Owner/Admin | Planned |

---

## CAP-CIRCLE-01 — Circle Creation & Customization

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Authenticated User | Web (`/circle/create`) / Mobile | ❌ No | 🚧 WIP |

### Description
As an authenticated user, I can create a new circle with name, description, and privacy level (Public / Private) so that I can organize a community space.

### Acceptance Criteria
- When a user creates a circle, they are automatically designated as `OWNER`.
- System creates default `#general` text channel and `#lounge` voice room.

### API Contract
- `POST /api/v1/circles` (Bearer Auth) → `201 Created` `{ id, name, handle, role: "OWNER" }`

## Circle Settings & Capacity Governance

- **General Information (`Thông tin chung` / `General`):** Any member of a Circle can edit its display name, avatar, and chat theme color (`PATCH /api/v1/circles/:id`).
- **Circle Setup (`Thiết lập Vòng tròn` / `Circle Setup`):** Restricted to the Circle `OWNER` only (hidden from non-owners in Web and Mobile UI, enforced on the backend).
- **Member Capacity (`2–50`, default `50`):** Every Circle has a minimum limit of 2 and a maximum limit of 50 members (default 50; legacy `null` values in storage resolve to 50). Updating `maxMembers` cannot go below the current member count.
- **Shared Member Invitation Picker:** Creating a Circle and inviting members inside Circle Settings share the same `CircleMemberPicker` component on Web and Mobile.
- **Destructive / Chat History Actions:** On both Web and Mobile, Disband Circle (Owner only) resides inside Circle Setup (`Thiết lập Vòng tròn`); Clear Chat History (FOR_ME only with confirmation dialog) and Leave Circle reside inside Notifications & Privacy (`Thông báo & Quyền riêng tư`). On Mobile, member roster search is omitted in favor of the direct invitation flow.

## Invitations to an Existing Circle

On Web and Mobile, Circle management sends an in-app invitation to the selected accounts. Sending an invitation does not add anyone to the member list. Each recipient uses the Join action on their own notification. Circle capacity is checked again when the recipient joins.

- `POST /api/v1/circles/:id/members` sends invitations and requires the sender to be a Circle member.
- `POST /api/v1/circles/member-invitations/:notificationId/accept` accepts an invitation owned by the authenticated account. The notification carries no shared invite code. The membership and invitation consumption are saved in the same transaction.

## Membership Lifecycle & Group Data Access Rules

- **Group-owned data principle:** All Circle data (Messages, Moments, Albums, Photos, Calendar Events, Polls, Planning Sheets, Expenses, Secret Messages, etc.) belongs to the Circle, not to individual membership sessions.
- **Soft membership status (`MemberStatus`):** `CircleMember.status` tracks `ACTIVE`, `LEFT`, and `REMOVED` (with `leftAt` / `removedAt` timestamps). Leaving or removing a member updates `status` in place instead of hard-deleting the row, preventing cascading deletion of historical Messages, Reactions, Calendar Events, Planning Sheets, and Poll Votes.
- **Membership audit history:** `CircleMembershipHistory` records every `JOINED`, `LEFT`, `REMOVED`, and `REJOINED` transition with `actorUserId` and timestamp.
- **ACTIVE-only access enforcement (API + Realtime):**
  - Only `ACTIVE` members can read or mutate Circle resources across Circles, Chat, Moments, Circle Tools, Calls, Storage (private attachments), Notifications, and Moderation.
  - When a member leaves or is removed, `ChatGateway.revokeUserFromCircle` immediately evicts all of their active sockets from `circle:<id>` and `channel:<id>` rooms and emits `circle:membership-revoked`.
  - When a new or returning member joins (`ACTIVE`), they gain full access to all historical Circle data (including data created before joining or during absence) without duplicating records; `clearedChatAt` is reset on rejoin and `ChatGateway.grantUserToCircle` re-attaches active sockets to `circle:<id>`.
