import { useState, type ChangeEvent, type FormEvent } from 'react';
import { addLocation, deleteLocation, updateLocation } from '../db/actions';
import { BackupError, backupToFile, createBackup, parseBackup, restoreBackup, type Backup } from '../db/backup';
import { db } from '../db/database';
import { toLocalDate } from '../domain/dates';
import { formatDate, plural } from '../domain/format';
import type { Location } from '../domain/types';
import { shareFile } from '../lib/shareFile';
import { Field } from '../ui/Fields';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import styles from '../ui/ui.module.css';
import type { AppUpdate } from '../useAppUpdate';
import { useReminderSync } from '../useReminderSync';
import { useStock } from '../useStock';

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function RemindersSection() {
  const { settings } = useStock();
  const { pending, send } = useReminderSync();
  return (
    <section className={styles.card}>
      <h2>Rappels</h2>
      <Field label="Heure des alertes">
        <select
          value={settings.reminderHour}
          onChange={(event) => void db.settings.update('settings', { reminderHour: Number(event.target.value) })}
        >
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {hour} h
            </option>
          ))}
        </select>
      </Field>
      <button className={pending ? undefined : styles.secondary} onClick={send}>
        Synchroniser les rappels
      </button>
      <p className={styles.hint}>
        {pending
          ? 'Des changements n’ont pas encore été envoyés.'
          : 'Rien de nouveau à envoyer. Si un envoi a échoué, tu peux recommencer.'}{' '}
        Chaque envoi remplace tout le contenu de la liste Péremption.
      </p>
    </section>
  );
}

function LocationRow({ location, itemCount, isOnly }: { location: Location; itemCount: number; isOnly: boolean }) {
  const toast = useToast();
  // Texte en cours de saisie. Toute valeur valide est enregistrée aussitôt : sur iPhone, changer
  // d'écran ne fait pas toujours quitter le champ. Une valeur non valide est oubliée en le quittant.
  const [name, setName] = useState<string>();
  const [days, setDays] = useState<string>();

  const changeName = (value: string) => {
    setName(value);
    if (value.trim()) void updateLocation(db, location.id, { name: value.trim() });
  };
  const changeDays = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 3);
    setDays(digits);
    if (digits && Number(digits) <= 365) void updateLocation(db, location.id, { reminderLeadDays: Number(digits) });
  };
  const remove = async () => {
    if (await deleteLocation(db, location.id)) {
      toast(`${location.name} : supprimé`, { label: 'Annuler', run: () => void db.locations.put(location) });
    }
  };

  return (
    <li className={styles.locationRow}>
      <Field label="Nom">
        <input
          autoComplete="off"
          value={name ?? location.name}
          onChange={(event) => changeName(event.target.value)}
          onBlur={() => setName(undefined)}
        />
      </Field>
      <Field label="Alerte, jours avant">
        <input
          inputMode="numeric"
          autoComplete="off"
          value={days ?? location.reminderLeadDays}
          onChange={(event) => changeDays(event.target.value)}
          onBlur={() => setDays(undefined)}
        />
      </Field>
      {itemCount > 0 || isOnly ? (
        <p className={styles.hint}>
          {itemCount > 0 ? `Contient ${plural(itemCount, 'produit')}` : 'Il en faut au moins un'}, donc non
          supprimable.
        </p>
      ) : (
        <button className={styles.textButton} onClick={() => void remove()}>
          Supprimer {location.name}
        </button>
      )}
    </li>
  );
}

function LocationsSection() {
  const { locations, items } = useStock();
  const [name, setName] = useState('');
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    await addLocation(db, name);
    setName('');
  };
  return (
    <section className={styles.card}>
      <h2>Emplacements</h2>
      <ul className={styles.locationList}>
        {locations.map((location) => (
          <LocationRow
            key={location.id}
            location={location}
            itemCount={items.filter((item) => item.locationId === location.id).length}
            isOnly={locations.length === 1}
          />
        ))}
      </ul>
      <form className={styles.field} onSubmit={(event) => void add(event)}>
        <label className={styles.label} htmlFor="new-location">
          Nouvel emplacement
        </label>
        <div className={styles.withButton}>
          <input
            id="new-location"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className={styles.secondary}>
            Ajouter
          </button>
        </div>
      </form>
    </section>
  );
}

function BackupSection() {
  const { items, settings, today } = useStock();
  const toast = useToast();
  const [imported, setImported] = useState<Backup>();
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>) => {
    setError('');
    try {
      await action();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(cause instanceof BackupError ? `${message} Rien n’a été modifié.` : `Échec : ${message}`);
    }
  };

  const exportAll = async () => {
    const backup = await createBackup(db, new Date());
    if ((await shareFile(backupToFile(backup))) === 'cancelled') return;
    await db.settings.update('settings', { lastExportAt: backup.exportedAt });
    toast('Sauvegarde exportée');
  };

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    input.value = '';
    setImported(parseBackup(text));
  };

  const confirmImport = async (backup: Backup) => {
    setImported(undefined);
    await restoreBackup(db, backup);
    toast('Sauvegarde importée');
  };

  const exportDay = (timestamp: string) => formatDate(toLocalDate(new Date(timestamp)), today);

  return (
    <section className={styles.card}>
      <h2>Sauvegarde</h2>
      <p>{settings.lastExportAt ? `Dernier export : ${exportDay(settings.lastExportAt)}` : 'Aucun export pour l’instant'}</p>
      <div className={styles.actions}>
        <button onClick={() => void run(exportAll)}>Exporter</button>
        <label className={styles.fileButton}>
          Importer
          <input type="file" accept=".json,application/json" onChange={(event) => void run(() => readFile(event))} />
        </label>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {imported && (
        <Sheet title="Remplacer tout le stock ?" onClose={() => setImported(undefined)}>
          <p>
            La sauvegarde du {exportDay(imported.exportedAt)} contient{' '}
            <strong>{plural(imported.items.length, 'exemplaire')}</strong>. Elle remplacera les{' '}
            <strong>{plural(items.length, 'exemplaire')}</strong> de cette app, ainsi que les emplacements et les
            réglages.
          </p>
          <div className={styles.actions}>
            <button className={styles.danger} onClick={() => void run(() => confirmImport(imported))}>
              Remplacer
            </button>
            <button className={styles.secondary} onClick={() => setImported(undefined)}>
              Annuler
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

export function SettingsScreen({ update }: { update: AppUpdate }) {
  return (
    <>
      <h1>Réglages</h1>
      <RemindersSection />
      <LocationsSection />
      <BackupSection />
      <section className={styles.card}>
        <h2>Application</h2>
        <p>
          Version {import.meta.env.VITE_APP_VERSION ?? 'locale'}
          {import.meta.env.VITE_CHANNEL !== 'production' && ', pour les essais'}.
          {update.offlineReady ? ' Prête à fonctionner hors ligne.' : ' Pas encore prête hors ligne.'}
        </p>
        {import.meta.env.VITE_CHANNEL !== 'production' && (
          <button
            className={styles.textButton}
            onClick={() => void import('eruda').then(({ default: eruda }) => eruda.init())}
          >
            Afficher la console de débogage
          </button>
        )}
      </section>
    </>
  );
}
