import { useId, useState } from 'react';
import { openItem } from '../db/actions';
import { db } from '../db/database';
import { effectiveDate } from '../domain/expiry';
import { formatDate } from '../domain/format';
import { choicesToOpen } from '../domain/stock';
import type { Duration } from '../domain/types';
import { useStock } from '../useStock';
import { DurationField } from './Fields';
import { Sheet } from './Sheet';
import { useToast } from './Toast';
import styles from './ui.module.css';

interface OpenSheetProps {
  productId: string;
  locationId: string;
  onClose: () => void;
  onOpened?: (itemId: string) => void;
}

/** Ouvre un exemplaire parmi les identiques, en proposant celui qui périme en premier. */
export function OpenSheet({ productId, locationId, onClose, onOpened }: OpenSheetProps) {
  const { entries, today } = useStock();
  const toast = useToast();
  const group = useId();
  const [choices] = useState(() => choicesToOpen(entries, productId, locationId));
  const [chosen, setChosen] = useState(choices[0]);
  const [duration, setDuration] = useState<Duration>();
  if (!chosen) return null;

  const { item, product } = chosen;
  const knownDuration = item.afterOpening ?? product.afterOpening;
  const until = effectiveDate({ ...item, openedOn: today, afterOpening: knownDuration ?? duration }, product);
  const untilText = until ? `bon jusqu’au ${formatDate(until, today)}` : 'sans date, donc sans alerte';

  const confirm = async () => {
    await openItem(db, item.id, today, knownDuration ? undefined : duration);
    toast(`${product.name} ouvert, ${untilText}`);
    onClose();
    onOpened?.(item.id);
  };

  return (
    <Sheet title={`Ouvrir : ${product.name}`} onClose={onClose}>
      {choices.length > 1 && (
        <fieldset className={styles.choices}>
          <legend className={styles.label}>Lequel ? Le premier périme le plus tôt.</legend>
          {choices.map((choice) => (
            <label key={choice.item.id}>
              <input
                type="radio"
                name={group}
                checked={choice.item.id === item.id}
                onChange={() => setChosen(choice)}
              />
              <span>
                {choice.item.expiresOn
                  ? `Péremption le ${formatDate(choice.item.expiresOn, today)}`
                  : 'Sans date de péremption'}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {!knownDuration && (
        <DurationField
          label="Durée après ouverture"
          hint="Facultatif. Vaut seulement pour cet exemplaire."
          value={duration}
          onChange={setDuration}
        />
      )}
      <p>
        Ouvert aujourd’hui : <strong>{untilText}</strong>
      </p>
      <div className={styles.actions}>
        <button onClick={() => void confirm()}>Ouvrir</button>
        <button className={styles.secondary} onClick={onClose}>
          Annuler
        </button>
      </div>
    </Sheet>
  );
}
