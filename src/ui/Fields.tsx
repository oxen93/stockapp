import { useId, useState, type ReactNode } from 'react';
import { lastDayOfMonth } from '../domain/dates';
import type { Duration, LocalDate } from '../domain/types';
import styles from './ui.module.css';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint && <span className={styles.hint}>{hint}</span>}
    </label>
  );
}

interface ValueProps<T> {
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}

export function DateField({
  label,
  hint,
  value,
  onChange,
}: ValueProps<LocalDate> & { label: string; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input type="date" value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)} />
    </Field>
  );
}

/** Date complète, ou mois et année : c'est alors le dernier jour du mois qui est retenu. */
export function ExpiryField({ value, onChange }: ValueProps<LocalDate>) {
  const [byMonth, setByMonth] = useState(false);
  const name = useId();

  const changeMonth = (month: string) => {
    const match = /^(\d{4})-(\d{2})$/.exec(month);
    onChange(match ? lastDayOfMonth(Number(match[1]), Number(match[2])) : undefined);
  };

  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>Date de péremption</legend>
      <div className={styles.segments}>
        <label>
          <input type="radio" name={name} checked={!byMonth} onChange={() => setByMonth(false)} />
          <span>Jour précis</span>
        </label>
        <label>
          <input type="radio" name={name} checked={byMonth} onChange={() => setByMonth(true)} />
          <span>Mois et année</span>
        </label>
      </div>
      {byMonth ? (
        <input
          type="month"
          aria-label="Mois et année de péremption"
          value={value?.slice(0, 7) ?? ''}
          onChange={(event) => changeMonth(event.target.value)}
        />
      ) : (
        <input
          type="date"
          aria-label="Jour de péremption"
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value || undefined)}
        />
      )}
    </fieldset>
  );
}

export function DurationField({
  label,
  hint,
  value,
  onChange,
}: ValueProps<Duration> & { label: string; hint?: string }) {
  const [amount, setAmount] = useState(value ? String(value.value) : '');
  const [unit, setUnit] = useState<Duration['unit']>(value?.unit ?? 'day');

  const change = (nextAmount: string, nextUnit: Duration['unit']) => {
    const digits = nextAmount.replace(/\D/g, '').slice(0, 3);
    setAmount(digits);
    setUnit(nextUnit);
    onChange(Number(digits) > 0 ? { value: Number(digits), unit: nextUnit } : undefined);
  };

  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{label}</legend>
      <div className={styles.pair}>
        <input
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label}, nombre`}
          value={amount}
          onChange={(event) => change(event.target.value, unit)}
        />
        <select
          aria-label={`${label}, unité`}
          value={unit}
          onChange={(event) => change(amount, event.target.value as Duration['unit'])}
        >
          <option value="day">jours</option>
          <option value="month">mois</option>
        </select>
      </div>
      {hint && <span className={styles.hint}>{hint}</span>}
    </fieldset>
  );
}
