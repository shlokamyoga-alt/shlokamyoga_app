import type {Studio} from './model';
// Student deletion is reversible. History and related rows are retained.
export function removeStudent(state:Studio,id:string){const next=structuredClone(state);const s=next.students.find(s=>s.id===id);if(s)s.trashedAt=new Date().toISOString();return next;}
export function removeBatch(state:Studio,id:string){const next=structuredClone(state);if(next.students.some(s=>s.batchId===id||s.batchHistory?.some(h=>h.batchId===id)))throw Error('This batch has student history. Keep it and hide it from registration instead.');next.batches=next.batches.filter(b=>b.id!==id);for(const p of next.settings.registrationPlans)delete p.prices[id];return next;}
