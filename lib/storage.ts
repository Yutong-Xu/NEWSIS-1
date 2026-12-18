/**
 * Browser-local persistence for simulated user state.
 *
 * Boundary (authoritative, final static architecture):
 * - Static modules (lib/seed): fixed reference data — catalog, sections,
 *   degree requirements, term windows, notifications. There is no server.
 * - localStorage: everything the user "writes" — plans, candidates,
 *   registration results, registered courses. Per-browser demo state,
 *   keyed by persona student number so the three personas on one browser
 *   stay isolated.
 * - Nothing is written anywhere else; no school-system integration exists.
 */

export interface StoredState {
  plans: Record<string, string[]>; // plan name -> course ids
  planPriorities?: Record<string, string[]>; // plan name -> conflict-resolution priority order
  planSections?: Record<string, Record<string, string>>; // plan name -> course id -> LEC:TUT choice
  candidates: string[];
  candidateVariants?: Record<string, string[]>; // course id -> saved LEC:TUT combinations
  dismissedCandidates?: string[];
  registeredIds: string[];
  results: Record<string, 'registered' | 'failed' | 'waitlist'>;
  failDetails?: Record<string, { reasonZh: string; reasonEn: string }>;
  waitlistPositions: Record<string, number>;
  sectionChoices?: Record<string, string>; // courseId -> chosen lecture section code (multi-section courses)
  readNotifications?: string[]; // notification ids the user has opened
  searchHistory?: string[]; // recent actual search terms, deduped, capped
}

const key = (studentNo: string) => `newsis:v1:${studentNo}`;

export function loadState(studentNo: string): StoredState | null {
  try {
    const raw = localStorage.getItem(key(studentNo));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      plans: parsed.plans ?? {},
      planPriorities: parsed.planPriorities ?? undefined,
      planSections: parsed.planSections ?? {},
      candidates: parsed.candidates ?? [],
      candidateVariants: parsed.candidateVariants ?? {},
      dismissedCandidates: parsed.dismissedCandidates ?? [],
      registeredIds: parsed.registeredIds ?? [],
      results: parsed.results ?? {},
      failDetails: parsed.failDetails ?? {},
      waitlistPositions: parsed.waitlistPositions ?? {},
      sectionChoices: parsed.sectionChoices ?? {},
      readNotifications: Array.isArray(parsed.readNotifications) ? parsed.readNotifications : [],
      searchHistory: Array.isArray(parsed.searchHistory) ? parsed.searchHistory : [],
    };
  } catch {
    return null;
  }
}

export function saveState(studentNo: string, state: StoredState): void {
  try {
    localStorage.setItem(key(studentNo), JSON.stringify(state));
  } catch {
    // storage full or unavailable — simulation continues in memory
  }
}

export function clearState(studentNo: string): void {
  try {
    localStorage.removeItem(key(studentNo));
  } catch {
    // ignore
  }
}
