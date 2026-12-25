import { useEffect, useRef, useState } from 'react';
import styles from '../App.module.css';
import { prepareScanner, readBarcode } from '../lib/scanner';

interface Reading {
  code: string;
  seconds: number;
}

const TARGET_SECONDS = 3;

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return 'Accès à la caméra refusé. Autorise-la dans les réglages de Safari ou de l’app.';
  }
  if (error instanceof DOMException && error.name === 'NotFoundError') return 'Aucune caméra trouvée.';
  return `Erreur : ${error instanceof Error ? error.message : String(error)}`;
}

export function ScanTest({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const startedAt = useRef(0);
  const [active, setActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState('');

  // Flux vidéo : ouvert tant que le scan est actif, toujours coupé ensuite.
  useEffect(() => {
    const video = videoRef.current;
    if (!active || !video) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());

    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error('la caméra exige une adresse en HTTPS');
        prepareScanner();
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            ...(cameraId ? { deviceId: { exact: cameraId } } : { facingMode: { ideal: 'environment' } }),
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (cancelled) return stop();
        video.srcObject = stream;
        await video.play();
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        setCameras(devices.filter((device) => device.kind === 'videoinput'));
        startedAt.current = performance.now();
        setScanning(true);
      } catch (cause) {
        if (cancelled) return;
        setError(describeError(cause));
        setActive(false);
      }
    })();

    return () => {
      cancelled = true;
      stop();
      video.srcObject = null;
      setScanning(false);
    };
  }, [active, cameraId]);

  useEffect(() => {
    if (!scanning) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      const video = videoRef.current;
      try {
        const code = video && video.readyState >= 2 ? await readBarcode(video) : null;
        if (stopped) return;
        if (code) {
          const seconds = (performance.now() - startedAt.current) / 1000;
          setReadings((previous) => [{ code, seconds }, ...previous]);
          setScanning(false);
          onCode(code);
          return;
        }
      } catch (cause) {
        if (stopped) return;
        setError(describeError(cause));
        setActive(false);
        return;
      }
      timer = setTimeout(tick, 60);
    };
    void tick();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [scanning, onCode]);

  // iOS fige la caméra en arrière-plan : on la coupe franchement.
  useEffect(() => {
    const onHide = () => document.hidden && setActive(false);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const start = () => {
    setError('');
    setActive(true);
  };
  const next = () => {
    startedAt.current = performance.now();
    setScanning(true);
  };
  const fast = readings.filter((reading) => reading.seconds < TARGET_SECONDS).length;

  return (
    <section className={styles.card}>
      <h2>1. Scan</h2>
      <p className={styles.hint}>Essaie 10 produits. Objectif : au moins 8 lus en moins de 3 secondes.</p>

      <div className={styles.viewport} hidden={!active}>
        <video ref={videoRef} playsInline muted />
        <span className={styles.status}>{scanning ? 'Vise un code-barres…' : readings[0]?.code ?? 'Ouverture…'}</span>
      </div>

      <div className={styles.actions}>
        {!active && <button onClick={start}>Démarrer le scan</button>}
        {active && !scanning && readings.length > 0 && <button onClick={next}>Produit suivant</button>}
        {active && (
          <button className={styles.secondary} onClick={() => setActive(false)}>
            Arrêter
          </button>
        )}
      </div>

      {active && cameras.length > 1 && (
        <label className={styles.field}>
          Caméra
          <select value={cameraId} onChange={(event) => setCameraId(event.target.value)}>
            <option value="">Automatique</option>
            {cameras.map((camera, index) => (
              <option key={camera.deviceId || index} value={camera.deviceId}>
                {camera.label || `Caméra ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p role="alert">{error}</p>}

      {readings.length > 0 && (
        <>
          <p>
            <strong>
              {fast} sur {readings.length}
            </strong>{' '}
            en moins de 3 s
          </p>
          <ol className={styles.log} reversed>
            {readings.map((reading, index) => (
              <li key={readings.length - index}>
                {reading.code} : {reading.seconds.toFixed(1).replace('.', ',')} s
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
