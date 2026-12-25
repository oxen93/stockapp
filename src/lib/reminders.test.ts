import { describe, expect, it } from 'vitest';
import { buildShortcutUrl, formatDue } from './reminders';

describe('formatDue', () => {
  it('utilise l’heure locale sur deux chiffres', () => {
    expect(formatDue(new Date(2027, 0, 5, 8, 3))).toBe('2027-01-05 08:03');
  });
});

describe('buildShortcutUrl', () => {
  it('transmet le JSON sans perte, caractères spéciaux compris', () => {
    const items = [{ title: "Jambon & œufs × 2 : jusqu'au 28/12 #1", due: '2026-12-27 18:00' }];
    const url = buildShortcutUrl(items);
    expect(url.startsWith('shortcuts://run-shortcut?name=Sync%20peremption&input=text&text=')).toBe(true);
    const text = url.slice(url.indexOf('&text=') + '&text='.length);
    expect(text).not.toMatch(/[&#+ ]/);
    expect(JSON.parse(decodeURIComponent(text))).toEqual({ v: 1, items });
  });
});
