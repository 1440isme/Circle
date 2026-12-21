import { createCircleSchema, CreateCircleInput } from '@circle/shared';

export { createCircleSchema, CreateCircleInput };

export class CreateCircleDto implements CreateCircleInput {
  name: string;
  avatarUrl?: string;
  isPrivate: boolean;
}
