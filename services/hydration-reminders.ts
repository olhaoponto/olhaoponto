import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getBahiaDate } from '../utils/work-time';
import { hydrationReminderTimes, type HydrationSettings } from '../utils/hydration';

export const HYDRATION_CHANNEL_ID = 'hidratacao';
export const HYDRATION_CATEGORY_ID = 'hidratacao';
export const HYDRATION_QUICK_ACTION_ID = 'bebi-200-ml';
export const HYDRATION_NOTIFICATION_TYPE = 'hydration-reminder';

export async function prepareHydrationNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(HYDRATION_CHANNEL_ID, {
      name: 'Hidratação',
      description: 'Lembretes suaves para beber água.',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      vibrationPattern: [0, 180],
      bypassDnd: false,
    });
  }
  await Notifications.setNotificationCategoryAsync(HYDRATION_CATEGORY_ID, [{
    identifier: HYDRATION_QUICK_ACTION_ID,
    buttonTitle: 'Bebi 200 ml',
    options: { opensAppToForeground: false },
  }]);
  const permissions = await Notifications.getPermissionsAsync();
  if (permissions.status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  }
  return true;
}

export async function cancelHydrationReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled
    .filter((notification) => notification.content.data?.type === HYDRATION_NOTIFICATION_TYPE)
    .map((notification) => Notifications.cancelScheduledNotificationAsync(notification.identifier)));
}

export async function scheduleHydrationReminders(options: {
  userId: string;
  settings: HydrationSettings;
  lastDate: string | null;
  now?: Date;
}): Promise<{ permissionGranted: boolean; scheduledCount: number }> {
  if (Platform.OS === 'web') return { permissionGranted: false, scheduledCount: 0 };
  await cancelHydrationReminders();
  if (!options.settings.enabled) return { permissionGranted: true, scheduledCount: 0 };
  const permissionGranted = await prepareHydrationNotifications();
  if (!permissionGranted) return { permissionGranted: false, scheduledCount: 0 };
  const now = options.now ?? new Date();
  const reminders = hydrationReminderTimes(getBahiaDate(now), now, options.settings, options.lastDate).slice(0, 40);
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Amigos da água',
        body: reminder.body,
        sound: 'default',
        categoryIdentifier: HYDRATION_CATEGORY_ID,
        data: { type: HYDRATION_NOTIFICATION_TYPE, user_id: options.userId, amount_ml: 200, date: reminder.date, index: reminder.index },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        ...(Platform.OS === 'android' ? { channelId: HYDRATION_CHANNEL_ID } : {}),
      },
    });
  }
  return { permissionGranted: true, scheduledCount: reminders.length };
}

export async function scheduleHydrationTest(): Promise<void> {
  if (Platform.OS === 'web') return;
  await prepareHydrationNotifications();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Amigos da água', body: 'Lembrete de teste: bora beber um golinho?', sound: 'default', categoryIdentifier: HYDRATION_CATEGORY_ID, data: { type: 'hydration-test', amount_ml: 200 } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, repeats: false, ...(Platform.OS === 'android' ? { channelId: HYDRATION_CHANNEL_ID } : {}) },
  });
}
