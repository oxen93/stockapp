import { useRef, useState, type FormEvent } from 'react';
import { normalizeBarcode } from '../lib/barcode';
import { lookupBarcode, type LookupResult } from '../lib/openFoodFacts';
import styles from '../ui/ui.module.css';
import { useStock } from '../useStock';
import { AddForm, type Draft } from './AddForm';
import { Camera } from './Camera';

type Step = { name: 'camera' } | { name: 'searching'; code: string } | { name: 'form'; draft: Draft };

function noticeFor(result: LookupResult): string {
  if (result.status === 'found') return 'Trouvé sur Open Food Facts';
  if (result.status === 'unknown') return 'Inconnu d’Open Food Facts';
  return {
    timeout: 'Open Food Facts n’a pas répondu',
    network: 'Pas de réseau',
    server: 'Open Food Facts est en panne',
  }[result.reason];
}

export function ScanScreen() {
  const { products } = useStock();
  const [step, setStep] = useState<Step>({ name: 'camera' });
  const [lastCode, setLastCode] = useState<string>();
  const [lastLocation, setLastLocation] = useState<string>();
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');
  const request = useRef(0);

  const openForm = (draft: Draft) => {
    request.current++;
    setStep({ name: 'form', draft: { locationId: lastLocation, ...draft } });
  };

  const start = async (code: string) => {
    setLastCode(code);
    const known = products.find((product) => product.barcode === code);
    if (known) {
      const { name, brand, afterOpening, defaultLocationId } = known;
      return openForm({
        barcode: code,
        name,
        brand,
        afterOpening,
        locationId: defaultLocationId ?? lastLocation,
        notice: 'Déjà connu',
      });
    }
    const current = ++request.current;
    setStep({ name: 'searching', code });
    const result = await lookupBarcode(code);
    if (current !== request.current) return;
    openForm({ barcode: code, notice: noticeFor(result), ...(result.status === 'found' ? result.product : {}) });
  };

  const submitCode = (event: FormEvent) => {
    event.preventDefault();
    const code = normalizeBarcode(manualCode);
    if (!code) return setManualError('Ce code n’est pas valide : vérifie les 8 ou 13 chiffres.');
    setManualError('');
    setManualCode('');
    void start(code);
  };

  if (step.name === 'form') {
    return (
      <AddForm
        draft={step.draft}
        onCancel={() => setStep({ name: 'camera' })}
        onAdded={(locationId) => {
          setLastLocation(locationId);
          setStep({ name: 'camera' });
        }}
      />
    );
  }

  if (step.name === 'searching') {
    return (
      <div className={styles.empty} role="status">
        <h1>Recherche…</h1>
        <p>Code {step.code}</p>
        <button className={styles.secondary} onClick={() => openForm({ barcode: step.code })}>
          Remplir moi-même
        </button>
      </div>
    );
  }

  return (
    <>
      <h1>Scanner</h1>
      <Camera ignoredCode={lastCode} onCode={(code) => void start(code)} />
      <form className={styles.field} onSubmit={submitCode}>
        <label className={styles.label} htmlFor="code">
          Saisir le code
        </label>
        <div className={styles.withButton}>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="off"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
          />
          <button className={styles.secondary} type="submit">
            Valider
          </button>
        </div>
        {manualError && (
          <p className={styles.error} role="alert">
            {manualError}
          </p>
        )}
      </form>
      <button className={styles.secondary} onClick={() => openForm({})}>
        Ajouter sans code-barres
      </button>
    </>
  );
}
