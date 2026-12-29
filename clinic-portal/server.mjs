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
CREATE TABLE clinical_options (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('finding','treatment')), label TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, UNIQUE(tenant,kind,label));
CREATE TABLE treatments (id TEXT PRIMARY KEY, tenant TEXT NOT NULL, patient TEXT NOT NULL REFERENCES patients(id), jaw TEXT NOT NULL, tooth INTEGER NOT NULL, finding_id TEXT NOT NULL REFERENCES clinical_options(id), treatment_id TEXT REFERENCES clinical_options(id), status TEXT NOT NULL, priority TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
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
const DEFAULT_FINDINGS=['سالم / بدون یافته','پوسیدگی دندان','پوسیدگی ثانویه','ترمیم معیوب','شکستگی دندان','ترک دندان','سایش دندان','فرسایش مینای دندان','حساسیت دندانی','تغییر رنگ دندان','دندان ازدست‌رفته','دندان نهفته','دندان نیمه‌نهفته','نامرتبی دندان','فاصله بین دندان‌ها','التهاب لثه','خونریزی لثه','تحلیل لثه','جرم دندانی','پلاک دندانی','لقی دندان','مشکل پریودنتال','التهاب پالپ','نکروز پالپ','مشکل پری‌آپیکال','آبسه دندانی','درمان ریشه قبلی','روکش معیوب','پروتز معیوب','مشکل ایمپلنت','دندان شیری باقی‌مانده','دندان اضافی','نیاز به بررسی بیشتر'];
const DEFAULT_TREATMENTS=['معاینه و پیگیری','آموزش بهداشت دهان','جرم‌گیری و بروساژ','فلورایدتراپی','فیشور سیلانت','ترمیم کامپوزیت','ترمیم آمالگام','ترمیم موقت','بازسازی دندان','درمان ریشه','درمان مجدد ریشه','پالپوتومی','پالپکتومی','کشیدن دندان','جراحی دندان نهفته','درمان لثه','روکش دندان','لمینت','ونیر کامپوزیت','بلیچینگ','ایمپلنت','بریج','پروتز متحرک','ارتودنسی','الاینر شفاف','نایت گارد','بررسی رادیوگرافی','ارجاع به متخصص'];
const clinicalStatus=['planned','in_progress','completed','follow_up'];
const clinicalPriority=['routine','soon','urgent'];
const validTooth=(jaw,tooth)=>{
  if(!Number.isInteger(tooth))return false;
  const quadrant=Math.floor(tooth/10),n=tooth%10;
  return (jaw==='upper'?[1,2,5,6]:jaw==='lower'?[3,4,7,8]:[]).includes(quadrant)&&n>=1&&n<=(quadrant<=4?8:5);
};
function seed(tenant){
  // Synthetic appointments and a fully fictional patient; never real PII.
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
  const parts=day.match(/\d{4}-\d{2}-\d{2}/); const d=parts?parts[0]:new Date(Date.now()+86400000).toISOString().slice(0,10);
  for(const time of ['09:00','09:30','10:00','11:00','16:00','16:30'])run('INSERT INTO slots(id,tenant,start,duration) VALUES(?,?,?,?)',uuid(),tenant,d+'T'+time,30);
  const p=uuid();run('INSERT INTO patients VALUES(?,?,?,?,?,?,?)',p,tenant,'بیمار','نمونه','1995-05-01','09000000002',now());
  run('INSERT INTO files VALUES(?,?,?,?,?)',uuid(),tenant,p,'تصویر OPG آزمایشی',now());
  run('INSERT INTO consultations VALUES(?,?,?,?,?,?)',uuid(),tenant,p,'new','',now());
  for(const [kind,labels] of [['finding',DEFAULT_FINDINGS],['treatment',DEFAULT_TREATMENTS]])
    for(const label of labels)run('INSERT INTO clinical_options(id,tenant,kind,label) VALUES(?,?,?,?)',uuid(),tenant,kind,label);
}
const SESSION_TTL=4*60*60*1000;
const FRONTEND_ORIGIN='https://nakhl-dental-refresh.onrender.com';
const DIRECT_ORIGIN='https://nakhl-dental-portal-demo.onrender.com';
const DIRECT_HTML="<!doctype html><html lang=\"fa\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"theme-color\" content=\"#153d36\"><title>ورود مستقیم پزشک | کلینیک نخل</title><link rel=\"preconnect\" href=\"https://nakhl-dental-refresh.onrender.com\" crossorigin><link rel=\"stylesheet\" href=\"https://nakhl-dental-refresh.onrender.com/forms/style.css?v=arch3d-20261229b\"><script defer src=\"https://nakhl-dental-refresh.onrender.com/forms/app.js?v=loginfix-20261229\"></script></head><body class=\"doctor-page\"><header class=\"topbar\"><a class=\"brand\" href=\"https://nakhl-dental-refresh.onrender.com/\"><img class=\"brand-logo\" src=\"https://nakhl-dental-refresh.onrender.com/forms/brand/logo-mark.webp\" alt=\"کلینیک نخل\" width=\"48\" height=\"48\"><span><b>کلینیک دندانپزشکی نخل</b><small>ورود مستقیم آزمایشی پزشک</small></span></a><nav><a href=\"https://nakhl-dental-refresh.onrender.com/forms/doctor.html?v=loginfix-20261229\">درگاه اصلی پنل</a></nav></header><div class=\"demo-banner\"><b>نسخه آزمایشی مستقل</b><span>این مسیر از نشست جداگانه استفاده می‌کند. اطلاعات واقعی بیمار وارد نکنید.</span></div><main id=\"app\" class=\"shell\" aria-live=\"polite\"><div class=\"surface loading\">در حال بارگیری پنل پزشک…</div></main><footer><a href=\"https://nakhl-dental-refresh.onrender.com/\">بازگشت به سایت نخل</a><span>سامانه آزمایشی</span></footer></body></html>";
const DIRECT_ASSETS=new Set(['/forms/brand/logo-mark.webp','/forms/demo-opg.svg','/forms/odontogram/incisor.webp','/forms/odontogram/canine.webp','/forms/odontogram/premolar.webp','/forms/odontogram/molar.webp','/forms/odontogram/fallback.webp','/forms/brand/vazirmatn-arabic-normal.woff2','/forms/brand/vazirmatn-latin-normal.woff2']);
function session(req,res,crossOrigin=false,bootstrap=false){
  const token=crossOrigin?(req.headers.authorization||'').match(/^Bearer ([a-f0-9]{64})$/)?.[1]:(req.headers.cookie||'').match(/(?:^|;\s*)nakhl_demo=([a-f0-9]{64})(?:;|$)/)?.[1];
  let s=token?one('SELECT * FROM sessions WHERE id=? AND expires>?',token,Date.now()):null;
  if(!s){
    if(crossOrigin&&!bootstrap)fail(401,'نشست آزمایشی منقضی شده است؛ صفحه را تازه‌سازی کنید.');
    const id=randomBytes(32).toString('hex'),csrf=randomBytes(32).toString('hex');
    // Remove expired isolated *synthetic* demo tenants before counting capacity.
    // Dependent rows first; this does not touch any active session.
    const expired=q('SELECT id FROM sessions WHERE expires<=?',Date.now());
    if(expired.length)tx(()=>{for(const {id:old} of expired){
      for(const table of ['treatments','clinical_options','appointments','consultations','files','messages','audit','slots','patients'])run('DELETE FROM '+table+' WHERE tenant=?',old);
      run('DELETE FROM sessions WHERE id=?',old);
    }});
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
    catalog:q('SELECT id,kind,label,active FROM clinical_options WHERE tenant=? ORDER BY kind,label',tenant),
    treatments:q(`SELECT t.id,t.patient,t.jaw,t.tooth,t.finding_id,t.treatment_id,t.status,t.priority,t.created,t.updated,f.label AS finding, p.label AS treatment FROM treatments t JOIN clinical_options f ON f.id=t.finding_id LEFT JOIN clinical_options p ON p.id=t.treatment_id WHERE t.tenant=? AND t.active=1 ORDER BY t.updated DESC`,tenant),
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
    if(req.method==='GET'&&path==='/doctor-direct'){
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' "+FRONTEND_ORIGIN+"; style-src 'self' 'unsafe-inline' "+FRONTEND_ORIGIN+"; img-src 'self' data: "+FRONTEND_ORIGIN+"; font-src 'self' "+FRONTEND_ORIGIN+"; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(DIRECT_HTML);
    }
    if(req.method==='GET'&&DIRECT_ASSETS.has(path)){res.writeHead(302,{Location:FRONTEND_ORIGIN+path,'Cache-Control':'public, max-age=3600'});return res.end();}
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
    // One explicit same-origin or allowlisted frontend click opens an isolated synthetic demo.
    // This is not a real physician authentication endpoint; origin and tenant remain restricted.
    if(req.method==='POST'&&path==='/api/doctor/open'){
      if(!crossOrigin&&req.headers.origin!==DIRECT_ORIGIN)fail(403,'مبدأ ورود مجاز نیست.');
      const opened=session(req,res,crossOrigin,true);
      run('UPDATE sessions SET doctor=1 WHERE id=?',opened.id);audit(opened.id,'doctor.demo_login',opened.id);
      return json(res,200,{mode:'demo',doctor:true,csrf:opened.csrf,...(crossOrigin?{token:opened.id}:{}),dashboard:dashboard(opened.id)});
    }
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
    if(path==='/api/doctor/catalog'){
      if(!['finding','treatment'].includes(b.kind)||!['add','remove','restore'].includes(b.action))fail(400,'نوع گزینه معتبر نیست.');
      if(b.action==='add'){
        const label=typeof b.label==='string'?b.label.trim().replace(/\s+/gu,' ').normalize('NFC'):'';
        // Public demo accepts only short clinical vocabulary, never notes,
        // patient identifiers, phone numbers or uploaded medical records.
        if(label.length<2||label.length>65||!(/^[\p{L}\p{M}\p{Zs}\u200c\-\/()]+$/u.test(label)))fail(400,'فقط یک اصطلاح کوتاه درمانی، بدون اطلاعات بیمار وارد کنید.');
        const old=one('SELECT id FROM clinical_options WHERE tenant=? AND kind=? AND label=?',tenant,b.kind,label);
        if(old){run('UPDATE clinical_options SET active=1 WHERE tenant=? AND id=?',tenant,old.id);return json(res,200,{ok:true,id:old.id});}
        if(one('SELECT COUNT(*) AS n FROM clinical_options WHERE tenant=?',tenant).n>=150)fail(400,'ظرفیت فهرست آزمایشی تکمیل است.');
        const id=uuid();run('INSERT INTO clinical_options(id,tenant,kind,label) VALUES(?,?,?,?)',id,tenant,b.kind,label);audit(tenant,'catalog.added',id);return json(res,201,{ok:true,id});
      }
      if(!safeId(b.id)||!one('SELECT id FROM clinical_options WHERE tenant=? AND kind=? AND id=?',tenant,b.kind,b.id))fail(404,'گزینه پیدا نشد.');
      run('UPDATE clinical_options SET active=? WHERE tenant=? AND id=?',b.action==='restore'?1:0,tenant,b.id);
      audit(tenant,'catalog.'+b.action,b.id);return json(res,200,{ok:true});
    }
    if(path==='/api/doctor/treatment'){
      if(!safeId(b.patient)||!one('SELECT 1 FROM patients WHERE tenant=? AND id=?',tenant,b.patient))fail(404,'پرونده پیدا نشد.');
      if(b.action==='remove'){
        if(!safeId(b.id)||!one('SELECT id FROM treatments WHERE tenant=? AND patient=? AND id=? AND active=1',tenant,b.patient,b.id))fail(404,'معاینه پیدا نشد.');
        run('UPDATE treatments SET active=0,updated=? WHERE tenant=? AND id=?',now(),tenant,b.id);audit(tenant,'treatment.removed',b.id);return json(res,200,{ok:true});
      }
      if(b.action!=='save'||!validTooth(b.jaw,b.tooth)||!clinicalStatus.includes(b.status)||!clinicalPriority.includes(b.priority))fail(400,'فک، شماره دندان، وضعیت و اولویت را معتبر انتخاب کنید.');
      const current=b.id&&safeId(b.id)?one('SELECT * FROM treatments WHERE tenant=? AND patient=? AND id=? AND active=1',tenant,b.patient,b.id):null;
      if(b.id&&!current)fail(404,'معاینه پیدا نشد.');
      const find=one('SELECT id,active FROM clinical_options WHERE tenant=? AND kind=? AND id=?',tenant,'finding',String(b.finding||''));
      const plan=b.treatment?one('SELECT id,active FROM clinical_options WHERE tenant=? AND kind=? AND id=?',tenant,'treatment',String(b.treatment)):null;
      if(!find||(!find.active&&current?.finding_id!==find.id)|| (b.treatment&&(!plan||(!plan.active&&current?.treatment_id!==plan.id))))fail(400,'گزینه معاینه یا درمان معتبر نیست.');
      if(current){
        run('UPDATE treatments SET jaw=?,tooth=?,finding_id=?,treatment_id=?,status=?,priority=?,updated=? WHERE tenant=? AND id=?',b.jaw,b.tooth,find.id,plan?.id||null,b.status,b.priority,now(),tenant,current.id);
        audit(tenant,'treatment.updated',current.id);return json(res,200,{ok:true,id:current.id});
      }
      if(one('SELECT COUNT(*) AS n FROM treatments WHERE tenant=?',tenant).n>=500)fail(400,'ظرفیت نمونه‌های درمان تکمیل است.');
      const id=uuid(),time=now();run('INSERT INTO treatments(id,tenant,patient,jaw,tooth,finding_id,treatment_id,status,priority,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,tenant,b.patient,b.jaw,b.tooth,find.id,plan?.id||null,b.status,b.priority,time,time);
      audit(tenant,'treatment.created',id);return json(res,201,{ok:true,id});
    }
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
