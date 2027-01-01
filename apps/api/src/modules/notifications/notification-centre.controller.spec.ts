import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { NotificationCentreController } from './notification-centre.controller';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationCentreService,
} from './notification-centre.service';

const USER_A: AuthenticatedUser = {
  id: '10000000-0000-4000-8000-000000000001',
  firebaseUid: 'uid-a',
  fullName: 'Test User',
  phone: '+917013010045',
  email: null,
  status: 'active',
  roles: ['PATIENT'],
  onboardingCompleted: true,
  patientProfileId: '30000000-0000-4000-8000-000000000009',
};

const NOTIF_ID = '30000000-0000-4000-8000-000000000001';

describe('NotificationCentreController', () => {
  const mockSvc = {
    list: jest.fn(),
    getUnreadCount: jest.fn(),
    markRead: jest.fn(),
    markAllRead: jest.fn(),
    archive: jest.fn(),
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
  } as unknown as NotificationCentreService;

  const controller = new NotificationCentreController(mockSvc);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates pagination, category, and unreadOnly query filters', async () => {
    (mockSvc.list as jest.Mock).mockResolvedValue({ items: [], limit: 10, offset: 0 });
    await controller.list(USER_A, { limit: '10', offset: '0', category: 'guardian', unreadOnly: 'true' });
    expect(mockSvc.list).toHaveBeenCalledWith(USER_A, {
      limit: 10,
      offset: 0,
      category: 'guardian',
      unreadOnly: true,
    });

    expect(() => controller.list(USER_A, { limit: '100' })).toThrow(BadRequestException);
    expect(() => controller.list(USER_A, { category: 'invalid_cat' })).toThrow(BadRequestException);
  });

  it('enforces UUID validation and owner isolation (NotFoundException on wrong user)', async () => {
    expect(() => controller.markRead(USER_A, 'not-a-uuid')).toThrow(BadRequestException);
    expect(() => controller.archive(USER_A, 'not-a-uuid')).toThrow(BadRequestException);

    (mockSvc.markRead as jest.Mock).mockRejectedValueOnce(new NotFoundException('Notification not found.'));
    await expect(controller.markRead(USER_A, NOTIF_ID)).rejects.toThrow(NotFoundException);

    (mockSvc.archive as jest.Mock).mockResolvedValueOnce({
      archived: true,
      id: NOTIF_ID,
      archivedAt: new Date(),
    });
    const archived = await controller.archive(USER_A, NOTIF_ID);
    expect(archived.archived).toBe(true);
  });

  it('returns unread count, marks all read, and validates preferences updates', async () => {
    (mockSvc.getUnreadCount as jest.Mock).mockResolvedValue({ unreadCount: 3 });
    expect(await controller.unreadCount(USER_A)).toEqual({ unreadCount: 3 });

    (mockSvc.markAllRead as jest.Mock).mockResolvedValue({ updatedCount: 3 });
    expect(await controller.markAllRead(USER_A)).toEqual({ updatedCount: 3 });

    (mockSvc.getPreferences as jest.Mock).mockResolvedValue(DEFAULT_NOTIFICATION_PREFERENCES);
    expect((await controller.getPreferences(USER_A)).timezone).toBe('Asia/Kolkata');

    expect(() => controller.updatePreferences(USER_A, { quietHoursStart: '25:99' })).toThrow(BadRequestException);
    (mockSvc.updatePreferences as jest.Mock).mockResolvedValue({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
    });
    const updated = await controller.updatePreferences(USER_A, {
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
    });
    expect(updated.quietHoursStart).toBe('22:00');
  });
});
