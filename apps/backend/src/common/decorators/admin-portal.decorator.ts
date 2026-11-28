import { SetMetadata } from '@nestjs/common';

export const ADMIN_PORTAL_KEY = 'admin-portal';
export const AdminPortal = () => SetMetadata(ADMIN_PORTAL_KEY, true);
