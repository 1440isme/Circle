# Moment background processing

Issue #152 separates ImageKit metadata verification from Mobile publication. Mobile prepares a center-cropped 720 × 720 JPEG for each photo while the user reviews the capture. The backend checks the JPEG frame dimensions and skips ImageKit pre-transformation for staged uploads already at that size. Photos that could not be prepared locally use ImageKit pre-transformation. Video uses the same Base64 JSON transport and retains its original format and dimensions.

## Publication guarantees

1. A Dual Moment becomes `READY` only after every registered part, including the main and PiP files, is verified at 720 × 720.
2. Retries reuse the same draft and file receipts. The worker retries failed files without touching parts that are already ready.
3. PostgreSQL stores pending files, leases, Moment status, and pending publication. Restarting a backend instance does not discard linked processing work. Moment creation and inbox delivery are deduplicated at the database boundary.

## Current Mobile posting flow

```mermaid
sequenceDiagram
    participant Mobile
    participant Backend
    participant DB as PostgreSQL
    participant ImageKit
    Note over Mobile: Capture in square viewfinder and prepare each photo during review
    Note over Mobile: Tap Post and show owner-only preview as Sending
    Mobile->>Backend: Send each file as Base64 JSON with draft ID and part
    Backend->>ImageKit: Upload bytes and request pre-transformation if needed
    Backend->>DB: Store each file receipt
    Backend-->>Mobile: Return registered media paths
    Mobile->>Backend: Create Moment with the same draft ID
    Backend->>DB: Link receipts and create READY or PROCESSING Moment
    Backend-->>Mobile: Return Moment ID and leave preview in Circle feed
    opt One or more files still need verification
        loop Due files and bounded retry
            Backend->>DB: Claim a due file with a lease
            Backend->>ImageKit: Check file metadata
            Backend->>DB: Record file result and next attempt
        end
        Backend->>DB: Set READY and mark publication pending
    end
    Backend->>DB: Write deduplicated inbox entries
    Backend-->>Mobile: Notify Circle clients to refresh the feed
```

The local preview is visible when the sender taps Post. It uses the captured file already on the device and remains until the server Moment appears in the Circle feed. The app retains the draft and any successful file receipts in the active screen if upload fails. Dual sends the main photo and the PiP photo in parallel, so the slower part determines how long creation must wait. Video bypasses the local JPEG preparation.

### Where the wait remains

| Stage | Work that still runs |
| --- | --- |
| Before or at the start of upload | If the 720 × 720 photo is still being prepared, upload waits for its result. The original photo is sent if local export fails or reaches its deadline. |
| Mobile to backend | The app reads each local file and sends Base64 inside JSON. The full file must reach the backend before the next hop. |
| Backend to ImageKit | The backend submits the bytes to ImageKit. Photos that are already the target size can skip pre-transformation. Unprepared photos still wait for ImageKit's synchronous image pre-transformation inside this request. |
| Moment creation | The app waits for every required upload response, then calls the Moment creation endpoint. |
| Circle feed visibility | A `PROCESSING` Moment waits for all required files to verify. After publication, a Circle client refreshes its feed and then loads the media. |

The `[Moments] Post timing (ms)` line in the Mobile dev log measures the interval from tapping Post to the create response. `upload` includes waiting for local preparation if needed, reading and encoding the file, both network hops, and the upload response. `create` measures the separate Moment creation call. `preparedParts` counts photos prepared locally for the current attempt.

The same log contains `parts.main` and, for Dual, `parts.pip`. Each part records file and Base64 byte counts, time waiting for photo preparation, reading and encoding time, JSON serialization time, and upload request round-trip time. The backend reports body receipt time from entry into the Node upload middleware to completion of the raw body read, handler duration, Base64 decode duration, ImageKit request duration, and any synchronous metadata verification through `Server-Timing`. The body receipt measurement excludes work before Node receives the request, including any preceding proxy buffering. Time outside the controller also includes transport, authentication, JSON parsing, and response handling. ImageKit request duration combines server-to-provider transfer and provider response time. It cannot identify time spent inside ImageKit alone. A reused receipt has no new ImageKit request.

The backend worker logs `moment_publication_timing` with the same shortened draft identifier after publication. `readyObservedMs` is derived from the row timestamp observed before the worker takes the publication lease. A retried publication can update that timestamp, so it is not a historical readiness timestamp. The Mobile log does not measure when another member sees the published Moment. The earlier 32 ms result used mocked ImageKit responses and excluded file transfer from a device.

If the ImageKit upload response already confirms an image is 720 × 720, its receipt is ready immediately. A Moment whose receipts are all ready can return as `READY` from creation. The worker is notified when a Moment is created or retried and checks PostgreSQL every two seconds to recover missed wakeups. File claims expire after 30 seconds. Metadata requests have an eight-second timeout and at most eight attempts per cycle. Delay between attempts grows from two seconds to a maximum of 30 seconds. Publication has a separate 60-second lease. Claim tokens prevent a worker with an expired file lease from overwriting another worker's result.

The author's history polls every three seconds while any loaded Moment is processing. Other members only receive ready Moments. Failed Moments are retried by their author through `POST /moments/:id/retry-processing`. This rechecks the existing asset, including after an ImageKit outage. Replacing permanently invalid media is a separate flow. Older clients and the existing Web upload continue using synchronous verification.

The in-app inbox is durable. An external push is attempted when a unique inbox row is first inserted. A crash between inserting that row and delivering its push may miss that push. Replaying the publication does not send a duplicate. An upload interrupted before the ImageKit receipt is saved can also leave an unlinked provider asset.

- [Worker](../../apps/backend/src/modules/moments/moment-processing.worker.ts)
- [Storage service](../../apps/backend/src/modules/storage/imagekit-storage.service.ts)
- [Moments service](../../apps/backend/src/modules/moments/moments.service.ts)
- [PostgreSQL integration test](../../apps/backend/src/modules/moments/moment-processing.integration.spec.ts)
