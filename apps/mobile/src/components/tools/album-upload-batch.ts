/**
 * Failed-upload batch binding for album uploads (issue #250, review of
 * PR #259).
 *
 * Failed assets are stored together with the album they were uploading
 * TO. The retry action must always target that original album — never
 * whichever album happens to be selected when the user taps retry —
 * otherwise photos silently land in the wrong album after the user
 * navigates away mid-upload or after a failure.
 */

export interface FailedUploadBatch<TAsset = unknown> {
  albumId: string;
  assets: TAsset[];
}

export function createFailedUploadBatch<TAsset>(
  albumId: string,
  assets: TAsset[],
): FailedUploadBatch<TAsset> | null {
  if (assets.length === 0) return null;
  return { albumId, assets: [...assets] };
}

/** The album a retry must upload into: always the batch's own album. */
export function retryTargetAlbumId<TAsset>(batch: FailedUploadBatch<TAsset>): string {
  return batch.albumId;
}

/** The retry bar belongs to the album screen it failed on. */
export function shouldShowRetryBar<TAsset>(
  batch: FailedUploadBatch<TAsset> | null,
  selectedAlbumId: string | null | undefined,
): boolean {
  return Boolean(batch && selectedAlbumId && batch.albumId === selectedAlbumId);
}
