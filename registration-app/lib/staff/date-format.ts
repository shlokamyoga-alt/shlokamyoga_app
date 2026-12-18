export function displayDate(iso:string){return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4):'';}
export function parseDisplayDate(value:string){const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);if(!m)return '';const iso=m[3]+'-'+m[2]+'-'+m[1];const time=Date.parse(iso);return !Number.isNaN(time)&&new Date(time).toISOString().slice(0,10)===iso?iso:'';}
