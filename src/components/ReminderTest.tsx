import { useState } from 'react';
import styles from '../App.module.css';
import { toLocalDateTime } from '../domain/dates';
import { buildShortcutUrl, type Reminder } from '../lib/reminders';

const MINUTE = 60_000;

function inFiveMinutes(): string {
  return toLocalDateTime(new Date(Date.now() + 5 * MINUTE)).replace(' ', 'T');
}

/** 100 rappels, un par jour à partir de demain 18 h, pour tester la longueur de l'URL. */
function hundredReminders(): Reminder[] {
  return Array.from({ length: 100 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index + 1);
    date.setHours(18, 0, 0, 0);
    return { title: `Test ${index + 1} : produit × 2, à consommer jusqu'au 28/12`, due: toLocalDateTime(date) };
  });
}

export function ReminderTest() {
  const [due, setDue] = useState(inFiveMinutes);
  const [sent, setSent] = useState('');

  const send = (items: Reminder[]) => {
    const url = buildShortcutUrl(items);
    setSent(`Envoyé à Raccourcis (URL de ${url.length.toLocaleString('fr-FR')} caractères).`);
    window.location.href = url;
  };

  return (
    <section className={styles.card}>
      <h2>3. Rappels</h2>
      <p className={styles.hint}>
        Crée d’abord le raccourci « Sync peremption ». Chaque envoi <strong>remplace tout le contenu</strong> de la
        liste Péremption.
      </p>
      <label className={styles.field}>
        Heure de l’alerte
        <input type="datetime-local" value={due} onChange={(event) => setDue(event.target.value)} />
      </label>
      <div className={styles.actions}>
        <button
          disabled={!due}
          onClick={() => send([{ title: "Test : jambon × 2, à consommer jusqu'au 28/12", due: due.replace('T', ' ') }])}
        >
          Envoyer 1 rappel
        </button>
        <button className={styles.secondary} onClick={() => send(hundredReminders())}>
          Envoyer 100 rappels
        </button>
      </div>
      {sent && <p aria-live="polite">{sent}</p>}
    </section>
  );
}
