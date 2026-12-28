import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const ROOT=resolve(fileURLToPath(new URL('.',import.meta.url)));
const MODE=process.env.PORTAL_MODE||'demo';
// No real patient records may be collected until persistent secure storage,
// identity, SMS and clinic operational approval are provisioned.
if(MODE!=='demo')throw Error('Live mode is locked: configure approved clinical hosting, identity and SMS before enabling actual patient data.');
const db=new DatabaseSync(':memory:');
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE sessions (id TEXT PRIMARY KEY, csrf TEXT NOT NULL, doctor INTEGER NOT NULL DEFAULT 0, verified TEXT, expires INTEGER NOT NULL);
CREATE TABLE patients (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, given TEXT NOT NULL, family TEXT NOT NULL, birth TEXT NOT NULL, mobile TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(tenant,mobile));
CREATE TABLE files (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, patient TEXT NOT NULL REFERENCES patients(id), name TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE consultations (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, patient TEXT NOT NULL REFERENCES patients(id), status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created TEXT NOT NULL);
CREATE TABLE slots (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, start TEXT NOT NULL, duration INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, UNIQUE(tenant,start));
CREATE TABLE appointments (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, patient TEXT NOT NULL REFERENCES patients(id), slot TEXT NOT NULL REFERENCES slots(id), status TEXT NOT NULL, source TEXT NOT NULL, created TEXT NOT NULL);
CREATE UNIQUE INDEX one_booking_per_slot ON appointments(slot) WHERE status IN ('booked','completed');
CREATE TABLE messages (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, patient TEXT NOT NULL REFERENCES patients(id), event TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE audit (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, event TEXT NOT NULL, entity TEXT NOT NULL, created TEXT NOT NULL);
`);
const now=()=>new Date().toISOString();
const uuid=()=>randomUUID();
const q=(sql,...params)=>db.prepare(sql).all(...params);
const one=(sql,...params)=>db.prepare(sql).get(...params);
const run=(sql,...params)=>db.prepare(sql).run(...params);
function fail(status,msg){throw Object.assign(new Error(msg),{status});}
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x;}catch(e){db.exec('ROLLBACK');throw e;}}
const safeId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
const safeDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'+03:30'));
const future=x=>safeDate(x)&&Date.parse(x+'+03:30')>Date.now();
function seed(tenant){
  // Synthetic appointments and a fully fictional patient; never real PII.
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
  const parts=day.match(/\d{4}-\d{2}-\d{2}/); const d=parts?parts[0]:new Date(Date.now()+86400000).toISOString().slice(0,10);
  for(const time of ['09:00','09:30','10:00','11:00','16:00','16:30'])run('INSERT INTO slots(id,tenant,start,duration) VALUES(?,?,?,?)',uuid(),tenant,d+'T'+time,30);
  const p=uuid();run('INSERT INTO patients VALUES(?,?,?,?,?,?,?)',p,tenant,'بیمار','نمونه','1995-05-01','09000000002',now());
  run('INSERT INTO files VALUES(?,?,?,?,?)',uuid(),tenant,p,'تصویر OPG آزمایشی',now());
  run('INSERT INTO consultations VALUES(?,?,?,?,?,?)',uuid(),tenant,p,'new','',now());
}
const SESSION_TTL=4*60*60*1000;
const FRONTEND_ORIGIN='https://nakhl-dental-refresh.onrender.com';
function session(req,res,crossOrigin=false,bootstrap=false){
  const token=crossOrigin?(req.headers.authorization||'').match(/^Bearer ([a-f0-9]{64})$/)?.[1]:(req.headers.cookie||'').match(/(?:^|;\s*)nakhl_demo=([a-f0-9]{64})(?:;|$)/)?.[1];
  let s=token?one('SELECT * FROM sessions WHERE id=? AND expires>?',token,Date.now()):null;
  if(!s){
    if(crossOrigin&&!bootstrap)fail(401,'نشست آزمایشی منقضی شده است؛ صفحه را تازه‌سازی کنید.');
    const id=randomBytes(32).toString('hex'),csrf=randomBytes(32).toString('hex');
    // Keep demo memory bounded; reject excessive sessions instead of growing without limit.
    if(one('SELECT COUNT(*) AS n FROM sessions').n>=300)fail(503,'ظرفیت نسخه نمایشی تکمیل است؛ بعداً تلاش کنید.');
    tx(()=>{run('INSERT INTO sessions(id,csrf,doctor,expires) VALUES(?,?,0,?)',id,csrf,Date.now()+SESSION_TTL);seed(id);});
    s=one('SELECT * FROM sessions WHERE id=?',id);
    const secure=process.env.RENDER==='true'||req.headers['x-forwarded-proto']==='https';
    if(!crossOrigin)res.setHeader('Set-Cookie',`nakhl_demo=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=14400${secure?'; Secure':''}`);
  }
  return s;
}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function validateCsrf(req,s){const a=Buffer.from(req.headers['x-csrf-token']||'');const b=Buffer.from(s.csrf);if(a.length!==b.length||!timingSafeEqual(a,b))fail(403,'درخواست معتبر نیست. صفحه را تازه‌سازی کنید.');}
async function body(req){if(!String(req.headers['content-type']||'').startsWith('application/json'))fail(415,'نوع درخواست مجاز نیست.');let n=0,buf=[];for await(const chunk of req){n+=chunk.length;if(n>65536)fail(413,'حجم درخواست بیش از حد مجاز است.');buf.push(chunk);}try{return JSON.parse(Buffer.concat(buf).toString('utf8'));}catch{fail(400,'درخواست نامعتبر است.');}}
function audit(tenant,event,entity){run('INSERT INTO audit VALUES(?,?,?,?,?)',uuid(),tenant,event,entity,now());}
function message(tenant,patient,event){run('INSERT INTO messages VALUES(?,?,?,?,?,?)',uuid(),tenant,patient,event,'simulated',now());}
function patientForDemo(tenant,variant){
  // Fixed fake personas only. No raw names, dates, phone or X-rays accepted.
  const list=[['سارا','آزمایشی','1992-06-15','09000000001'],['آرمان','نمونه','1988-01-20','09000000003'],['نورا','نمایشی','2001-10-10','09000000004']];
  const data=list[Number(variant)];
  if(!data)fail(400,'یک بیمار آزمایشی را انتخاب کنید.');
  let p=one('SELECT * FROM patients WHERE tenant=? AND mobile=?',tenant,data[3]);
  if(!p){const id=uuid();run('INSERT INTO patients VALUES(?,?,?,?,?,?,?)',id,tenant,...data,now());p=one('SELECT * FROM patients WHERE id=?',id);}
  return p;
}
function slots(tenant){return q(`SELECT s.id,s.start,s.duration,s.active,CASE WHEN EXISTS(SELECT 1 FROM appointments a WHERE a.slot=s.id AND a.status IN ('booked','completed')) THEN 1 ELSE 0 END AS booked FROM slots s WHERE tenant=? ORDER BY start`,tenant);}
function book(tenant,pid,slotId,source){
  if(!safeId(slotId))fail(400,'زمان نوبت را انتخاب کنید.');
  const slot=one('SELECT * FROM slots WHERE tenant=? AND id=? AND active=1',tenant,slotId);
  if(!slot||!future(slot.start))fail(409,'این زمان دیگر قابل رزرو نیست.');
  if(one("SELECT 1 FROM appointments WHERE slot=? AND status IN ('booked','completed')",slotId))fail(409,'این نوبت قبلاً رزرو شده است.');
  const id=uuid();run('INSERT INTO appointments VALUES(?,?,?,?,?,?,?)',id,tenant,pid,slotId,'booked',source,now());message(tenant,pid,'appointment_confirmed');audit(tenant,'appointment.created',id);return {id,start:slot.start,duration:slot.duration};
}
function doctor(s){if(!s.doctor)fail(401,'ابتدا ورود آزمایشی پزشک را انجام دهید.');}
function dashboard(tenant){
  return {
    patients:q('SELECT * FROM patients WHERE tenant=? ORDER BY created DESC',tenant).map(({tenant,...p})=>p),
    consultations:q('SELECT c.id,c.patient,c.status,c.note,c.created,p.given,p.family,p.mobile FROM consultations c JOIN patients p ON p.id=c.patient WHERE c.tenant=? ORDER BY c.created DESC',tenant),
    appointments:q('SELECT a.id,a.patient,a.status,a.source,a.created,s.start,s.duration,p.given,p.family FROM appointments a JOIN slots s ON s.id=a.slot JOIN patients p ON p.id=a.patient WHERE a.tenant=? ORDER BY s.start',tenant),
    slots:slots(tenant),
    files:q('SELECT id,patient,name,created FROM files WHERE tenant=? ORDER BY created DESC',tenant),
    messages:q('SELECT m.id,m.patient,m.event,m.status,m.created,p.given,p.family FROM messages m JOIN patients p ON p.id=m.patient WHERE m.tenant=? ORDER BY m.created DESC',tenant),
    audit:q('SELECT event,entity,created FROM audit WHERE tenant=? ORDER BY created DESC LIMIT 50',tenant)
  };
}
const files={'/':'index.html','/consultation':'index.html','/booking':'index.html','/doctor':'index.html','/app.js':'app.js','/style.css':'style.css','/demo-opg.svg':'demo-opg.svg','/brand/logo-mark.webp':'brand/logo-mark.webp','/brand/nakhl-palm-ivory.webp':'brand/nakhl-palm-ivory.webp','/brand/service-smile.webp':'brand/service-smile.webp','/brand/vazirmatn-arabic-normal.woff2':'brand/vazirmatn-arabic-normal.woff2','/brand/vazirmatn-latin-normal.woff2':'brand/vazirmatn-latin-normal.woff2'};
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const url=new URL(req.url,'http://localhost');const path=url.pathname;
  try{
    if(path==='/healthz')return json(res,200,{ok:true,mode:'demo'});
    if(req.method==='GET'&&files[path]){
      const f=files[path];const type=f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.webp')?'image/webp':f.endsWith('.woff2')?'font/woff2':'image/svg+xml';
      res.writeHead(200,{'Content-Type':type,'Cache-Control':f.startsWith('brand/')?'public, max-age=86400':'no-store'});return res.end(readFileSync(resolve(ROOT,'public',f)));
    }
    if(!path.startsWith('/api/'))return json(res,404,{error:'صفحه پیدا نشد.'});
    const crossOrigin=req.headers.origin===FRONTEND_ORIGIN;
    if(crossOrigin){
      res.setHeader('Access-Control-Allow-Origin',FRONTEND_ORIGIN);
      res.setHeader('Vary','Origin');
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-CSRF-Token');
      res.setHeader('Access-Control-Max-Age','600');
      if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
    }else if(req.headers.authorization){return json(res,403,{error:'مبدأ نشست مجاز نیست.'});}
    const bootstrap=req.method==='GET'&&path==='/api/session';
    const s=session(req,res,crossOrigin,bootstrap),tenant=s.id;
    if(bootstrap)return json(res,200,{csrf:s.csrf,doctor:!!s.doctor,mode:'demo',...(crossOrigin?{token:s.id}:{})});
    if(req.method==='GET'&&path==='/api/slots')return json(res,200,{slots:slots(tenant).filter(x=>x.active&&!x.booked&&future(x.start))});
    if(req.method==='GET'&&path==='/api/doctor/dashboard'){doctor(s);return json(res,200,dashboard(tenant));}
    if(req.method!=='POST')return json(res,404,{error:'مسیر پیدا نشد.'});
    validateCsrf(req,s);const b=await body(req);
    if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'درخواست نامعتبر است.');
    if(path==='/api/doctor/login'){run('UPDATE sessions SET doctor=1 WHERE id=?',tenant);audit(tenant,'doctor.demo_login',tenant);return json(res,200,{ok:true});}
    if(path==='/api/doctor/logout'){run('UPDATE sessions SET doctor=0 WHERE id=?',tenant);return json(res,200,{ok:true});}
    if(path==='/api/patient/verify'){
      if(!['0','1','2'].includes(String(b.variant))||b.code!=='123456')fail(400,'کد نمونه ۱۲۳۴۵۶ را وارد کنید.');
      run('UPDATE sessions SET verified=? WHERE id=?',String(b.variant),tenant);return json(res,200,{ok:true,mode:'demo'});
    }
    if(path==='/api/request'){
      if(s.verified!==String(b.variant))fail(403,'ابتدا شماره آزمایشی را تأیید کنید.');
      if(!['consultation','booking'].includes(b.kind)||b.sample!==true||b.consent!==true)fail(400,'برای ادامه، نمونه آزمایشی و تأیید را انتخاب کنید.');
      const allowed=new Set(['kind','variant','sample','consent','slot']);if(Object.keys(b).some(k=>!allowed.has(k)))fail(400,'نسخه نمایشی اطلاعات واقعی دریافت نمی‌کند.');
      const result=tx(()=>{
        const p=patientForDemo(tenant,b.variant);
        run('INSERT INTO files VALUES(?,?,?,?,?)',uuid(),tenant,p.id,'تصویر OPG آزمایشی',now());
        if(b.kind==='booking'){const a=book(tenant,p.id,b.slot,'patient');return {...a,kind:'booking',sms:'simulated'};}
        const id=uuid();run('INSERT INTO consultations VALUES(?,?,?,?,?,?)',id,tenant,p.id,'new','',now());message(tenant,p.id,'consultation_received');audit(tenant,'consultation.created',id);return {id,kind:'consultation',sms:'simulated'};
      });
      return json(res,201,result);
    }
    doctor(s);
    if(path==='/api/doctor/consultation'){
      if(!safeId(b.id)||!['new','reviewed','needs_visit','closed'].includes(b.status))fail(400,'وضعیت معتبر نیست.');
      const row=one('SELECT * FROM consultations WHERE tenant=? AND id=?',tenant,b.id);if(!row)fail(404,'درخواست پیدا نشد.');
      // Do not accept arbitrary clinical notes in public demo.
      const notes={new:'',reviewed:'بررسی آزمایشی انجام شد.',needs_visit:'نیاز به ویزیت حضوری (نمونه).',closed:'درخواست آزمایشی بسته شد.'};
      run('UPDATE consultations SET status=?,note=? WHERE tenant=? AND id=?',b.status,notes[b.status],tenant,b.id);audit(tenant,'consultation.updated',b.id);return json(res,200,{ok:true});
    }
    if(path==='/api/doctor/book'){
      if(!safeId(b.patient)||!one('SELECT 1 FROM patients WHERE tenant=? AND id=?',tenant,b.patient))fail(404,'پرونده پیدا نشد.');
      return json(res,201,tx(()=>book(tenant,b.patient,b.slot,'doctor')));
    }
    if(path==='/api/doctor/slots/bulk'){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(b.day||'')||!/^\d{2}:\d{2}$/.test(b.from||'')||!/^\d{2}:\d{2}$/.test(b.to||'')||!Number.isInteger(b.duration)||b.duration<15||b.duration>120)fail(400,'روز، بازه ساعت و مدت را معتبر وارد کنید.');
      const first=b.day+'T'+b.from,last=b.day+'T'+b.to;
      if(!future(first)||!safeDate(last))fail(400,'زمان باید در آینده باشد.');
      const from=Date.parse(first+'+03:30'),to=Date.parse(last+'+03:30'),step=b.duration*60000;
      if(to<=from||to-from>12*3600000||to-from<step)fail(400,'بازه ساعت معتبر نیست.');
      const existing=slots(tenant);let count=0;
      tx(()=>{for(let t=from;t+step<=to;t+=step){
        if(existing.some(x=>(x.active||x.booked)&&t<Date.parse(x.start+'+03:30')+x.duration*60000&&t+step>Date.parse(x.start+'+03:30')))continue;
        const local=new Date(t+210*60000).toISOString().slice(0,16);
        run('INSERT INTO slots(id,tenant,start,duration) VALUES(?,?,?,?)',uuid(),tenant,local,b.duration);count++;
      }});
      return json(res,201,{count});
    }
    if(path==='/api/doctor/slot'){
      if(!future(b.start)||!Number.isInteger(b.duration)||b.duration<15||b.duration>120)fail(400,'زمان آینده و مدت ۱۵ تا ۱۲۰ دقیقه انتخاب کنید.');
      const start=Date.parse(b.start+'+03:30'),end=start+b.duration*60000;
      if(slots(tenant).some(x=>(x.active||x.booked)&&start<Date.parse(x.start+'+03:30')+x.duration*60000&&end>Date.parse(x.start+'+03:30')))fail(409,'این زمان با نوبت دیگری هم‌پوشانی دارد.');
      run('INSERT INTO slots(id,tenant,start,duration) VALUES(?,?,?,?)',uuid(),tenant,b.start,b.duration);return json(res,201,{ok:true});
    }
    if(path==='/api/doctor/appointment'){
      if(!safeId(b.id)||!['cancelled','completed'].includes(b.status))fail(400,'وضعیت معتبر نیست.');
      const item=one("SELECT * FROM appointments WHERE tenant=? AND id=? AND status='booked'",tenant,b.id);if(!item)fail(409,'نوبت قابل تغییر نیست.');
      tx(()=>{run('UPDATE appointments SET status=? WHERE tenant=? AND id=?',b.status,tenant,b.id);if(b.status==='cancelled')message(tenant,item.patient,'appointment_cancelled');audit(tenant,'appointment.'+b.status,b.id);});
      return json(res,200,{ok:true});
    }
    return json(res,404,{error:'مسیر پیدا نشد.'});
  }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'خطای سرور. دوباره تلاش کنید.'});else res.end();if(!e.status)console.error('Demo operation failed',e.name);}
});
if(process.env.NODE_ENV!=='test')server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Nakhl demo ready; real data is disabled'));
export {server};
