import { useState, type FormEvent } from 'react';
import { addStock } from '../db/actions';
import { db } from '../db/database';
import type { Duration, LocalDate } from '../domain/types';
import { DateField, DurationField, ExpiryField, Field } from '../ui/Fields';
import { useToast } from '../ui/Toast';
import styles from '../ui/ui.module.css';
import { useStock } from '../useStock';

export interface Draft {
  barcode?: string;
  name?: string;
  brand?: string;
  afterOpening?: Duration;
  locationId?: string;
  /** D'où viennent les champs préremplis, ou pourquoi ils sont vides. */
  notice?: string;
}

const MAX_QUANTITY = 99;

interface AddFormProps {
  draft: Draft;
  onCancel: () => void;
  onAdded: (locationId: string) => void;
}

export function AddForm({ draft, onCancel, onAdded }: AddFormProps) {
  const { locations, today } = useStock();
  const toast = useToast();
  const [name, setName] = useState(draft.name ?? '');
  const [locationId, setLocationId] = useState(
    () => (locations.find(({ id }) => id === draft.locationId) ?? locations[0])?.id ?? '',
  );
  const [quantity, setQuantity] = useState('1');
  const [expiresOn, setExpiresOn] = useState<LocalDate>();
  const [afterOpening, setAfterOpening] = useState(draft.afterOpening);
  const [purchasedOn, setPurchasedOn] = useState<LocalDate | undefined>(today);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const count = Number(quantity);
  const step = (delta: number) => setQuantity(String(Math.min(MAX_QUANTITY, Math.max(1, (count || 1) + delta))));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) return setError('Donne un nom au produit.');
    if (!Number.isInteger(count) || count < 1 || count > MAX_QUANTITY) {
      return setError(`La quantité doit être comprise entre 1 et ${MAX_QUANTITY}.`);
    }
    setSaving(true);
    try {
      await addStock(db, {
        barcode: draft.barcode,
        brand: draft.brand,
        name,
        locationId,
        quantity: count,
        expiresOn,
        afterOpening,
        purchasedOn: purchasedOn ?? today,
      });
      const place = locations.find(({ id }) => id === locationId)?.name;
      toast(`${name.trim()}${count > 1 ? ` × ${count}` : ''} : ajouté dans ${place}`);
      onAdded(locationId);
    } catch (cause) {
      setError(`L’ajout a échoué : ${cause instanceof Error ? cause.message : String(cause)}`);
      setSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <h1>{draft.name ? 'Ajouter au stock' : 'Nouveau produit'}</h1>
      {(draft.notice || draft.barcode) && (
        <p className={styles.hint}>
          {[draft.notice, draft.brand, draft.barcode && `Code ${draft.barcode}`].filter(Boolean).join(' · ')}
        </p>
      )}

      <Field label="Nom">
        <input value={name} autoComplete="off" enterKeyHint="done" onChange={(event) => setName(event.target.value)} />
      </Field>

      <Field label="Emplacement">
        <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </Field>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="quantity">
          Quantité
        </label>
        <div className={styles.stepper}>
          <button type="button" className={styles.secondary} aria-label="Moins" onClick={() => step(-1)}>
            −
          </button>
          <input
            id="quantity"
            inputMode="numeric"
            autoComplete="off"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value.replace(/\D/g, '').slice(0, 2))}
          />
          <button type="button" className={styles.secondary} aria-label="Plus" onClick={() => step(1)}>
            +
          </button>
        </div>
      </div>

      <ExpiryField value={expiresOn} onChange={setExpiresOn} />
      <DurationField
        label="Durée après ouverture"
        hint="Facultatif. Retenue pour les prochains achats de ce produit."
        value={afterOpening}
        onChange={setAfterOpening}
      />
      <DateField label="Date d’achat" value={purchasedOn} onChange={setPurchasedOn} />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" disabled={saving}>
          Ajouter
        </button>
        <button type="button" className={styles.secondary} onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
