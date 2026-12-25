import { useState } from 'react';
import { groupByProduct, type StockGroup } from '../domain/stock';
import { StatusIcon } from '../ui/Icons';
import { EntryDate, ItemRow } from '../ui/ItemRow';
import { OpenSheet } from '../ui/OpenSheet';
import styles from '../ui/ui.module.css';
import { useStock } from '../useStock';

function Group({ group, locationId }: { group: StockGroup; locationId: string }) {
  const [opening, setOpening] = useState(false);
  const { product, entries, openCount } = group;
  const first = entries[0]!;
  if (entries.length === 1) return <ItemRow entry={first} />;

  const opened = openCount > 0 ? `dont ${openCount} ouvert${openCount > 1 ? 's' : ''}` : 'tous fermés';
  return (
    <details className={styles.group}>
      <summary className={styles.row} data-status={first.status}>
        <StatusIcon status={first.status} />
        <span className={styles.rowMain}>
          <strong>
            {product.name} × {entries.length}
          </strong>
          <span>{[first.status === 'urgent' && 'Urgent', opened].filter(Boolean).join(' · ')}</span>
        </span>
        <EntryDate entry={first} />
      </summary>
      <ul className={styles.groupItems}>
        {entries.map((entry) => (
          <li key={entry.item.id}>
            <ItemRow entry={entry} />
          </li>
        ))}
      </ul>
      {openCount < entries.length && (
        <div className={styles.groupAction}>
          <button className={styles.secondary} onClick={() => setOpening(true)}>
            En ouvrir un
          </button>
        </div>
      )}
      {opening && <OpenSheet productId={product.id} locationId={locationId} onClose={() => setOpening(false)} />}
    </details>
  );
}

export function LocationsScreen() {
  const { entries, locations } = useStock();
  return (
    <>
      <h1>Emplacements</h1>
      {locations.map((location) => {
        const inside = entries.filter((entry) => entry.location.id === location.id);
        return (
          <section key={location.id} className={styles.section}>
            <h2>
              {location.name} <span className={styles.count}>{inside.length}</span>
            </h2>
            {inside.length > 0 ? (
              <ul className={styles.list}>
                {groupByProduct(inside).map((group) => (
                  <li key={group.product.id}>
                    <Group group={group} locationId={location.id} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.hint}>Vide</p>
            )}
          </section>
        );
      })}
    </>
  );
}
