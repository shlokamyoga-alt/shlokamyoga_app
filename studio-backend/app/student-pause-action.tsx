'use client';

export default function StudentPauseAction({paused,busy,onReview}:{paused:boolean,busy:boolean,onReview:()=>void}){
 if(!paused)return <button type="button" className="secondary" disabled={busy} onClick={onReview}>Pause student</button>;
 return <div className="sa-code-blocked" role="status">
  <strong>Student is paused</strong>
  <p>Class login and code generation are paused. Review the membership, then resume. Saved membership dates stay unchanged.</p>
  <button type="button" className="primary" disabled={busy} onClick={onReview}>Resume student</button>
 </div>;
}
