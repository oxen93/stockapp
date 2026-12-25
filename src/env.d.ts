interface ImportMetaEnv {
  /** « production » pour la branche main, « preview » pour dev, absent en local. */
  readonly VITE_CHANNEL?: 'production' | 'preview';
  readonly VITE_APP_VERSION?: string;
}
