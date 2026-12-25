import { needsBackup } from '../db/backup';
import { plural } from '../domain/format';
import { datedEntries } from '../domain/stock';
import { LINKS } from '../router';
import { ItemRow } from '../ui/ItemRow';
import styles from '../ui/ui.module.css';
import { useReminderSync } from '../useReminderSync';
import { useStock } from '../useStock';

export function HomeScreen() {
  const { entries, items, settings } = useStock();
  const { pending, send } = useReminderSync();
  const dated = datedEntries(entries);
  const undatedCount = entries.length - dated.length;

  return (
    <>
      <h1>À consommer bientôt</h1>

      {pending && (
        <div className={styles.banner}>
          <strong>Rappels à synchroniser</strong>
          <button onClick={send}>Synchroniser</button>
        </div>
      )}

      {dated.length > 0 ? (
        <ul className={styles.list}>
          {dated.map((entry) => (
            <li key={entry.item.id}>
              <ItemRow entry={entry} showLocation />
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <p>{entries.length > 0 ? 'Aucun produit n’a de date.' : 'Ton stock est vide.'}</p>
          <a className={styles.button} href={LINKS.scan}>
            Scanner un produit
          </a>
        </div>
      )}

      {undatedCount > 0 && (
        <p className={styles.hint}>
          {plural(undatedCount, 'produit')} sans date, à voir dans <a href={LINKS.locations}>Emplacements</a>.
        </p>
      )}

      {needsBackup(settings.lastExportAt, items.length, new Date()) && (
        <p className={styles.hint}>
          {settings.lastExportAt ? 'Ta dernière sauvegarde a plus de 30 jours.' : 'Ton stock n’est pas sauvegardé.'}{' '}
          <a href={LINKS.settings}>Exporter</a>
        </p>
      )}
    </>
  );
}
