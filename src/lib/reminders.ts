import type { LocalDateTime } from '../domain/types';

export interface Reminder {
  title: string;
  due: LocalDateTime;
}

const SHORTCUT_NAME = 'Sync peremption';

export function buildShortcutUrl(items: Reminder[]): string {
  const payload = JSON.stringify({ v: 1, items });
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(payload)}`;
}
