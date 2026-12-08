import { SetPasswordDtoInput } from '@circle/shared';

export class SetPasswordDto implements SetPasswordDtoInput {
  newPassword!: string;
  confirmPassword!: string;
  otpCode!: string;
}
