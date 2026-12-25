import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { prepareScanner, readBarcode } from '../lib/scanner';
import styles from '../ui/ui.module.css';

/** Temps hors champ après lequel le produit qu'on vient d'ajouter peut être rescanné. */
const SAME_CODE_DELAY_MS = 1500;

function describeError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'L’accès à la caméra est refusé. Tu peux saisir le code ci-dessous.';
  if (name === 'NotFoundError') return 'Aucune caméra trouvée. Tu peux saisir le code ci-dessous.';
  return `La caméra ne répond pas (${error instanceof Error ? error.message : String(error)}).`;
}

export function Camera({ ignoredCode, onCode }: { ignoredCode?: string; onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(!document.hidden);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const handleCode = useEffectEvent(onCode);

  // iOS fige la caméra en arrière-plan : on la coupe, et on la rouvre au retour.
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!visible || !video) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ignoredUntil = 0;
    const stopStream = () => stream?.getTracks().forEach((track) => track.stop());
    const onError = (cause: unknown) => {
      if (!stopped) setError(describeError(cause));
    };

    const read = async () => {
      const code = video.readyState >= 2 ? await readBarcode(video) : null;
      if (stopped) return;
      const now = performance.now();
      if (code && code === ignoredCode && now < ignoredUntil) {
        ignoredUntil = now + SAME_CODE_DELAY_MS;
      } else if (code) {
        handleCode(code);
        return;
      }
      timer = setTimeout(() => void read().catch(onError), 60);
    };

    const start = async () => {
      if (!navigator.mediaDevices) throw new Error('adresse non sécurisée');
      prepareScanner();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (stopped) return stopStream();
      video.srcObject = stream;
      await video.play();
      if (stopped) return;
      setError('');
      setReady(true);
      ignoredUntil = performance.now() + SAME_CODE_DELAY_MS;
      await read();
    };
    void start().catch(onError);

    return () => {
      stopped = true;
      clearTimeout(timer);
      stopStream();
      video.srcObject = null;
      setReady(false);
    };
  }, [visible, ignoredCode]);

  if (error) return <p role="alert">{error}</p>;
  return (
    <div className={styles.camera}>
      <video ref={videoRef} playsInline muted />
      <span>{ready ? 'Vise un code-barres' : 'Ouverture de la caméra…'}</span>
    </div>
  );
}
