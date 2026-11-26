import { Progress } from '../types';
import { MODULES_DATA } from '../data/modulesData';
import { api, Session } from './api';

/** Fixed rules for every doctor. */
export const PASS_PERCENT = 80;
export const MIN_REFLECTION_WORDS = 40;

export function newProgress(id: string, name: string): Progress {
  return {
    doctorId: id,
    doctorName: name,
    completedPartIds: [],
    quizResults: {},
    reflections: {},
    position: {
      moduleId: MODULES_DATA[0].id,
      partId: MODULES_DATA[0].parts[0].id,
      view: 'part'
    }
  };
}

/** Reading progress is stored on the server; quiz results come from /api/test. */
export async function loadProgress(s: Session): Promise<Progress> {
  const base = newProgress(s.id, s.name);
  try {
    const { progress } = await api<{ progress: Partial<Progress> | null }>('/api/progress');
    if (!progress) return base;
    const merged: Progress = {
      ...base,
      completedPartIds: progress.completedPartIds ?? [],
      reflections: progress.reflections ?? {}
    };
    const pos = progress.position;
    const unit = MODULES_DATA.find(m => m.id === pos?.moduleId);
    if (pos && unit && unit.parts.some(x => x.id === pos.partId)) merged.position = pos;
    return merged;
  } catch {
    return base;
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
export function saveProgress(p: Progress) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { completedPartIds, reflections, position } = p;
    api('/api/progress', { method: 'PUT', body: { progress: { completedPartIds, reflections, position } } }).catch(() => {});
  }, 600);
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