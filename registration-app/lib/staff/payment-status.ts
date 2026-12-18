import type {Plan} from './model.ts';

// Access belongs to one fully paid membership, never the combined balance of
// previous or future plans. A zero-priced record is not payment confirmation.
export function isPaidMembership(plan:Pick<Plan,'fee'|'paid'>){
 return plan.fee>0&&plan.paid>=plan.fee;
}
