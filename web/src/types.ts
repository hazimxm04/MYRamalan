export interface Seat {
  id: string;            // e.g. "N.01"
  name: string;          // e.g. "Sungai Air Tawar"
  probability: number;   // chance that Harapan wins the seat, 0..1
  harapan: boolean;      // true = forecast Harapan win, false = BN or PN win
  fallback: boolean;     // true = out-of-distribution seat, number leans on the seat's own history
  model: string;
  sameAsLast: boolean;   // simple rule: Harapan wins again if it won last time
}

export interface Forecast {
  state: string;
  label: string;
  frozenAtUtc: string;
  electionAfter: number;
  cutoff: number;
  target: string;
  csvSha256: string;
  seats: Seat[];
}

export interface IndexEntry { id: string; label: string; seats: number; frozenAtUtc: string }
export interface ForecastIndex { states: IndexEntry[] }
