/** « YYYY-MM-DD », jamais un timestamp. */
export type LocalDate = string;
/** « YYYY-MM-DD HH:mm », à l'heure du téléphone. */
export type LocalDateTime = string;

export interface Duration {
  value: number;
  unit: 'day' | 'month';
}

/** Fiche de catalogue. */
export interface Product {
  id: string;
  /** Absent pour un ajout manuel. */
  barcode?: string;
  name: string;
  brand?: string;
  /** Durée par défaut après ouverture. */
  afterOpening?: Duration;
  defaultLocationId?: string;
}

/** Objet physique : 3 paquets de jambon = 1 produit et 3 exemplaires. */
export interface Item {
  id: string;
  productId: string;
  locationId: string;
  purchasedOn: LocalDate;
  /** Saisi par l'utilisateur, quel que soit l'emplacement. */
  expiresOn?: LocalDate;
  openedOn?: LocalDate;
  /** Remplace celle du produit si présente. */
  afterOpening?: Duration;
}

export interface Location {
  id: string;
  name: string;
  reminderLeadDays: number;
  order: number;
}

export interface Settings {
  id: 'settings';
  reminderHour: number;
  lastExportAt?: string;
  lastSyncHash?: string;
}
