import { PresignedUploadInput, DirectUploadInput } from '@circle/shared';
import { StorageFolder } from '@circle/types';

export class PresignedUploadDto implements PresignedUploadInput {
  folder!: StorageFolder;
  circleId?: string;
  fileName!: string;
  contentType!: string;
  fileSize?: number;
}

export class DirectUploadDto implements DirectUploadInput {
  folder!: StorageFolder;
  circleId?: string;
  fileName!: string;
  contentType!: string;
  base64Data!: string;
  key?: string;
  squareMoment?: true;
  momentDraftId?: string;
  momentPart?: "main" | "pip";
}
