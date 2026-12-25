import { formatDate, formatDelay } from '../domain/format';
import type { StockEntry } from '../domain/stock';
import { LINKS } from '../router';
import { useStock } from '../useStock';
import { StatusIcon } from './Icons';
import styles from './ui.module.css';

/** Date réelle d'un exemplaire, en relatif puis en clair. */
export function EntryDate({ entry }: { entry: StockEntry }) {
  const { today } = useStock();
  if (!entry.date) return <span className={styles.rowDate}>Sans date</span>;
  return (
    <span className={styles.rowDate}>
      <strong>{formatDelay(entry.date, today)}</strong>
      <span>{formatDate(entry.date, today)}</span>
    </span>
  );
}

export function ItemRow({ entry, showLocation = false }: { entry: StockEntry; showLocation?: boolean }) {
  const { item, product, location, status } = entry;
  const details = [
    status === 'urgent' && 'Urgent',
    showLocation && location.name,
    item.openedOn ? 'Ouvert' : !showLocation && 'Fermé',
  ].filter(Boolean);

  return (
    <a className={styles.row} data-status={status} href={LINKS.item(item.id)}>
      <StatusIcon status={status} />
      <span className={styles.rowMain}>
        <strong>{product.name}</strong>
        <span>{details.join(' · ')}</span>
      </span>
      <EntryDate entry={entry} />
    </a>
  );
}
