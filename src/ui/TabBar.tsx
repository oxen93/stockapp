import { LINKS, type Route } from '../router';
import { LocationsIcon, ScanIcon, SettingsIcon, SoonIcon } from './Icons';
import styles from './ui.module.css';

const TABS = [
  { screen: 'home', href: LINKS.home, label: 'Bientôt', icon: <SoonIcon /> },
  { screen: 'locations', href: LINKS.locations, label: 'Emplacements', icon: <LocationsIcon /> },
  { screen: 'scan', href: LINKS.scan, label: 'Scanner', icon: <ScanIcon /> },
  { screen: 'settings', href: LINKS.settings, label: 'Réglages', icon: <SettingsIcon /> },
] as const;

export function TabBar({ current }: { current: Route['screen'] }) {
  return (
    <nav className={styles.tabs} aria-label="Navigation principale">
      {TABS.map(({ screen, href, label, icon }) => (
        <a key={screen} href={href} data-tab={screen} aria-current={screen === current ? 'page' : undefined}>
          {icon}
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
