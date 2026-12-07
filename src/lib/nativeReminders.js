import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

const REMINDERS_STORAGE_KEY = 'livelikeamonk.reminders.v1';

export const DEFAULT_REMINDERS = {
  morning: {
    id: 101,
    enabled: false,
    hour: 8,
    minute: 30,
    title: 'Morning Monk Gameplan',
    body: 'Phone-free start + sunlight + water. Pick your #1 work block & 15m stocks timer rule.',
  },
  midday: {
    id: 104,
    enabled: false,
    hour: 13,
    minute: 30,
    title: 'Midday Accountability Check',
    body: 'Close open charts after your timer. Log lunch protein, drink water & protect your afternoon work block.',
  },
  workout: {
    id: 102,
    enabled: false,
    hour: 18,
    minute: 30,
    title: 'Never Miss Twice',
    body: 'Time to move — hit today’s Push/Pull/Legs/Core session (or a 15-Min Rescue) + a walk without headphones.',
  },
  evening: {
    id: 105,
    enabled: false,
    hour: 20,
    minute: 30,
    title: 'Evening Monk Debrief',
    body: 'Drop a 2-sentence Quick Life Dump (food, screen time, win of the day) so tomorrow starts clear.',
  },
  bedtime: {
    id: 103,
    enabled: false,
    hour: 22,
    minute: 15,
    title: 'Phone-Free Morning Prep',
    body: 'Plug your phone in outside the bedroom tonight to lock in tomorrow’s calm start.',
  },
  autopilotInterrupts: false,
};

export const AUTOPILOT_INTERRUPTS = [
  {
    id: 201,
    hour: 11,
    minute: 0,
    timeLabel: '11:00 AM',
    title: 'Autopilot Check',
    body: 'What am I avoiding right now by doing what I’m doing?',
  },
  {
    id: 202,
    hour: 13,
    minute: 30,
    timeLabel: '1:30 PM',
    title: 'Autopilot Check',
    body: 'If someone filmed the last two hours, what would they conclude I want from my life?',
  },
  {
    id: 203,
    hour: 15,
    minute: 15,
    timeLabel: '3:15 PM',
    title: 'Direction Check',
    body: 'Am I moving toward the life I hate or the life I want?',
  },
  {
    id: 204,
    hour: 17,
    minute: 0,
    timeLabel: '5:00 PM',
    title: 'Priority Check',
    body: 'What’s the most important thing I’m pretending isn’t important?',
  },
  {
    id: 205,
    hour: 19,
    minute: 30,
    timeLabel: '7:30 PM',
    title: 'Identity Check',
    body: 'What did I do today out of identity protection rather than genuine desire?',
  },
  {
    id: 206,
    hour: 21,
    minute: 0,
    timeLabel: '9:00 PM',
    title: 'Aliveness Check',
    body: 'When did I feel most alive today? When did I feel most drained?',
  },
];

export async function triggerLightHaptic() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Ignore haptic failures on unsupported devices
  }
}

export async function syncNativeStatusBar(theme) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({
      style: theme === 'light' ? Style.Light : Style.Dark,
    });
  } catch {
    // Ignore on web/unsupported
  }
}

export function loadReminderSettings() {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_REMINDERS);
    const parsed = JSON.parse(raw);
    const out = structuredClone(DEFAULT_REMINDERS);
    for (const key of Object.keys(DEFAULT_REMINDERS)) {
      if (key === 'autopilotInterrupts') {
        out.autopilotInterrupts = Boolean(parsed?.autopilotInterrupts);
        continue;
      }
      if (typeof DEFAULT_REMINDERS[key] === 'object' && parsed?.[key]) {
        const h = Number(parsed[key].hour);
        const m = Number(parsed[key].minute);
        out[key] = {
          ...out[key],
          enabled: Boolean(parsed[key].enabled),
          hour: Number.isFinite(h) && h >= 0 && h <= 23 ? h : out[key].hour,
          minute: Number.isFinite(m) && m >= 0 && m <= 59 ? m : out[key].minute,
        };
      }
    }
    return out;
  } catch {
    return structuredClone(DEFAULT_REMINDERS);
  }
}

export async function saveAndScheduleReminders(settings) {
  localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(settings));

  if (!Capacitor.isNativePlatform()) {
    return { scheduledCount: 0, native: false };
  }

  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') {
    throw new Error('Notification permission was not granted in iOS Settings.');
  }

  const coreKeys = ['morning', 'midday', 'workout', 'evening', 'bedtime'];
  const cancelIds = [
    ...coreKeys.map((k) => ({ id: DEFAULT_REMINDERS[k].id })),
    ...AUTOPILOT_INTERRUPTS.map((r) => ({ id: r.id })),
  ];
  await LocalNotifications.cancel({ notifications: cancelIds }).catch(() => {});

  const toSchedule = coreKeys
    .map((k) => settings[k])
    .filter((r) => r && typeof r === 'object' && r.enabled)
    .map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      schedule: {
        on: {
          hour: Number(r.hour),
          minute: Number(r.minute),
        },
        repeats: true,
        allowWhileIdle: true,
      },
    }));

  if (settings.autopilotInterrupts) {
    const middayAt1330 =
      Boolean(settings.midday?.enabled) &&
      Number(settings.midday?.hour) === 13 &&
      Number(settings.midday?.minute) === 30;
    for (const item of AUTOPILOT_INTERRUPTS) {
      if (middayAt1330 && item.id === 202) continue;
      toSchedule.push({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          on: {
            hour: item.hour,
            minute: item.minute,
          },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }
  }

  if (toSchedule.length > 0) {
    await LocalNotifications.schedule({ notifications: toSchedule });
  }

  return { scheduledCount: toSchedule.length, native: true };
}

export async function sendTestNotification() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Test notifications run inside the native iPhone app.');
  }

  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') {
    throw new Error('Notification permission was not granted in iOS Settings.');
  }

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 199,
        title: 'LiveLikeAMonk',
        body: 'Daily reminders are active — ready for a strong, joyful day.',
        schedule: { at: new Date(Date.now() + 3000) },
      },
    ],
  });
}
