import type { ReactNode } from 'react';
import type { Status } from '../domain/expiry';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const SoonIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

export const LocationsIcon = () => (
  <Icon>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M5 10h14M9 6v1M9 13v3" />
  </Icon>
);

export const ScanIcon = () => (
  <Icon>
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
    <path d="M7.5 8v8M11 8v8M14 8v8M17 8v8" />
  </Icon>
);

export const SettingsIcon = () => (
  <Icon>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="3" />
    <circle cx="8" cy="17" r="3" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
);

/** Une forme par statut : la couleur n'est jamais le seul indice. */
export function StatusIcon({ status }: { status: Status }) {
  if (status === 'expired') {
    return (
      <Icon>
        <path d="M12 3.5 21.5 20h-19z" fill="currentColor" />
        <path d="M12 10v4M12 17v.01" stroke="var(--card)" />
      </Icon>
    );
  }
  if (status === 'urgent') {
    return (
      <Icon>
        <circle cx="12" cy="12" r="9" fill="currentColor" />
        <path d="M12 7v5l3 2" stroke="var(--card)" />
      </Icon>
    );
  }
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" strokeDasharray={status === 'undated' ? '2 4.3' : undefined} />
    </Icon>
  );
}
