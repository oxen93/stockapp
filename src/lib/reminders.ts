export interface Reminder {
  title: string;
  /** Heure locale, au format « YYYY-MM-DD HH:mm ». */
  due: string;
}

const SHORTCUT_NAME = 'Sync peremption';

export function formatDue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function buildShortcutUrl(items: Reminder[]): string {
  const payload = JSON.stringify({ v: 1, items });
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(payload)}`;
}
