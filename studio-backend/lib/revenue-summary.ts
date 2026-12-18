export type RevenueMonth={month:string,cents:number,payments:number};
export type RevenueSummary={months:RevenueMonth[],totalCents:number,payments:number,undatedCents:number};
// Add current partial payments to the receipt ledger. Fully paid plans are represented by receipts.
export function summarizeRevenue(ledger:RevenueMonth[],partials:{paid:number,paymentDate?:string}[],today:string):RevenueSummary{
 const totals=new Map<string,RevenueMonth>();let undatedCents=0;
 const add=(month:string,cents:number,payments:number)=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>today.slice(0,7)||!Number.isFinite(cents)||cents<=0)return;const old=totals.get(month)??{month,cents:0,payments:0};totals.set(month,{month,cents:old.cents+Math.round(cents),payments:old.payments+payments})};
 for(const row of ledger)add(row.month,Number(row.cents),Number(row.payments));
 for(const p of partials){const cents=Math.round(p.paid*100);if(cents<=0||!Number.isFinite(cents))continue;if(!p.paymentDate){undatedCents+=cents;continue}if(p.paymentDate<=today)add(p.paymentDate.slice(0,7),cents,1)}
 const months=[...totals.values()].sort((a,b)=>a.month.localeCompare(b.month));return {months,totalCents:months.reduce((n,m)=>n+m.cents,0),payments:months.reduce((n,m)=>n+m.payments,0),undatedCents};
}
