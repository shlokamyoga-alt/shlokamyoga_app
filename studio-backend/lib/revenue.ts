import {env} from 'cloudflare:workers';
import {syncReceipts} from './receipts';
import {today,type Studio} from './model';
import {summarizeRevenue,type RevenueMonth} from './revenue-summary';
export async function studioRevenue(owner:string,state:Studio,version:number){
 await syncReceipts(owner,state,version);
 // Only the latest issued receipt per membership counts. Superseded and void receipts never count twice.
 const rows=await env.DB!.prepare(`WITH issued AS (
 SELECT student,plan,data,ROW_NUMBER() OVER(PARTITION BY student,plan ORDER BY created DESC,id DESC) AS n
 FROM receipts WHERE owner=? AND status='issued' AND number NOT LIKE 'SY-R-%'
 ) SELECT substr(json_extract(data,'$.paymentDate'),1,7) AS month,
 SUM(CAST(ROUND(json_extract(data,'$.paid')*100) AS INTEGER)) AS cents,COUNT(*) AS payments
 FROM issued WHERE n=1 AND json_extract(data,'$.paymentDate')<=?
 GROUP BY substr(json_extract(data,'$.paymentDate'),1,7)`).bind(owner,today()).all<RevenueMonth>();
 const partials=state.students.flatMap(s=>s.plans.filter(p=>p.paid>0&&(p.paid<p.fee||!p.paymentDate)));
 return summarizeRevenue(rows.results,partials,today());
}
