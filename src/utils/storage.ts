import { Progress } from '../types';
import { MODULES_DATA } from '../data/modulesData';

const PROFILE_KEY = 'mtm_profile';

/** Fixed rules for every doctor. */
export const REQUIRED_STUDY_SECONDS = 5 * 60;
export const PASS_PERCENT = 80;
export const MIN_REFLECTION_WORDS = 40;

export function newProgress(name: string): Progress {
  return {
    doctorId: crypto.randomUUID(),
    doctorName: name,
    completedPartIds: [],
    partSeconds: {},
    quizResults: {},
    reflections: {},
    position: {
      moduleId: MODULES_DATA[0].id,
      partId: MODULES_DATA[0].parts[0].id,
      view: 'part'
    },
    tabSwitchCount: 0
  };
}

/** The one profile stored in this browser, or null when nobody has signed in. */
export function loadProgress(): Progress | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Progress;
    if (!p.doctorId || !p.doctorName || !p.position) return null;
    const unit = MODULES_DATA.find(m => m.id === p.position.moduleId);
    if (!unit || !unit.parts.some(x => x.id === p.position.partId)) {
      p.position = newProgress(p.doctorName).position;
    }
    return p;
  } catch {
    return null;
  }
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(progress));
  } catch {
    // Storage full or blocked: progress simply will not persist.
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function isUnitComplete(p: Progress, unitId: string): boolean {
  return !!p.reflections[unitId];
}

export function isUnitUnlocked(p: Progress, unitId: string): boolean {
  const idx = MODULES_DATA.findIndex(m => m.id === unitId);
  if (idx <= 0) return idx === 0;
  return isUnitComplete(p, MODULES_DATA[idx - 1].id);
}

export function allPartsRead(p: Progress, unitId: string): boolean {
  const unit = MODULES_DATA.find(m => m.id === unitId);
  return !!unit && unit.parts.every(x => p.completedPartIds.includes(x.id));
}

export function allUnitsComplete(p: Progress): boolean {
  return MODULES_DATA.every(m => isUnitComplete(p, m.id));
}