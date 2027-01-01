import { Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  desc,
  eq,
  inAppNotifications,
  isNull,
  notificationPreferences,
  sql,
} from '@g-health/database';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import type { NotificationCategory } from './notification-outbox.service';

export interface NotificationPreferencesView {
  appointmentsEnabled: boolean;
  guardianEnabled: boolean;
  pharmacyEnabled: boolean;
  vaultEnabled: boolean;
  jivaEnabled: boolean;
  accountEnabled: boolean;
  careAlertsEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  timezone: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferencesView = {
  appointmentsEnabled: true,
  guardianEnabled: true,
  pharmacyEnabled: true,
  vaultEnabled: true,
  jivaEnabled: true,
  accountEnabled: true,
  careAlertsEnabled: true,
  pushEnabled: true,
  inAppEnabled: true,
  quietHoursStart: null,
  quietHoursEnd: null,
  timezone: 'Asia/Kolkata',
};

@Injectable()
export class NotificationCentreService {
  constructor(private readonly dbService: DatabaseService) {}

  async list(
    actor: AuthenticatedUser,
    query: { limit: number; offset: number; category?: NotificationCategory; unreadOnly?: boolean },
  ) {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const conditions = [
          eq(inAppNotifications.recipientId, actor.id),
          isNull(inAppNotifications.archivedAt),
        ];
        if (query.category) {
          conditions.push(eq(inAppNotifications.category, query.category));
        }
        if (query.unreadOnly) {
          conditions.push(isNull(inAppNotifications.readAt));
        }

        const items = await tx
          .select({
            id: inAppNotifications.id,
            category: inAppNotifications.category,
            title: inAppNotifications.title,
            safeBody: inAppNotifications.safeBody,
            resourceType: inAppNotifications.resourceType,
            resourceId: inAppNotifications.resourceId,
            deepLink: inAppNotifications.deepLink,
            readAt: inAppNotifications.readAt,
            createdAt: inAppNotifications.createdAt,
          })
          .from(inAppNotifications)
          .where(and(...conditions))
          .orderBy(desc(inAppNotifications.createdAt))
          .limit(query.limit)
          .offset(query.offset);

        return { items, limit: query.limit, offset: query.offset };
      },
    );
  }

  async getUnreadCount(actor: AuthenticatedUser): Promise<{ unreadCount: number }> {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const [row] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(inAppNotifications)
          .where(
            and(
              eq(inAppNotifications.recipientId, actor.id),
              isNull(inAppNotifications.archivedAt),
              isNull(inAppNotifications.readAt),
            ),
          );
        return { unreadCount: Number(row?.count ?? 0) };
      },
    );
  }

  async markRead(actor: AuthenticatedUser, notificationId: string) {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();
        const updated = await tx
          .update(inAppNotifications)
          .set({ readAt: now, updatedAt: now })
          .where(
            and(
              eq(inAppNotifications.id, notificationId),
              eq(inAppNotifications.recipientId, actor.id),
              isNull(inAppNotifications.archivedAt),
            ),
          )
          .returning({ id: inAppNotifications.id, readAt: inAppNotifications.readAt });
        if (updated.length === 0) {
          throw new NotFoundException('Notification not found.');
        }
        return updated[0]!;
      },
    );
  }

  async markAllRead(actor: AuthenticatedUser): Promise<{ updatedCount: number }> {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();
        const updated = await tx
          .update(inAppNotifications)
          .set({ readAt: now, updatedAt: now })
          .where(
            and(
              eq(inAppNotifications.recipientId, actor.id),
              isNull(inAppNotifications.archivedAt),
              isNull(inAppNotifications.readAt),
            ),
          )
          .returning({ id: inAppNotifications.id });
        return { updatedCount: updated.length };
      },
    );
  }

  /**
   * Soft-deletes (archives) a notification strictly for its owner,
   * preserving audit history without physically removing rows.
   */
  async archive(actor: AuthenticatedUser, notificationId: string) {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();
        const updated = await tx
          .update(inAppNotifications)
          .set({ archivedAt: now, updatedAt: now })
          .where(
            and(
              eq(inAppNotifications.id, notificationId),
              eq(inAppNotifications.recipientId, actor.id),
              isNull(inAppNotifications.archivedAt),
            ),
          )
          .returning({ id: inAppNotifications.id, archivedAt: inAppNotifications.archivedAt });
        if (updated.length === 0) {
          throw new NotFoundException('Notification not found.');
        }
        return { archived: true, id: updated[0]!.id, archivedAt: updated[0]!.archivedAt };
      },
    );
  }

  async getPreferences(actor: AuthenticatedUser): Promise<NotificationPreferencesView> {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const [row] = await tx
          .select()
          .from(notificationPreferences)
          .where(eq(notificationPreferences.userId, actor.id))
          .limit(1);
        if (!row) return { ...DEFAULT_NOTIFICATION_PREFERENCES };
        return {
          appointmentsEnabled: row.appointmentsEnabled,
          guardianEnabled: row.guardianEnabled,
          pharmacyEnabled: row.pharmacyEnabled,
          vaultEnabled: row.vaultEnabled,
          jivaEnabled: row.jivaEnabled,
          accountEnabled: row.accountEnabled,
          careAlertsEnabled: row.careAlertsEnabled,
          pushEnabled: row.pushEnabled,
          inAppEnabled: row.inAppEnabled,
          quietHoursStart: row.quietHoursStart,
          quietHoursEnd: row.quietHoursEnd,
          timezone: row.timezone,
        };
      },
    );
  }

  async updatePreferences(
    actor: AuthenticatedUser,
    patch: Partial<NotificationPreferencesView>,
  ): Promise<NotificationPreferencesView> {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const current = await this.getPreferences(actor);
        const next: NotificationPreferencesView = { ...current, ...patch };
        const now = new Date();
        await tx
          .insert(notificationPreferences)
          .values({
            userId: actor.id,
            ...next,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: notificationPreferences.userId,
            set: { ...next, updatedAt: now },
          });
        return next;
      },
    );
  }
}
