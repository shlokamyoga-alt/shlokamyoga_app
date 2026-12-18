import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {digest,passwordHash,randomToken,safeEqual} from './staff-password';
import {StaffError} from './staff-accounts';
const db=()=>env.DB!;
export const phoneNumber=z.string().trim().max(25).transform(s=>s.replace(/[\s()-]/g,'').replace(/^\+91(?=[6-9]\d{9}$)/,'')).pipe(z.string().regex(/^[6-9]\d{9}$/,'Enter a valid 10-digit Indian mobile number.'));
export const accessCode=z.string().regex(/^\d{6,12}$/,'Use a code with 6 to 12 digits.');
const login=z.object({phone:phoneNumber,code:accessCode});
const sessionAge=30*86400000;
export async function initRecordingStaff(){
 await db().batch([
  db().prepare('CREATE TABLE IF NOT EXISTS recording_staff_accounts (owner TEXT NOT NULL,phone TEXT NOT NULL,name TEXT NOT NULL,salt TEXT NOT NULL,hash TEXT NOT NULL,last_login TEXT,PRIMARY KEY(owner,phone))'),
  db().prepare('CREATE TABLE IF NOT EXISTS recording_staff_tokens (owner TEXT NOT NULL,token_hash TEXT NOT NULL,phone TEXT NOT NULL,salt TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(owner,token_hash))'),
  db().prepare('CREATE TABLE IF NOT EXISTS recording_staff_limits (owner TEXT NOT NULL,client TEXT NOT NULL,bucket INTEGER NOT NULL,hits INTEGER NOT NULL,PRIMARY KEY(owner,client,bucket))')
 ]);
}
export const staffSession='SELECT a.name,a.phone FROM recording_staff_tokens t JOIN recording_staff_accounts a ON a.owner=t.owner AND a.phone=t.phone AND a.salt=t.salt WHERE t.owner=? AND t.token_hash=? AND t.expires>?';
export function lookupRecordingStaff(owner:string,hash:string){return db().prepare(staffSession).bind(owner,hash,Date.now()).first<{name:string,phone:string}>();}
export async function saveRecordingStaff(owner:string,name:string,phone:string,code:string){
 const salt=randomToken(),hash=await passwordHash(code,salt);
 await db().batch([
  db().prepare('INSERT INTO recording_staff_accounts(owner,phone,name,salt,hash) VALUES(?,?,?,?,?) ON CONFLICT(owner,phone) DO UPDATE SET name=excluded.name,salt=excluded.salt,hash=excluded.hash').bind(owner,phone,name,salt,hash),
  db().prepare('DELETE FROM recording_staff_tokens WHERE owner=? AND phone=?').bind(owner,phone),
  db().prepare('DELETE FROM recording_staff_limits WHERE owner=? AND client=?').bind(owner,'phone:'+await digest(phone))
 ]);
 return {ok:true};
}
export async function revokeRecordingStaff(owner:string,phone:string){
 await db().batch([
  db().prepare('DELETE FROM recording_staff_accounts WHERE owner=? AND phone=?').bind(owner,phone),
  db().prepare('DELETE FROM recording_staff_tokens WHERE owner=? AND phone=?').bind(owner,phone)
 ]);
 return {ok:true};
}
export async function recordingStaffLogin(owner:string,input:unknown,client:unknown){
 if(typeof client!=='string'||!/^[a-f0-9]{64}$/.test(client))throw new StaffError('Open the Recording Tracker on the Shlokam Yoga website.',403);
 const parsed=login.safeParse(input);
 if(!parsed.success)throw new StaffError('Enter the mobile number and access code the owner gave you.');
 const {phone,code}=parsed.data;
 const bucket=Math.floor(Date.now()/900000);
 const phoneKey='phone:'+await digest(phone);
 const inc=(key:string)=>db().prepare('INSERT INTO recording_staff_limits(owner,client,bucket,hits) VALUES(?,?,?,1) ON CONFLICT(owner,client,bucket) DO UPDATE SET hits=hits+1 RETURNING hits').bind(owner,key,bucket).first<{hits:number}>();
 const ip=await inc('ip:'+client);
 if(!ip||ip.hits>20)throw new StaffError('Too many attempts. Try again in a few minutes.',429);
 const attempts=await inc(phoneKey);
 if(!attempts||attempts.hits>8)throw new StaffError('Too many attempts. Try again in a few minutes.',429);
 const account=await db().prepare('SELECT salt,hash FROM recording_staff_accounts WHERE owner=? AND phone=?').bind(owner,phone).first<{salt:string,hash:string}>();
 const proof=await passwordHash(code,account?.salt??'0'.repeat(64));
 if(!account||!safeEqual(account.hash,proof))throw new StaffError('The mobile number or access code is incorrect.',401);
 const token=randomToken(),hash=await digest(token),expires=Date.now()+sessionAge;
 const result=await db().batch([
  db().prepare('INSERT INTO recording_staff_tokens(owner,token_hash,phone,salt,expires) SELECT owner,?,phone,salt,? FROM recording_staff_accounts WHERE owner=? AND phone=? AND salt=?').bind(hash,expires,owner,phone,account.salt),
  db().prepare('UPDATE recording_staff_accounts SET last_login=? WHERE owner=? AND phone=? AND salt=?').bind(new Date().toISOString(),owner,phone,account.salt),
  db().prepare('DELETE FROM recording_staff_limits WHERE owner=? AND (bucket<? OR (client=? AND bucket=?))').bind(owner,bucket-1,phoneKey,bucket),
  db().prepare('DELETE FROM recording_staff_tokens WHERE owner=? AND expires<=?').bind(owner,Date.now())
 ]);
 if(!result[0].meta.changes)throw new StaffError('Access changed. Sign in again with the current code.',401);
 return {token};
}
