export const NOTIFICATION_CATEGORIES = [
  'trip', 'comments', 'postLikes', 'commentLikes', 'follows', 'activity',
] as const;
export type NotificationCategory = typeof NOTIFICATION_CATEGORIES[number];
export type NotificationChannelSettings = { inApp: boolean; push: boolean };
export type NotificationCategorySettings = Record<NotificationCategory, NotificationChannelSettings>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationCategorySettings = {
  trip: { inApp: true, push: true },
  comments: { inApp: true, push: true },
  postLikes: { inApp: true, push: false },
  commentLikes: { inApp: true, push: false },
  follows: { inApp: true, push: true },
  activity: { inApp: true, push: false },
};

export function categoryForNotificationType(type: string): NotificationCategory {
  if (type.startsWith('trip_')) return 'trip';
  if (type === 'post_comment' || type === 'comment_reply') return 'comments';
  if (type === 'post_like') return 'postLikes';
  if (type === 'comment_like') return 'commentLikes';
  if (type.includes('follow')) return 'follows';
  return 'activity';
}

export function normalizeNotificationPreferences(value: unknown): NotificationCategorySettings {
  const data = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  const result = {} as NotificationCategorySettings;
  for (const category of NOTIFICATION_CATEGORIES) {
    const stored = data[category];
    const settings = stored && typeof stored === 'object' && !Array.isArray(stored)
      ? stored as Record<string, unknown> : {};
    const defaults = DEFAULT_NOTIFICATION_PREFERENCES[category];
    const inApp = typeof settings.inApp === 'boolean' ? settings.inApp : defaults.inApp;
    const push = typeof settings.push === 'boolean' ? settings.push : defaults.push;
    result[category] = { inApp, push: inApp && push };
  }
  return result;
}
