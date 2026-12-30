# ADR-004: Media Storage Providers

- **Status:** Accepted. Replaces the original "Cloudflare R2 for S3-Compatible Media Storage" entry
- **Recorded:** 2026-12-26 (retrospective). The decision was made earlier. This record was written from the code, the design documents and the index entry that already existed.
- **Verified against:** commit `e3602e52`

## Context

The original index entry selected Cloudflare R2. The delivered system handles images, video, voice messages and documents with different processing needs, and the production Compose file mounts an upload volume.

## Decision

- **ImageKit** stores circle attachments when `IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED=true`.
- **Cloudinary** processes video when its credentials are configured.
- **A server volume** is the persistent fallback, with a per-file limit and a capacity limit in `storage.service.ts`.
- **Cloudflare R2** remains an optional adapter that is active only when its credentials are configured.

## Alternatives

- **R2 for every file.** Simple object storage, without the image and video transformations the clients use.
- **Processing video on the VPS.** No external provider, with CPU and disk load on the single server.

## Consequences

- Documents that still name R2 as the primary store describe the earlier plan.
- Several providers mean several credentials, quotas and failure modes.
- Several backend processes on one server can share the local volume. Several servers need object storage, which the `CLOUDFLARE_R2_*` variables enable.
