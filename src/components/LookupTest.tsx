import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import styles from '../App.module.css';
import { normalizeBarcode } from '../lib/barcode';
import { lookupBarcode, type LookupResult } from '../lib/openFoodFacts';

export interface Scanned {
  code: string;
}

const ERRORS = {
  timeout: 'Pas de réponse en 5 secondes.',
  network: 'Réseau indisponible.',
  server: 'Open Food Facts est en panne.',
};

function Result({ result }: { result: LookupResult }) {
  if (result.status === 'unknown') return <p>Produit inconnu : le formulaire s’ouvrirait vide.</p>;
  if (result.status === 'error') return <p>{ERRORS[result.reason]} Le formulaire s’ouvrirait vide.</p>;
  const { name, brand, afterOpening } = result.product;
  return (
    <dl className={styles.result}>
      <dt>Nom</dt>
      <dd>{name ?? 'non renseigné'}</dd>
      <dt>Marque</dt>
      <dd>{brand ?? 'non renseignée'}</dd>
      <dt>Après ouverture</dt>
      <dd>
        {afterOpening
          ? `${afterOpening.value} ${afterOpening.unit === 'month' ? 'mois' : 'jours'}`
          : 'non renseigné'}
      </dd>
    </dl>
  );
}

export function LookupTest({ scanned }: { scanned?: Scanned }) {
  const [input, setInput] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<LookupResult>();
  const latest = useRef(0);

  const search = useCallback(async (code: string) => {
    const request = ++latest.current;
    setInput(code);
    setResult(undefined);
    setMessage('Recherche…');
    const found = await lookupBarcode(code);
    if (request !== latest.current) return;
    setMessage('');
    setResult(found);
  }, []);

  useEffect(() => {
    if (scanned) void search(scanned.code);
  }, [scanned, search]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const code = normalizeBarcode(input);
    if (code) return void search(code);
    latest.current++;
    setResult(undefined);
    setMessage('Ce code n’est pas valide.');
  };

  return (
    <section className={styles.card}>
      <h2>2. Open Food Facts</h2>
      <p className={styles.hint}>La recherche part seule après un scan. Essaie aussi un cosmétique.</p>
      <form className={styles.row} onSubmit={submit}>
        <input
          aria-label="Code-barres"
          inputMode="numeric"
          autoComplete="off"
          placeholder="3017620422003"
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <button type="submit">Chercher</button>
      </form>
      <div aria-live="polite">
        {message && <p>{message}</p>}
        {result && <Result result={result} />}
      </div>
    </section>
  );
}
