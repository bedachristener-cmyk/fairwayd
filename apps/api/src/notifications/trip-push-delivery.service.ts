import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

import { sendWebPush } from './web-push-transport';

@Injectable()
export class TripPushDeliveryService {
  private readonly logger = new Logger(TripPushDeliveryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async deliverGeneralToUser(
    userId: string, title: string, body: string | null, path: string | null,
    notificationId: string, unreadCount: number,
  ): Promise<void> {
    if (process.env.TRIP_PUSH_DELIVERY_ENABLED !== 'true') return;
    const publicKey = process.env.WEB_PUSH_PUBLIC_KEY;
    const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;
    const subject = process.env.WEB_PUSH_SUBJECT;
    if (!publicKey || !privateKey || !subject) return;
    const user = await this.prisma.user.findUnique({
      where: { id: userId }, select: { pushTripNotifications: true },
    });
    if (!user?.pushTripNotifications) return;
    const safePath = path && !path.startsWith('//') &&
      (path === '/follow-requests' || path === '/feed' ||
        path.startsWith('/feed?') || path.startsWith('/feed#') ||
        (path.startsWith('/u/') && path.length > 3 && !path.slice(3).includes('/')))
      ? path : '/';
    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId }, select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    const payload = JSON.stringify({
      title, body: body || 'You have a new notification.', path: safePath,
      tag: `fairwayd-notification-${notificationId}`, unreadCount,
    });
    await Promise.all(subscriptions.map(async subscription => {
      try {
        await sendWebPush({
          endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth,
        }, payload, { publicKey, privateKey, subject });
      } catch (error) {
        const status = (error as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id, userId } });
        } else {
          this.logger.warn(`General push delivery failed (status ${status ?? 'unknown'})`);
        }
      }
    }));
  }

  async deliverToUser(userId: string, tripId: string, title: string, body?: string | null, itemPath?: string | null, notificationId?: string, unreadCount?: number): Promise<void> {
    if (process.env.TRIP_PUSH_DELIVERY_ENABLED !== 'true') return;
    const publicKey = process.env.WEB_PUSH_PUBLIC_KEY;
    const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;
    const subject = process.env.WEB_PUSH_SUBJECT;
    if (!publicKey || !privateKey || !subject) return;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pushTripNotifications: true },
    });
    if (!user?.pushTripNotifications) return;

    // Recheck current trip membership immediately before delivery. A queued
    // notification must not be sent to someone removed from the trip.
    const currentMembership = await this.prisma.tripMember.findFirst({
      where: { tripId, userId, isGuest: false },
      select: { id: true },
    });
    if (!currentMembership) return;

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    if (!subscriptions.length) return;

    const payload = JSON.stringify({
      title,
      body: body || 'A trip item was updated.',
      path: itemPath && /^\/trips\/[^/#]+#item=[a-zA-Z0-9_-]+$/.test(itemPath) ? itemPath : `/trips/${encodeURIComponent(tripId)}`,
      tag: notificationId ? `fairwayd-notification-${notificationId}` : `fairwayd-trip-${tripId}-${Date.now()}`,
      unreadCount: typeof unreadCount === 'number' ? unreadCount : undefined,
    });
    await Promise.all(subscriptions.map(async subscription => {
      try {
        await sendWebPush({
          endpoint: subscription.endpoint,
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        }, payload, { publicKey, privateKey, subject });
      } catch (error) {
        const status = (error as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.deleteMany({
            where: { id: subscription.id, userId },
          });
        } else {
          this.logger.warn(`Trip push delivery failed (status ${status ?? 'unknown'})`);
        }
      }
    }));
  }
}
