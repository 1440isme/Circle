jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

import * as nodemailer from 'nodemailer';
import { MailService } from './mail.service';

describe('MailService', () => {
  const makeConfig = (values: Record<string, any>) => ({
    get: jest.fn((key: string, def?: any) => (key in values ? values[key] : def)),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns false when SMTP is unconfigured', async () => {
    const svc = new MailService(makeConfig({}) as any);
    expect(svc.isConfigured()).toBe(false);
    expect(await svc.sendOtpVerification('a@b.com', '123456')).toBe(false);
    expect(await svc.sendPasswordResetOtp('a@b.com', '654321')).toBe(false);
  });

  it('sends OTP verification and password reset emails when configured and handles SMTP failures', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'm1' });
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });

    const svc = new MailService(
      makeConfig({ SMTP_HOST: 'smtp.test', SMTP_PORT: 465, SMTP_USER: 'u', SMTP_PASS: 'p', SMTP_FROM: 'Circle <c@test>' }) as any,
    );
    expect(svc.isConfigured()).toBe(true);
    expect(await svc.sendOtpVerification('a@b.com', '123456', 'Alice', 'en')).toBe(true);
    expect(await svc.sendPasswordResetOtp('a@b.com', '654321', 'Alice', 'vi')).toBe(true);
    expect(sendMail).toHaveBeenCalledTimes(2);

    sendMail.mockRejectedValueOnce(new Error('smtp down'));
    expect(await svc.sendOtpVerification('a@b.com', '111111')).toBe(false);
    sendMail.mockRejectedValueOnce(new Error('smtp down'));
    expect(await svc.sendPasswordResetOtp('a@b.com', '222222')).toBe(false);
  });
});
