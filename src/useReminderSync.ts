import { markSynced } from './db/actions';
import { db } from './db/database';
import { buildReminders, buildShortcutUrl, syncHash } from './domain/reminders';
import { useToast } from './ui/Toast';
import { useStock } from './useStock';

export function useReminderSync(): { pending: boolean; send: () => void } {
  const { entries, settings } = useStock();
  const toast = useToast();
  const hash = syncHash(entries, settings.reminderHour);

  return {
    pending: hash !== (settings.lastSyncHash ?? ''),
    // Sans attente avant l'ouverture : iOS n'ouvre Raccourcis qu'en réponse directe au toucher.
    send: () => {
      const reminders = buildReminders(entries, settings.reminderHour, new Date());
      void markSynced(db, hash);
      toast('Envoyé à Raccourcis');
      window.location.href = buildShortcutUrl(reminders);
    },
  };
}
