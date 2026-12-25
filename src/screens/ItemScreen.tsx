import { useState, type FormEvent } from 'react';
import { finishItem, moveItem, restoreItem, updateItem } from '../db/actions';
import { db } from '../db/database';
import { effectiveDate } from '../domain/expiry';
import { formatDate, formatDelay, formatDuration } from '../domain/format';
import type { StockEntry } from '../domain/stock';
import { goBack, LINKS } from '../router';
import { DateField, DurationField, ExpiryField, Field } from '../ui/Fields';
import { BackIcon, StatusIcon } from '../ui/Icons';
import { OpenSheet } from '../ui/OpenSheet';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import styles from '../ui/ui.module.css';
import { useStock } from '../useStock';

function EditForm({ entry, onDone }: { entry: StockEntry; onDone: () => void }) {
  const { today } = useStock();
  const { item, product } = entry;
  const [name, setName] = useState(product.name);
  const [expiresOn, setExpiresOn] = useState(item.expiresOn);
  const [openedOn, setOpenedOn] = useState(item.openedOn);
  const [afterOpening, setAfterOpening] = useState(item.afterOpening);
  const [purchasedOn, setPurchasedOn] = useState<string | undefined>(item.purchasedOn);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Donne un nom au produit.');
    await updateItem(db, item, name, {
      expiresOn,
      openedOn,
      afterOpening,
      purchasedOn: purchasedOn ?? today,
    });
    onDone();
  };

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <h1>Modifier</h1>
      <Field label="Nom" hint="Change le nom de tous les exemplaires de ce produit.">
        <input value={name} autoComplete="off" onChange={(event) => setName(event.target.value)} />
      </Field>
      <ExpiryField value={expiresOn} onChange={setExpiresOn} />
      <DateField label="Ouvert le" hint="Vide si l’exemplaire est fermé." value={openedOn} onChange={setOpenedOn} />
      <DurationField
        label="Durée après ouverture"
        hint={
          product.afterOpening
            ? `Seulement pour cet exemplaire. Vide : ${formatDuration(product.afterOpening)}, comme sur la fiche.`
            : 'Seulement pour cet exemplaire.'
        }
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
        <button type="submit">Enregistrer</button>
        <button type="button" className={styles.secondary} onClick={onDone}>
          Annuler
        </button>
      </div>
    </form>
  );
}

function MoveSheet({ entry, onClose }: { entry: StockEntry; onClose: () => void }) {
  const { locations } = useStock();
  const toast = useToast();
  const others = locations.filter(({ id }) => id !== entry.location.id);
  const [locationId, setLocationId] = useState(others[0]?.id ?? '');
  const [expiresOn, setExpiresOn] = useState(entry.item.expiresOn);

  const confirm = async () => {
    await moveItem(db, entry.item.id, locationId, expiresOn);
    toast(`${entry.product.name} : déplacé dans ${others.find(({ id }) => id === locationId)?.name}`);
    onClose();
  };

  return (
    <Sheet title={`Déplacer : ${entry.product.name}`} onClose={onClose}>
      {others.length > 0 ? (
        <>
          <Field label="Nouvel emplacement">
            <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
              {others.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </Field>
          <ExpiryField value={expiresOn} onChange={setExpiresOn} />
        </>
      ) : (
        <p>Crée d’abord un autre emplacement dans les réglages.</p>
      )}
      <div className={styles.actions}>
        {others.length > 0 && <button onClick={() => void confirm()}>Déplacer</button>}
        <button className={styles.secondary} onClick={onClose}>
          Annuler
        </button>
      </div>
    </Sheet>
  );
}

export function ItemScreen({ id }: { id: string }) {
  const { entries, today } = useStock();
  const toast = useToast();
  const [mode, setMode] = useState<'view' | 'edit' | 'open' | 'move'>('view');
  const entry = entries.find(({ item }) => item.id === id);

  if (!entry) {
    return (
      <div className={styles.empty}>
        <p>Ce produit n’est plus dans le stock.</p>
        <a className={styles.button} href={LINKS.home}>
          Retour à l’accueil
        </a>
      </div>
    );
  }
  const view = () => setMode('view');
  if (mode === 'edit') return <EditForm entry={entry} onDone={view} />;

  const { item, product, location, date, status } = entry;
  const duration = item.afterOpening ?? product.afterOpening;
  const untilIfOpened = item.openedOn ? undefined : effectiveDate({ ...item, openedOn: today }, product);

  const finish = async () => {
    goBack();
    await finishItem(db, item.id);
    toast(`${product.name} : terminé`, { label: 'Annuler', run: () => void restoreItem(db, item) });
  };

  return (
    <>
      <button className={styles.back} onClick={goBack}>
        <BackIcon /> Retour
      </button>
      <header>
        <h1>{product.name}</h1>
        <p className={styles.hint}>{[product.brand, location.name].filter(Boolean).join(' · ')}</p>
      </header>

      <div className={styles.verdict} data-status={status}>
        <StatusIcon status={status} />
        <p>
          <strong>{date ? formatDelay(date, today) : 'Sans date'}</strong>
          <span>
            {!date && 'Il n’y aura pas d’alerte.'}
            {date && (status === 'expired' ? 'Était bon' : 'Bon') + ` jusqu’au ${formatDate(date, today)}`}
          </span>
        </p>
      </div>

      {!item.openedOn && duration && untilIfOpened && (
        <p>
          Si tu l’ouvres aujourd’hui : bon jusqu’au <strong>{formatDate(untilIfOpened, today)}</strong>
        </p>
      )}

      <div className={styles.actions}>
        {!item.openedOn && <button onClick={() => setMode('open')}>Ouvrir</button>}
        <button className={item.openedOn ? undefined : styles.secondary} onClick={() => void finish()}>
          Terminé
        </button>
        <button className={styles.secondary} onClick={() => setMode('move')}>
          Déplacer
        </button>
      </div>

      <dl className={styles.facts}>
        <dt>Péremption</dt>
        <dd>{item.expiresOn ? formatDate(item.expiresOn, today) : 'Non renseignée'}</dd>
        <dt>État</dt>
        <dd>{item.openedOn ? `Ouvert le ${formatDate(item.openedOn, today)}` : 'Fermé'}</dd>
        <dt>Après ouverture</dt>
        <dd>{duration ? formatDuration(duration) : 'Non renseigné'}</dd>
        <dt>Acheté le</dt>
        <dd>{formatDate(item.purchasedOn, today)}</dd>
      </dl>
      <button className={styles.secondary} onClick={() => setMode('edit')}>
        Modifier
      </button>

      {mode === 'move' && <MoveSheet entry={entry} onClose={view} />}
      {mode === 'open' && (
        <OpenSheet
          productId={product.id}
          locationId={location.id}
          onClose={view}
          onOpened={(openedId) => {
            if (openedId !== id) window.location.replace(LINKS.item(openedId));
          }}
        />
      )}
    </>
  );
}
