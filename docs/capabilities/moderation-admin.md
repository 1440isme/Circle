# Moderation & Admin Capabilities

## Admin Portal (M9.2)

The Web application uses the existing `/login` form for User and Admin accounts. A verified Admin lands at `/admin/dashboard`. The administration pages are `/admin/dashboard`, `/admin/users`, `/admin/users/:id`, and `/admin/circles`. Direct requests require a valid Admin session before the server renders the page.

Admin access requires an activated account with global role `ADMIN` and a configured `JWT_ACCESS_SECRET` of at least 32 characters. The Next.js server sets an HttpOnly, SameSite=Strict session cookie, with Secure enabled in production outside loopback. Browser requests use same-origin Admin API routes. The backend checks the current database role and Redis session on each Admin request. Sign-out removes the server-side session immediately. Admin bearer tokens are rejected by user APIs. The Web login endpoint applies a Redis attempt limit per account and uses Turnstile when configured.

| Method | Endpoint | Function |
|---|---|---|
| POST | `/api/v1/auth/web-login` | Authenticate Web users and issue an Admin session when eligible |
| GET | `/api/v1/admin/session` | Verify the active Admin session and identify the signed-in account |
| DELETE | `/api/v1/admin/session` | Revoke the active Admin session |
| GET | `/api/v1/admin/metrics` | Overview and seven rolling 24-hour message buckets |
| GET | `/api/v1/admin/growth` | Circle engagement and cohort outcomes by date range |
| GET | `/api/v1/admin/users` | Search and paginate by email, user ID, display name, or handle |
| GET | `/api/v1/admin/users/:id` | View up to 50 Circle memberships and 50 recent account status events |
| PATCH | `/api/v1/admin/users/:id/status` | Suspend or restore an account |
| GET | `/api/v1/admin/circles` | Search and paginate by Circle name or handle |

The two activity cards count accounts with refresh-token sessions created in the preceding 24 hours and 30 days. These counts measure session creation, which includes token rotation. Active Circles are Circles with at least one undeleted message in the prior 30 days.

Suspension and restoration require a reason and the target account email as confirmation. A serializable transaction checks that an active Admin remains, updates the account, revokes refresh sessions and deactivates push device registrations on suspension, and appends the audit record and system inbox notification. Token revision checks prevent old sessions from becoming valid after restoration. Existing Socket.IO connections in the account's personal room are disconnected on suspension. A suspended recipient can read the notification after access is restored.

```mermaid
sequenceDiagram
    actor Admin
    participant Portal as Admin Portal
    participant API as Admin API
    participant DB as PostgreSQL
    participant WS as Socket.IO
    Admin->>Portal: Choose account action and confirm email and reason
    Portal->>API: PATCH account status
    API->>DB: Verify Admin and update account in a transaction
    DB-->>API: Commit status, audit and notification
    opt Account suspended
        API->>WS: Disconnect the personal room
    end
    API-->>Portal: Updated account status
```

## Dashboard reporting

The `/admin/dashboard` route uses data from PostgreSQL. The report offers 7-, 30-, and 90-day presets and a custom inclusive date range of up to 366 days. Periods use Vietnam time and can be grouped by calendar day, Monday-start week, or calendar month. Edge periods include only dates in the selected range.

- **New Circles:** Circle records created in the selected interval.
- **Engaged Circles:** At least two distinct members sent an undeleted message, voted, or submitted a calendar RSVP within the period.
- **Activated within 7 days:** Circles that meet the engagement condition in the first seven days after creation, divided by new Circles with seven full days of observation.
- **Returned in week two:** Activated Circles that meet the engagement condition again in days 8–14, divided by activated Circles with 14 full days of observation.

Activation and return are assigned to a Circle's creation cohort. Their observation windows can extend past the selected end date, up to the report run time. The table shows the eligible denominator and displays a dash when the denominator is zero. It uses current persisted activity records. A Web signup link carries a campaign code. Mobile uses the same code through a Circle signup deep link. Registration associates new accounts with an active campaign and Circle creation inherits the creator's source. Existing records without a source remain unattributed. The Admin interface presents platform reporting on one Dashboard; acquisition activities are managed outside the portal. Counts describe attribution and do not estimate causal lift.

## Community safety

On Web and Mobile, members can report messages from their action menus and Moments from the viewer. Circle and member reports use the same case queue. The server verifies Circle membership, target visibility, and the preview fingerprint before storing the reported item and the neighboring messages explicitly selected by the reporter. The queue groups repeat submissions by Circle and target and counts each reporter once per open case. Threat reports are prioritized for human review.

Admin claims a case, requests more information, dismisses it, warns the account, removes the content, or suspends the account after confirmation. Members can see the status and supply a requested note in Settings → Help. The accused does not receive the reporter's identity. Decision actions write an audit entry and persist the relevant notifications in the same transaction. Account suspension uses the shared account-status operation and references the case ID.

Evidence is visible through the case viewer, with each access logged. Evidence content expires 30 days after closure. The assigned reviewer can put a hold on live evidence during an appeal and release that hold with an audit reason. The backend purges expired evidence while preserving the decision history. Rollout coverage is messages, Moments, members, and Circles. [Issue #134](https://github.com/1440isme/Circle/issues/134)

## Support and feedback

Members open **Settings → Help** on Web or Mobile, choose help or feedback, and submit a subject and message. They can only read and reply to their own requests. Admin opens **Support and feedback**, filters the queue by type and status, replies, or sends a final response and resolves. A staff response assigns the request and changes it to Waiting for user. A member reply returns it to Needs attention. Resolved requests retain their conversation history and cannot accept further replies until the assigned Admin reopens them with a reason visible to the member. Admin can explicitly claim an unassigned request before replying; another administrator cannot process an assigned request. [Issue #135](https://github.com/1440isme/Circle/issues/135)

The Admin header displays the current navigation title. Users, Circles, moderation, and support all render the same `AdminList` component, including desktop columns, mobile cards, loading/empty/error states and pagination. `AdminFilterBar` and `AdminSelect` provide the shared horizontal toolbar. The support detail separates conversation and reply composition from case metadata and assignment, following Carbon data table and Intercom inbox guidance. Current totals and open work are labeled separately from counts for the selected date range.
