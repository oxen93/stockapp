import { Component, type ReactNode } from 'react';
import styles from './ui.module.css';

/** Affiche l'erreur au lieu d'un écran blanc. Les données restent dans la base. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className={styles.page}>
        <h1>Une erreur est survenue</h1>
        <p>Tes données ne sont pas effacées. Recharge l’app, et si l’erreur revient, note ce message :</p>
        <pre className={styles.errorText}>{String(this.state.error)}</pre>
        <button onClick={() => window.location.reload()}>Recharger</button>
      </main>
    );
  }
}
