import type {Studio} from './model.ts';
export type StaffRole='owner'|'manager';
export function canSaveState(role:StaffRole,current:Studio,next:Studio){if(role==='owner')return true;return JSON.stringify(current.settings)===JSON.stringify(next.settings)&&JSON.stringify(current.batches)===JSON.stringify(next.batches)&&JSON.stringify(current.attendance)===JSON.stringify(next.attendance)&&current.students.every(s=>next.students.some(n=>n.id===s.id));}
