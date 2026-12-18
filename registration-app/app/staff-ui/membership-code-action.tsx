'use client';
import {KeyRound} from 'lucide-react';
import {type Student,planEnd,planExpiry,planLabel,pretty} from '../../lib/staff/model';
import type {membershipIssueState} from '../../lib/staff/student-access-ui';

type Props={student:Student,membership:ReturnType<typeof membershipIssueState>,busy:boolean,loading:boolean,hasExisting:boolean,onGenerate:()=>Promise<void>,onOpenStudent?:(student:Student)=>void};
export default function MembershipCodeAction({student,membership,busy,loading,hasExisting,onGenerate,onOpenStudent}:Props){
 return <div className="sa-membership-action">
  <div className="sa-membership-facts">
   <div><small>Membership</small><strong>{planLabel(membership.plan)}</strong></div>
   <div><small>Start date</small><strong>{pretty(membership.plan.start)}</strong></div>
   <div><small>Last access day</small><strong>{pretty(planEnd(membership.plan))}</strong></div>
   <div><small>Expiry / renewal</small><strong>{pretty(planExpiry(membership.plan))}</strong></div>
  </div>
  <p className="sa-helper">The code follows these saved dates. First login does not extend the membership.</p>
  {membership.reason&&<div className="sa-code-blocked" role="status">{membership.reason}{onOpenStudent&&<button type="button" className="text-button" onClick={()=>onOpenStudent(student)}>Review student & payment</button>}</div>}
  <form onSubmit={async e=>{e.preventDefault();if(!membership.reason&&!loading&&!busy)await onGenerate()}}>
   <button type="submit" className="primary sa-generate-code" disabled={busy||loading||!!membership.reason}><KeyRound size={18}/>{busy?'Generating…':hasExisting?'Generate new code':'Generate code'}</button>
  </form>
 </div>;
}
