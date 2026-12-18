// Shared browser/server validation. Staff-managed historical records stay unchanged.
export const indianMobilePattern=/^[6-9]\d{9}$/;
export const emailPattern=/^[^\s@]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*\.[a-z]{2,63}$/i;
export function indianMobile(value:string){if(!/^[+\d\s()-]+$/.test(value.trim()))return '';const digits=value.replace(/\D/g,'');const local=digits.length===12&&digits.startsWith('91')?digits.slice(2):digits;return indianMobilePattern.test(local)?local:'';}
export function registrationErrors(fields:Record<string,unknown>){const errors:Record<string,string>={};if(String(fields.name??'').trim().length<2)errors.name='Enter your full name (at least 2 characters).';if(!contactPhone(String(fields.phone??'')))errors.phone='Enter a valid phone number with its country code. India requires 10 digits starting with 6–9.';if(!emailPattern.test(String(fields.email??'').trim()))errors.email='Enter a valid email address, such as name@example.com.';return errors;}

export function contactPhone(value:string){const v=value.trim();if(!/^\+?[\d\s()-]+$/.test(v))return '';const digits=v.replace(/\D/g,'');if(!v.startsWith('+'))return indianMobile(v)?'+91'+indianMobile(v):'';if(digits.startsWith('91'))return indianMobile(v)?'+91'+indianMobile(v):'';return /^[1-9]\d{7,14}$/.test(digits)?'+'+digits:'';}
