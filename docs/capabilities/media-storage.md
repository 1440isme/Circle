# Media & Storage Capabilities

Capabilities governing object storage on Cloudflare R2, image transformations, presigned upload URLs, fault-tolerant batch uploading, and lifecycle management.

---

## Capabilities in this Cluster

| ID | Title | Actor | Status |
|---|---|---|---|
| `CAP-MEDIA-01` | Presigned Upload URL Generation | Authenticated User | Implemented |
| `CAP-MEDIA-02` | Media Delivery via CDN | Public / Authenticated | Implemented |
| `CAP-MEDIA-03` | Resilient Batch Upload & Progressive Commit | Authenticated User | Implemented |

---

## CAP-MEDIA-01 — Presigned Upload URL Generation

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Authenticated User | Web / Mobile file upload triggers | ❌ No | ✅ Complete |

### Description
As an authenticated user, I can request a presigned upload URL so that my client can upload images or audio files directly to Cloudflare R2 without routing heavy binaries through the API server.

### Acceptance Criteria
- Request specifies file type, file size, and upload category (`avatars`, `posts`, `albums`, `chat`, `files`).
- Direct SigV4 signed PUT URL expiring in 15 minutes.
- Returns presigned PUT URL and final public CDN URL.

### API Contract
- `POST /api/v1/storage/presigned-url` (Bearer Auth) → `200 OK` `{ uploadUrl, publicUrl, key, method: 'PUT' }`

---

## CAP-MEDIA-03 — Resilient Batch Upload & Progressive Commit

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Authenticated User | Web & Mobile Album multi-upload | ❌ No | ✅ Complete |

### Description
When uploading multiple high-resolution photos simultaneously (e.g. 10–50 photos), network conditions can degrade or drop mid-transfer. CIRCLE implements a fault-tolerant batch upload architecture:

1. **Concurrency Pool (Limit = 3–4)**:
   - Client limits concurrent PUT requests to Cloudflare R2 to 3 workers.
   - Prevents bandwidth saturation on mobile LTE/5G connections and reduces timeout spikes.

2. **`Promise.allSettled` Pipeline**:
   - Individual upload errors do not abort or cancel other photos currently transferring.
   - Network dropouts on specific images are caught gracefully without crashing the upload process.

3. **Progressive Commit**:
   - Rather than waiting for the entire set to finish before calling the backend API, successful uploads are committed incrementally to the database (`addPhotosApi` / `addPhotosMutation`).
   - Photos appear in the album immediately as they complete transfer, giving the user instant feedback.

4. **Retry Mechanism & Offline Queue**:
   - **Web**: Failed files are kept in component state (`failedUploadFiles: File[]`). A notification banner displays `"Thử lại (X ảnh)"` allowing one-click retry of only the failed items without re-compressing or re-picking.
   - **Mobile**:
     - Pre-flight network connectivity check (`/health` ping) prevents launching uploads when offline.
     - Failed or interrupted image URIs are persisted to local storage (`circle_pending_uploads_{circleId}_{albumId}`).
     - When the user returns to the album, a persistent banner offers `"Thử lại"` to resume remaining photos.

---

## Cloudflare R2 Lifecycle Rules Configuration

To keep storage costs optimal and eliminate orphaned binaries from aborted uploads, configure the following Lifecycle Rules in the Cloudflare Dashboard:

### 1. Abort Incomplete Multipart Uploads (Crucial)
- **Problem**: When a large multipart upload is interrupted by closing the browser or network disconnect, uncommitted chunks remain stored in R2 and incur storage costs.
- **Rule Configuration**:
  - Open **Cloudflare Dashboard** → **R2** → Select bucket (`circle-production` / `circle-staging`).
  - Navigate to **Settings** → **Object lifecycle rules** → Click **Add rule**.
  - **Rule Name**: `abort-incomplete-multipart-7d`
  - **Action**: Check `Abort incomplete multipart uploads`.
  - **Days after initiation**: `7` (or `3` days for high-traffic environments).

### 2. Auto-Expire Temporary Files (`temp/`)
- **Prefix**: `temp/`
- **Rule Configuration**:
  - **Rule Name**: `auto-expire-temp-uploads`
  - **Prefix filter**: `temp/`
  - **Action**: `Delete object`.
  - **Age**: `1` to `7` days.
- **Purpose**: Any scratch, preview, or temporary conversion buffer uploaded under `temp/` is automatically reclaimed without requiring application-level cron jobs.

### 3. Permanent Folders
- Folders such as `albums/`, `avatars/`, `chat/`, `files/` contain canonical media referenced by PostgreSQL records.
- Deletion is triggered through application cascade handlers (e.g. `deletePhoto`, `deleteAlbum`) or optional periodic reconciliation scripts comparing R2 object keys against database URIs.


## Circle Media, Files & Links

- `GET /api/v1/circles/:circleId/media-hub?tab=media|files|links` requires Circle membership. Pages contain up to 30 matching items and return `nextCursor` and `hasAny`. Omit the cursor for the first page. Requests without a tab keep the legacy three-array response and the shared window of 300 candidate messages.
- Supply `senderId`, `from` (inclusive), `to` (exclusive for ISO timestamps), `q` for links and files, or `fileType` for files. Calendar dates without timestamps remain inclusive. The clients send their local day boundaries as ISO timestamps.
- A sender payload exposes only the member ID, account ID, nickname, display name and avatar. Media items specify `mediaKind` as `image` or `video`.
- An open preview resolves its selected ID against live query data and closes after removal or a failed access check.
