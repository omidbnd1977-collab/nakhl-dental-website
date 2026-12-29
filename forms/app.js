'use strict';
const app=document.getElementById('app');
const state={session:null,view:'consultation',variant:'0',verified:false,sample:false,step:1,slot:'',tab:'overview',dashboard:null,patient:null,refreshing:false,connection:'connecting',lastSync:null,busy:0,examEdit:null,examDraft:null,catalogKind:'finding',opgZoom:1};
const fake=[{given:'سارا',family:'آزمایشی',birth:'1992-06-15',mobile:'09000000001'},{given:'آرمان',family:'نمونه',birth:'1988-01-20',mobile:'09000000003'},{given:'نورا',family:'نمایشی',birth:'2001-10-10',mobile:'09000000004'}];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fa=n=>Number(n).toLocaleString('fa-IR');
const fmt=x=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'}).format(new Date(x.length===16?x+'+03:30':x));}catch{return '—';}};
const birthday=x=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'long',timeZone:'Asia/Tehran'}).format(new Date(x+'T00:00:00+03:30'));}catch{return '—';}};
const statuses={new:'در انتظار بررسی',reviewed:'بررسی شده',needs_visit:'نیاز به ویزیت',closed:'بسته شده',booked:'ثبت شده',cancelled:'لغو شده',completed:'انجام شده'};
const events={consultation_received:'دریافت درخواست مشاوره',appointment_confirmed:'تأیید نوبت',appointment_cancelled:'لغو نوبت'};
const btn=(label,action,cl='secondary',id='')=>`<button type="button" class="btn ${cl}" data-action="${action}"${id?` data-id="${esc(id)}"`:''}>${label}</button>`;
const pill=s=>`<span class="pill ${esc(s)}">${esc(statuses[s]||s)}</span>`;
const empty=t=>`<div class="empty">${esc(t)}</div>`;
const API='https://nakhl-dental-portal-demo.onrender.com';
const SESSION_KEY='nakhl.demo.session.v1';
let sessionPromise=null;
function savedToken(){try{return localStorage.getItem(SESSION_KEY)||sessionStorage.getItem(SESSION_KEY)||'';}catch{return '';}}
function keepToken(token){try{sessionStorage.setItem(SESSION_KEY,token);localStorage.setItem(SESSION_KEY,token);}catch{}}
function connectionStatus(status,message=''){
  state.connection=status;
  const el=document.getElementById('doctor-connection');if(el){el.dataset.state=status;el.textContent=message||({live:'متصل · به‌روزرسانی خودکار',connecting:'در حال اتصال به سرور آزمایشی…',offline:'ارتباط قطع است · تلاش مجدد',ready:'سرور آماده است'}[status]||status);}
  const sync=document.getElementById('doctor-sync-time');if(sync&&state.lastSync)sync.textContent='آخرین دریافت: '+new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Tehran'}).format(state.lastSync);
}
async function request(path,data,token,csrf){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(data!==undefined){headers['Content-Type']='application/json';headers['X-CSRF-Token']=csrf;}
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),65000);
  try{
    const r=await fetch(API+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',cache:'no-store',signal:ctl.signal});
    if(!r.headers.get('Content-Type')?.includes('application/json'))throw Error('سرور در حال آماده‌سازی است؛ دوباره تلاش کنید.');
    const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'عملیات انجام نشد.'),{status:r.status});return d;
  }catch(e){if(e.name==='AbortError')throw Error('پاسخ سرور طول کشید؛ دوباره تلاش کنید.');throw e;}finally{clearTimeout(timeout);}
}
function ensureSession(){
  if(state.session)return Promise.resolve(state.session);
  if(!sessionPromise)sessionPromise=(async()=>{
    if(page==='doctor')connectionStatus('connecting');
    for(let i=0;i<2;i++){try{const d=await request('/api/session',undefined,savedToken());if(!d.token||d.mode!=='demo')throw Error('نشست آزمایشی معتبر نیست.');state.session=d;keepToken(d.token);if(page==='doctor')connectionStatus('ready');return d;}catch(e){if(i===1){if(page==='doctor')connectionStatus('offline',e.message);throw e;}await new Promise(r=>setTimeout(r,1200));}}
  })().finally(()=>sessionPromise=null);
  return sessionPromise;
}
async function api(path,data){const s=await ensureSession();if(path==='/api/session')return s;return request(path,data,s.token,s.csrf);}
const page=location.pathname.split('/').pop()?.replace('.html','')||'consultation';
function toast(msg,isError=false){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast'+(isError?' error':'');el.setAttribute('role','status');el.textContent=msg;document.body.appendChild(el);setTimeout(()=>el.remove(),4000);}
function nav(){for(const a of document.querySelectorAll('.topbar nav a')){if(a.getAttribute('href')===location.pathname)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}}
function home(){app.innerHTML=`<section class="hero"><span class="eyebrow">درگاه یکپارچه نخل</span><h1>مراقبت از لبخند، از همین‌جا آغاز می‌شود.</h1><p>درخواست مشاوره تخصصی، مشاهده زمان‌های آزاد و مدیریت پرونده‌ها در یک سامانه یکپارچه.</p></section><div class="choices"><article class="choice"><div class="ico">✚</div><h2>دریافت مشاوره</h2><p>ثبت مشخصات و تصویر OPG برای بررسی توسط پزشک.</p><a class="btn primary" href="/forms/consultation.html">شروع مشاوره ←</a></article><article class="choice"><div class="ico">▦</div><h2>رزرو نوبت آنلاین</h2><p>ثبت اولیه بیمار و انتخاب زمان آزاد کلینیک.</p><a class="btn primary" href="/forms/booking.html">انتخاب نوبت ←</a></article><article class="choice"><div class="ico">▤</div><h2>پنل پزشک</h2><p>مشاوره‌ها، پرونده بیمار، نوبت‌ها و برنامه کاری.</p><a class="btn secondary" href="/forms/doctor.html">ورود آزمایشی ←</a></article></div>`;}
function flowBrand(kind){
  return `<aside class="flow-brand" aria-label="کلینیک دندانپزشکی نخل"><img src="/forms/brand/service-smile.webp" alt="لبخند زیبا؛ تصویر معرفی خدمات کلینیک نخل" width="1024" height="1024" decoding="async">
  <div class="flow-brand-copy"><h2>${kind==='booking'?'لبخندی سالم، نوبتی مطمئن':'زیبایی، از یک لبخند آغاز می‌شود.'}</h2><p>کلینیک دندانپزشکی نخل · دکتر صحرا عباسی، قشم</p></div><div class="flow-brand-note">نسخه آزمایشی؛ بدون اطلاعات پزشکی واقعی</div></aside>`;
}
async function patientForm(kind){
  state.view=kind;
  const p=fake[Number(state.variant)],isBook=kind==='booking',step=state.step||1;
  let content='';
  if(step===1){
    content=`<h2>مشخصات و تأیید موبایل</h2><p class="muted">برای امتحان کردن فرم، یکی از هویت‌های ساختگی را انتخاب کنید.</p>
    <div class="form-grid"><label class="field full">انتخاب بیمار نمونه<select id="variant" name="variant">${fake.map((x,i)=>`<option value="${i}" ${String(i)===state.variant?'selected':''}>${esc(x.given+' '+x.family)}</option>`).join('')}</select></label>
    <label class="field">نام<input readonly value="${esc(p.given)}"></label><label class="field">نام خانوادگی<input readonly value="${esc(p.family)}"></label><label class="field">تاریخ تولد شمسی<input readonly value="${esc(birthday(p.birth))}"></label><label class="field">شماره موبایل<input readonly dir="ltr" value="${esc(p.mobile)}"></label></div>
    <div class="verify-box"><b>تأیید شماره موبایل</b>${state.verified?'<span class="pill reviewed">✓ شماره آزمایشی تأیید شد</span>':`<small>کد نمایشی ۱۲۳۴۵۶ را وارد کنید؛ پیامک واقعی ارسال نمی‌شود.</small><input id="otp" inputmode="numeric" autocomplete="one-time-code" placeholder="۱۲۳۴۵۶" maxlength="6" aria-label="کد آزمایشی" required></div>`}${state.verified?'</div>':''}
    <div class="wizard-buttons"><button class="btn primary" type="submit">${state.verified?'ادامه به تصویر OPG':'تأیید شماره و ادامه'} ←</button></div>`;
  }else if(step===2){
    content=`<h2>تصویر پانورامیک دندان (OPG)</h2><p class="muted">در نسخه عملیاتی تصویر رادیوگرافی برای پزشک ارسال می‌شود. در این نسخه فقط تصویر شماتیک آزمایشی قابل افزودن است.</p>
    <div class="wizard-upload">${state.sample?`<img class="opg-preview" src="/forms/demo-opg.svg" alt="تصویر شماتیک ساختگی OPG"><span class="opg-confirm">✓ تصویر نمونه آماده ثبت است</span>${btn('حذف نمونه','remove-sample')}`:`<div class="upload-mark">▧</div><b>افزودن تصویر OPG</b><small>پیش‌نمایش تصویر به پرونده بیمار نمونه پیوست می‌شود.</small>${btn('انتخاب تصویر نمونه','sample','secondary')}`}</div>
    <div class="wizard-buttons">${btn('بازگشت','wizard-back','secondary')}<button class="btn primary" type="submit" ${state.sample?'':'disabled'}>ادامه و بررسی نهایی ←</button></div>`;
  }else{
    const d=isBook?await api('/api/slots'):{slots:[]};
    content=`<h2>${isBook?'انتخاب زمان و تأیید نوبت':'بازبینی و ارسال درخواست'}</h2><p class="muted">اطلاعات نمونه را بازبینی و ثبت آزمایشی را تأیید کنید.</p>
    <div class="review-summary"><div class="row"><span>بیمار</span><b>${esc(p.given+' '+p.family)}</b></div><div class="row"><span>تاریخ تولد</span><b>${esc(birthday(p.birth))}</b></div><div class="row"><span>موبایل تأیید شده</span><b dir="ltr">${esc(p.mobile)}</b></div><div class="row"><span>تصویر OPG</span><b>✓ نمونه آماده ثبت</b></div></div>
    ${isBook?`<h2>زمان‌های آزاد کلینیک</h2><p class="muted">زمان‌ها به وقت ایران هستند.</p><div class="slots">${d.slots.length?d.slots.map(x=>`<label class="slot"><input type="radio" name="slot" value="${esc(x.id)}" ${state.slot===x.id?'checked':''} required><b>${esc(fmt(x.start))}</b><span>${fa(x.duration)} دقیقه</span></label>`).join(''):empty('زمان آزاد فعلاً وجود ندارد؛ پزشک از پنل زمان اضافه می‌کند.')}</div>`:''}
    <label class="consent"><input type="checkbox" name="consent" required><span>تأیید می‌کنم که این صرفاً یک ثبت آزمایشی با داده‌های ساختگی است.</span></label>
    <div class="wizard-buttons">${btn('بازگشت','wizard-back','secondary')}<button class="btn primary" type="submit" ${isBook&&!d.slots.length?'disabled':''}>${isBook?'تأیید و ثبت نوبت آزمایشی':'ارسال درخواست آزمایشی مشاوره'} ←</button></div>`;
  }
  app.innerHTML=`<div class="portal-flow"><div class="flow-main"><header class="flow-header"><h1>${isBook?'رزرو نوبت آنلاین':'دریافت مشاوره تخصصی'}</h1><p>${isBook?'زمان مناسب ویزیت خود را در سه مرحله انتخاب کنید.':'در سه مرحله درخواست مشاوره خود را برای پزشک ثبت کنید.'}</p></header>
  <div class="wizard-steps" aria-label="مراحل فرم">${['مشخصات بیمار','تصویر OPG',isBook?'ثبت نوبت':'ثبت درخواست'].map((label,i)=>`<div class="wizard-step ${step===i+1?'active':step>i+1?'done':''}" ${step===i+1?'aria-current="step"':''}><i>${step>i+1?'✓':fa(i+1)}</i><span>${label}</span></div>`).join('')}</div>
  <form id="patient-form" class="wizard-card"><div class="form-content">${content}</div><div class="form-error" id="form-error" role="alert"></div></form></div>${flowBrand(kind)}</div>`;
}
function success(result){app.innerHTML=`<div class="wrap surface state-ok"><div class="check">✓</div><h1 class="page-title">${result.kind==='booking'?'نوبت آزمایشی ثبت شد':'درخواست مشاوره آزمایشی ثبت شد'}</h1><p class="muted">در پنل پزشک همین مرورگر، درخواست و پرونده قابل مشاهده است.</p><div class="confirmation">${result.start?`زمان نوبت: <b>${esc(fmt(result.start))}</b><br>`:''}کد پیگیری: <b dir="ltr">${esc(result.id.slice(0,8).toUpperCase())}</b><br>وضعیت پیامک: شبیه‌سازی‌شده، بدون ارسال واقعی.</div><div class="row"><a class="btn secondary" href="/">بازگشت به سایت نخل</a><a class="btn primary" href="/forms/doctor.html">مشاهده در پنل پزشک ←</a></div></div>`;}
const icons={overview:'⌂',consultations:'✚',appointments:'▦',patients:'▤',schedule:'◫',catalog:'≡',messages:'✉',audit:'◷'};
const tabs=[['overview','نمای کلی'],['consultations','درخواست‌های مشاوره'],['appointments','نوبت‌ها'],['patients','پرونده و معاینات'],['schedule','تقویم و زمان‌بندی'],['catalog','مدیریت گزینه‌های معاینه'],['messages','پیامک‌ها'],['audit','گزارش فعالیت']];
const treatmentStatuses={planned:'برنامه‌ریزی‌شده',in_progress:'در حال درمان',completed:'انجام‌شده',follow_up:'پیگیری'};
const priorities={routine:'عادی',soon:'اولویت بالا',urgent:'فوری'};
const jawNames={upper:'فک بالا',lower:'فک پایین'};
function login(){
  document.body.classList.add('doctor-page');
  app.innerHTML=`<div class="doctor-login"><div class="doctor-login-brand"><img src="/forms/brand/logo-mark.webp" alt="نخل"><h2>مدیریت کلینیک نخل</h2><p>مشاوره، نوبت‌دهی و پرونده‌های بیمار در یک فضای کاری یکپارچه</p><div class="doctor-login-features"><span>◫ مدیریت نوبت</span><span>▤ پرونده و OPG</span><span>✚ معاینات دندانی</span></div></div><div class="doctor-login-card"><span class="doctor-overline">ورود پزشک</span><h1>خوش آمدید، دکتر عباسی</h1><p>این درگاه آزمایشی است و به اطلاعات واقعی بیماران متصل نیست.</p><div class="doctor-connection" id="doctor-connection" data-state="${state.connection}">${state.connection==='offline'?'ارتباط قطع است · تلاش مجدد':state.connection==='ready'?'سرور آماده است':'در حال اتصال به سرور آزمایشی…'}</div><p id="doctor-login-error" class="form-error" role="alert"></p>${btn('ورود به پنل آزمایشی','login','primary full')}<a class="doctor-back" href="/">بازگشت به سایت کلینیک</a><small>ممکن است اولین اتصال پس از توقف سرویس رایگان چند ثانیه طول بکشد.</small></div></div>`;
}
const kpis=d=>[['consultations','مشاوره جدید',d.consultations.filter(x=>x.status==='new').length,'✚','amber'],['appointments','نوبت فعال',d.appointments.filter(x=>x.status==='booked').length,'▦','green'],['patients','پرونده بیماران',d.patients.length,'▤','blue'],['patients','معاینات ثبت‌شده',(d.treatments||[]).length,'✓','gold']];
function kpiHtml(d){return kpis(d).map(([id,label,count,ico,color])=>`<button type="button" class="doctor-kpi ${color}" data-action="tab" data-id="${id}"><span class="doctor-kpi-icon">${ico}</span><span class="doctor-kpi-label">${label}</span><b>${fa(count)}</b><span class="doctor-kpi-arrow">←</span></button>`).join('');}
function dashboardShell(){
  const d=state.dashboard;
  document.body.classList.add('doctor-page');
  const date=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'full',timeZone:'Asia/Tehran'}).format(new Date());
  app.innerHTML=`<div class="doctor-layout"><aside class="doctor-sidebar"><div class="doctor-sidebar-brand"><img src="/forms/brand/logo-mark.webp" alt="نخل"><div><b>نخل | پنل پزشک</b><small>مدیریت کلینیک</small></div></div><nav aria-label="منوی پنل">${tabs.map(([id,label])=>`<button type="button" data-action="tab" data-id="${id}" class="${state.tab===id?'active':''}" ${state.tab===id?'aria-current="page"':''}><span class="doctor-nav-icon">${icons[id]}</span><span>${label}</span>${id==='consultations'&&d.consultations.some(c=>c.status==='new')?`<i class="nav-count">${fa(d.consultations.filter(c=>c.status==='new').length)}</i>`:''}</button>`).join('')}</nav><div class="doctor-sidebar-bottom"><span>نسخه آزمایشی · بدون داده واقعی</span>${btn('خروج از پنل','logout','danger')}</div></aside><div class="doctor-main"><header class="doctor-dashboard-top"><div><p class="doctor-date">${date}</p><h1>دکتر صحرا عباسی</h1><p class="doctor-subtitle">داشبورد مدیریت کلینیک</p></div><div class="doctor-top-actions"><div class="doctor-connection" id="doctor-connection" data-state="live">متصل · به‌روزرسانی خودکار</div><small id="doctor-sync-time"></small>${btn('به‌روزرسانی','refresh')}</div></header><div class="doctor-kpis" id="doctor-kpis">${kpiHtml(d)}</div><section id="panel" class="doctor-panel"></section><div class="doctor-demo-note">این نسخه برای بررسی گردش کار است؛ اطلاعات واقعی بیمار یا تصویر پزشکی وارد نکنید.</div></div></div>`;
  connectionStatus(state.connection==='offline'?'offline':'live');
  renderPanel();
}
function updateDashboardSummary(){const k=document.getElementById('doctor-kpis');if(k)k.innerHTML=kpiHtml(state.dashboard);connectionStatus('live');}
function overview(d){
  const cons=d.consultations.slice(0,5),apt=d.appointments.filter(a=>a.status==='booked').slice(0,5),patients=d.patients.slice(0,5);
  return `<div class="doctor-overview"><div class="doctor-overview-head"><div><h2>نمای کلی کلینیک</h2><p class="muted">وضعیت درخواست‌ها و نوبت‌ها در یک نگاه</p></div>${btn('تنظیم نوبت جدید','tab','primary','schedule')}</div><div class="doctor-overview-grid"><article class="doctor-module"><div class="doctor-module-head"><h3>درخواست‌های مشاوره اخیر</h3>${btn('همه','tab','secondary','consultations')}</div>${cons.length?cons.map(c=>`<div class="doctor-list-row"><span class="doctor-avatar">${esc(c.given[0])}</span><div><b>${esc(c.given+' '+c.family)}</b><small>${esc(fmt(c.created))}</small></div>${pill(c.status)}${btn('پرونده','patient','secondary',c.patient)}</div>`).join(''):empty('درخواستی ثبت نشده است.')}</article><article class="doctor-module"><div class="doctor-module-head"><h3>نوبت‌های پیش رو</h3>${btn('همه','tab','secondary','appointments')}</div>${apt.length?apt.map(x=>`<div class="doctor-list-row"><span class="doctor-avatar">◷</span><div><b>${esc(x.given+' '+x.family)}</b><small>${esc(fmt(x.start))}</small></div>${pill(x.status)}</div>`).join(''):empty('نوبت فعالی ثبت نشده است.')}</article></div><article class="doctor-module"><div class="doctor-module-head"><h3>دسترسی سریع به پرونده‌ها</h3>${btn('همه پرونده‌ها','tab','secondary','patients')}</div><div class="doctor-patient-grid">${patients.map(p=>`<button type="button" class="doctor-patient-card" data-action="patient" data-id="${esc(p.id)}"><span class="doctor-avatar">${esc(p.given[0])}</span><div><b>${esc(p.given+' '+p.family)}</b><small>پرونده ${esc(p.id.slice(0,8))}</small></div><span>←</span></button>`).join('')||empty('پرونده‌ای وجود ندارد.')}</div></article></div>`;
}
function toothOptions(jaw,value){
  const groups=jaw==='upper'?[[1,'دائمی راست',8],[2,'دائمی چپ',8],[5,'شیری راست',5],[6,'شیری چپ',5]]:[[4,'دائمی راست',8],[3,'دائمی چپ',8],[8,'شیری راست',5],[7,'شیری چپ',5]];
  return '<option value="">انتخاب شماره دندان</option>'+groups.map(([q,label,n])=>`<optgroup label="${label}">${Array.from({length:n},(_,i)=>q*10+i+1).map(t=>`<option value="${t}" ${Number(value)===t?'selected':''}>${fa(t)}</option>`).join('')}</optgroup>`).join('');
}
function catalogOptions(kind,value,optional=false){
  return `<option value="">${optional?'بدون انتخاب / پس از معاینه':'انتخاب از فهرست'}</option>`+(state.dashboard.catalog||[]).filter(x=>x.kind===kind&&(x.active||x.id===value)).map(x=>`<option value="${esc(x.id)}" ${x.id===value?'selected':''}>${esc(x.label)}${x.active?'':' (غیرفعال)'}</option>`).join('');
}
function examinationPanel(p){
  const d=state.dashboard, records=(d.treatments||[]).filter(x=>x.patient===p.id);
  const old=records.find(x=>x.id===state.examEdit);
  const draft=state.examDraft||{jaw:old?.jaw||'upper',tooth:old?.tooth||'',finding:old?.finding_id||'',treatment:old?.treatment_id||'',status:old?.status||'planned',priority:old?.priority||'routine'};
  const fs=d.files.filter(x=>x.patient===p.id);
  return `<section class="doctor-exam"><div class="doctor-section-heading"><div><h2>معاینات و طرح درمان</h2><p>پرونده ${esc(p.given+' '+p.family)}</p></div><span class="doctor-count">${fa(records.length)} مورد ثبت‌شده</span></div><div class="doctor-opg"><div class="doctor-opg-bar"><div><b>تصویر پانورامیک (OPG)</b><small>تصویر شماتیک آزمایشی، فاقد ارزش تشخیصی</small></div><div class="doctor-opg-controls">${btn('−','zoom-out')}${btn('۱۰۰٪','zoom-reset')}${btn('+','zoom-in')}</div></div>${fs.length?`<div class="doctor-opg-view"><img id="doctor-opg-image" src="/forms/demo-opg.svg" alt="تصویر شماتیک آزمایشی دندان‌ها" width="1000" height="420" style="width:${state.opgZoom*100}%"></div>`:empty('تصویر نمونه برای این پرونده ثبت نشده است.')}</div><form id="exam-form" data-patient="${esc(p.id)}" class="doctor-exam-form"><div class="doctor-form-heading"><h3>${old?'ویرایش معاینه':'ثبت معاینه جدید'}</h3>${old?btn('انصراف','exam-cancel'):''}</div><div class="doctor-exam-grid"><label class="field">فک<select name="jaw" id="exam-jaw" required><option value="upper" ${draft.jaw==='upper'?'selected':''}>فک بالا</option><option value="lower" ${draft.jaw==='lower'?'selected':''}>فک پایین</option></select></label><label class="field">شماره دندان (FDI)<select id="exam-tooth" name="tooth" required>${toothOptions(draft.jaw,draft.tooth)}</select></label><label class="field full">یافته / نظر پزشکی<select name="finding" required>${catalogOptions('finding',draft.finding)}</select></label><label class="field full">درمان پیشنهادی / ثبت‌شده<select name="treatment">${catalogOptions('treatment',draft.treatment,true)}</select></label><label class="field">وضعیت<select name="status">${Object.entries(treatmentStatuses).map(([k,v])=>`<option value="${k}" ${draft.status===k?'selected':''}>${v}</option>`).join('')}</select></label><label class="field">اولویت<select name="priority">${Object.entries(priorities).map(([k,v])=>`<option value="${k}" ${draft.priority===k?'selected':''}>${v}</option>`).join('')}</select></label></div><div class="doctor-form-bottom">${btn('مدیریت فهرست گزینه‌ها','open-catalog','secondary')}<button class="btn primary" type="submit">${old?'ذخیره تغییرات':'ثبت معاینه'} ✓</button></div><p class="form-error" id="exam-error" role="alert"></p></form><div class="doctor-module"><div class="doctor-module-head"><h3>سوابق معاینه و درمان</h3></div>${records.length?records.map(t=>`<article class="doctor-treatment-row"><span class="doctor-tooth-number">${fa(t.tooth)}<small>${jawNames[t.jaw]}</small></span><div><b>${esc(t.finding)}</b><small>${esc(t.treatment||'درمان تعیین نشده')} · ${esc(fmt(t.updated))}</small></div><span class="pill ${esc(t.status)}">${treatmentStatuses[t.status]}</span><span class="doctor-priority ${esc(t.priority)}">${priorities[t.priority]}</span><div class="actions">${btn('ویرایش','exam-edit','secondary',t.id)}${btn('حذف','exam-remove','danger',t.id)}</div></article>`).join(''):empty('هنوز معاینه‌ای برای این پرونده ثبت نشده است.')}</div></section>`;
}
function catalogPanel(){
  const entries=(state.dashboard.catalog||[]).filter(x=>x.kind===state.catalogKind);
  return `<div class="doctor-section-heading"><div><h2>مدیریت فهرست معاینه</h2><p>گزینه‌های کمبوباکس را متناسب با گردش کار کلینیک تغییر دهید.</p></div>${state.catalogReturn?` ${btn('بازگشت به پرونده','catalog-back','primary')}`:''}</div><div class="doctor-catalog-tabs">${btn('یافته‌های پزشکی','catalog-kind',state.catalogKind==='finding'?'primary':'secondary','finding')}${btn('درمان‌ها','catalog-kind',state.catalogKind==='treatment'?'primary':'secondary','treatment')}</div><form id="catalog-form" class="doctor-catalog-form"><label class="field">افزودن اصطلاح جدید<input name="label" maxlength="65" required placeholder="فقط اصطلاح بالینی، بدون اطلاعات بیمار"></label><button class="btn primary" type="submit">افزودن +</button></form><p class="muted">غیرفعال کردن گزینه، سابقه معاینات قبلی را حذف نمی‌کند.</p><div class="doctor-catalog-list">${entries.map(x=>`<div class="doctor-catalog-item ${x.active?'':'inactive'}"><span>${esc(x.label)}</span>${btn(x.active?'غیرفعال کردن':'بازگردانی',x.active?'catalog-remove':'catalog-restore',x.active?'secondary':'primary',x.id)}</div>`).join('')||empty('گزینه‌ای موجود نیست.')}</div>`;
}
function availableSelect(d){const avail=d.slots.filter(s=>s.active&&!s.booked&&Date.parse(s.start+'+03:30')>Date.now());return `<select name="slot" required aria-label="زمان آزاد"><option value="">انتخاب زمان آزاد</option>${avail.map(s=>`<option value="${esc(s.id)}">${esc(fmt(s.start))} · ${fa(s.duration)} دقیقه</option>`).join('')}</select>`;}
function bookingForPatient(id){return `<form class="doctor-book" data-patient="${esc(id)}"><div class="row">${availableSelect(state.dashboard)}<button class="btn primary" type="submit">ثبت نوبت توسط پزشک</button></div></form>`;}
function patientDetail(p){
  const d=state.dashboard,cons=d.consultations.filter(x=>x.patient===p.id),apt=d.appointments.filter(x=>x.patient===p.id);
  return `<div class="doctor-patient-heading"><div><span class="doctor-overline">پرونده بیمار · آزمایشی</span><h2>${esc(p.given+' '+p.family)}</h2><small>شماره پرونده: ${esc(p.id.slice(0,8))}</small></div>${btn('بازگشت به پرونده‌ها','patients-back')}</div><div class="doctor-patient-information"><div><span>تاریخ تولد</span><b>${esc(birthday(p.birth))}</b></div><div><span>موبایل نمونه</span><b dir="ltr">${esc(p.mobile)}</b></div><div><span>مشاوره‌ها</span><b>${fa(cons.length)}</b></div><div><span>نوبت‌ها</span><b>${fa(apt.length)}</b></div></div>${examinationPanel(p)}<div class="doctor-overview-grid"><article class="doctor-module"><h3>سوابق مشاوره</h3>${cons.length?cons.map(c=>`<div class="record"><div class="row">${pill(c.status)}<small>${esc(fmt(c.created))}</small></div><small>${esc(c.note||'در انتظار بررسی')}</small></div>`).join(''):empty('مشاوره‌ای ثبت نشده است.')}</article><article class="doctor-module"><h3>نوبت‌ها و ثبت نوبت جدید</h3>${apt.length?apt.map(a=>`<div class="record row"><b>${esc(fmt(a.start))}</b>${pill(a.status)}</div>`).join(''):empty('نوبتی ثبت نشده است.')}${bookingForPatient(p.id)}</article></div>`;
}
function renderPanel(){const panel=document.getElementById('panel');if(!panel)return;const d=state.dashboard;if(state.tab==='overview'){panel.innerHTML=overview(d);}
else if(state.tab==='catalog'){panel.innerHTML=catalogPanel();}
else if(state.tab==='consultations'){panel.innerHTML=`<h2>درخواست‌های مشاوره</h2><p class="muted">مشاهده پرونده، بررسی، و تعیین نیاز به ویزیت.</p>${d.consultations.length?d.consultations.map(c=>`<article class="record"><div class="row"><h3>${esc(c.given+' '+c.family)}</h3>${pill(c.status)}</div><small>${esc(fmt(c.created))} · ${esc(c.mobile)}</small>${c.note?`<small>${esc(c.note)}</small>`:''}<div class="actions">${btn('مشاهده پرونده و OPG','patient','secondary',c.patient)}${btn('بررسی شد','review','secondary',c.id)}${btn('نیاز به نوبت','needs','primary',c.id)}${btn('بستن','close','secondary',c.id)}</div>${c.status==='needs_visit'?bookingForPatient(c.patient):''}</article>`).join(''):empty('درخواستی ثبت نشده است.')}`;}
else if(state.tab==='patients'){const p=d.patients.find(x=>x.id===state.patient);panel.innerHTML=p?patientDetail(p):`<h2>پرونده بیماران</h2><input class="search" id="search-patient" placeholder="جستجوی نام یا شماره نمونه" aria-label="جستجوی بیمار"><div id="patient-list">${d.patients.map(p=>`<article class="record patient-row" data-search="${esc(p.given+' '+p.family+' '+p.mobile)}"><div class="row"><h3>${esc(p.given+' '+p.family)}</h3>${btn('پرونده','patient','primary',p.id)}</div><small>${esc(p.mobile)} · ${esc(birthday(p.birth))}</small></article>`).join('')}</div>`;}
else if(state.tab==='appointments'){panel.innerHTML=`<h2>نوبت‌های ثبت‌شده</h2>${d.appointments.length?d.appointments.map(a=>`<article class="record"><div class="row"><h3>${esc(a.given+' '+a.family)}</h3>${pill(a.status)}</div><small>${esc(fmt(a.start))} · ${fa(a.duration)} دقیقه · ${a.source==='doctor'?'ثبت پزشک':'رزرو بیمار'}</small><div class="actions">${btn('پرونده','patient','secondary',a.patient)}${a.status==='booked'?btn('انجام شد','complete','primary',a.id)+btn('لغو نوبت','cancel','danger',a.id):''}</div></article>`).join(''):empty('هنوز نوبتی ثبت نشده است.')}`;}
else if(state.tab==='schedule'){panel.innerHTML=`<h2>تنظیم ساعت کاری و ظرفیت نوبت</h2><p class="muted">روز، شروع و پایان و مدت هر نوبت را تعیین کنید. زمان‌ها به وقت ایران هستند. تاریخ ورودی میلادی است و نوبت شمسی نمایش داده می‌شود.</p><form id="bulk-form" class="form-grid"><label class="field">روز<input name="day" type="date" required></label><label class="field">مدت هر نوبت<select name="duration"><option value="15">۱۵ دقیقه</option><option value="30" selected>۳۰ دقیقه</option><option value="45">۴۵ دقیقه</option><option value="60">۶۰ دقیقه</option></select></label><label class="field">ساعت شروع<input name="from" type="time" value="09:00" required></label><label class="field">ساعت پایان<input name="to" type="time" value="12:00" required></label><button class="btn primary field full" type="submit">ایجاد ظرفیت‌های نوبت</button></form><h3 class="subheading">ظرفیت‌های ثبت‌شده</h3>${d.slots.map(s=>`<article class="record row"><div><b>${esc(fmt(s.start))}</b><small> · ${fa(s.duration)} دقیقه</small></div><span class="pill ${s.booked?'booked':''}">${s.booked?'رزرو شده':'آزاد'}</span></article>`).join('')}`;}
else if(state.tab==='messages'){panel.innerHTML=`<h2>صف پیامک‌ها</h2><p class="muted">در این نسخه هیچ پیامکی ارسال نمی‌شود؛ رویدادها برای اتصال سرویس پیامکی آماده‌اند.</p>${d.messages.length?d.messages.map(m=>`<article class="record"><div class="row"><b>${esc(events[m.event]||m.event)}</b><span class="pill">شبیه‌سازی‌شده</span></div><small>${esc(m.given+' '+m.family)} · ${esc(fmt(m.created))}</small></article>`).join(''):empty('رویداد پیامکی ثبت نشده است.')}`;}
else{panel.innerHTML=`<h2>گزارش فعالیت آزمایشی</h2>${d.audit.length?d.audit.map(a=>`<article class="record row"><b dir="ltr">${esc(a.event)}</b><small>${esc(fmt(a.created))}</small></article>`).join(''):empty('فعالیتی ثبت نشده است.')}`;}}
async function loadDashboard(){state.dashboard=await api('/api/doctor/dashboard');state.lastSync=new Date();state.connection='live';dashboardShell();}
async function refreshQuiet(){
  if(state.refreshing||state.busy||!state.session?.doctor||page!=='doctor'||document.hidden)return;
  state.refreshing=true;
  try{
    const next=await api('/api/doctor/dashboard'),changed=JSON.stringify(next)!==JSON.stringify(state.dashboard);
    state.lastSync=new Date();state.dashboard=next;
    if(changed){
      const editing=app.contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName);
      if(editing||state.examDraft)updateDashboardSummary();else dashboardShell();
    }else connectionStatus('live');
  }catch(e){if(e.status===401){state.session=null;state.dashboard=null;clearExam();state.patient=null;state.tab='overview';state.connection='offline';login();const box=document.getElementById('doctor-login-error');if(box)box.textContent='نشست قبلی منقضی شده است. برای ایجاد نشست آزمایشی جدید، دوباره وارد شوید.';}else connectionStatus('offline','ارتباط موقتاً قطع شد · تلاش مجدد');}finally{state.refreshing=false;}
}
function captureExam(){const f=document.getElementById('exam-form');if(!f)return;const d=new FormData(f);state.examDraft=Object.fromEntries(d.entries());}
function clearExam(){state.examEdit=null;state.examDraft=null;state.opgZoom=1;}
function normalDigits(x){return x.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));}
app.addEventListener('change',async e=>{
if(e.target.id==='exam-jaw'){document.getElementById('exam-tooth').innerHTML=toothOptions(e.target.value,'');captureExam();}
else if(e.target.closest('#exam-form'))captureExam();
if(e.target.name==='slot'&&e.target.type==='radio')state.slot=e.target.value;if(e.target.id==='variant'){state.variant=e.target.value;state.verified=false;state.sample=false;state.step=1;state.slot='';await patientForm(state.view);}});
app.addEventListener('input',e=>{if(e.target.id==='search-patient'){const q=e.target.value.trim();for(const row of document.querySelectorAll('.patient-row'))row.hidden=!row.dataset.search.includes(q);}});
app.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id;el.disabled=true;state.busy++;try{
if(a==='verify'){await api('/api/patient/verify',{variant:state.variant,code:normalDigits(document.getElementById('otp').value.trim())});state.verified=true;await patientForm(state.view);toast('شماره نمونه تأیید شد.');}
else if(a==='sample'||a==='remove-sample'){state.sample=a==='sample';await patientForm(state.view);}
else if(a==='wizard-back'){state.step=Math.max(1,state.step-1);await patientForm(state.view);}
else if(a==='login'){
  const original=el.textContent;el.textContent='در حال اتصال و ورود…';connectionStatus('connecting');
  try{try{await api('/api/doctor/login',{});}catch(err){if(err.status!==401)throw err;state.session=null;await ensureSession();await api('/api/doctor/login',{});}state.session.doctor=true;await loadDashboard();}
  catch(err){connectionStatus('offline');const box=document.getElementById('doctor-login-error');if(box)box.textContent=err.message;throw err;}
  finally{el.textContent=original;}
}
else if(a==='logout'){await api('/api/doctor/logout',{});state.session.doctor=false;login();}
else if(a==='refresh'){try{await loadDashboard();toast('اطلاعات به‌روز شد.');}catch(e){if(e.status===401){state.session=null;state.dashboard=null;login();throw Error('نشست منقضی شده؛ ورود مجدد را انجام دهید.');}throw e;}}
else if(a==='tab'){clearExam();state.catalogReturn=null;state.tab=id;state.patient=null;dashboardShell();}
else if(a==='patient'){clearExam();state.tab='patients';state.patient=id;dashboardShell();}
else if(a==='patients-back'){clearExam();state.patient=null;dashboardShell();}
else if(a==='open-catalog'){captureExam();state.catalogReturn=state.patient;state.tab='catalog';dashboardShell();}
else if(a==='catalog-back'){state.patient=state.catalogReturn;state.catalogReturn=null;state.tab='patients';dashboardShell();}
else if(a==='catalog-kind'){state.catalogKind=id;renderPanel();}
else if(a==='catalog-remove'||a==='catalog-restore'){await api('/api/doctor/catalog',{kind:state.catalogKind,action:a==='catalog-remove'?'remove':'restore',id});await loadDashboard();toast('فهرست گزینه‌ها به‌روز شد.');}
else if(a==='exam-edit'){state.examEdit=id;state.examDraft=null;renderPanel();document.getElementById('exam-form')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
else if(a==='exam-cancel'){state.examEdit=null;state.examDraft=null;renderPanel();}
else if(a==='exam-remove'){if(!window.confirm('این معاینه آزمایشی از فهرست فعال حذف شود؟'))return;await api('/api/doctor/treatment',{action:'remove',patient:state.patient,id});clearExam();await loadDashboard();toast('معاینه حذف شد.');}
else if(['zoom-in','zoom-out','zoom-reset'].includes(a)){state.opgZoom=a==='zoom-reset'?1:Math.max(1,Math.min(3,state.opgZoom+(a==='zoom-in'?.5:-.5)));const img=document.getElementById('doctor-opg-image');if(img)img.style.width=(state.opgZoom*100)+'%';}
else if(['review','needs','close'].includes(a)){await api('/api/doctor/consultation',{id,status:{review:'reviewed',needs:'needs_visit',close:'closed'}[a]});await loadDashboard();toast('وضعیت ذخیره شد.');}
else if(['complete','cancel'].includes(a)){await api('/api/doctor/appointment',{id,status:a==='complete'?'completed':'cancelled'});await loadDashboard();toast('وضعیت نوبت ذخیره شد.');}
}catch(err){toast(err.message,true);}finally{el.disabled=false;state.busy=Math.max(0,state.busy-1);}});
app.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,data=new FormData(f);const submit=f.querySelector('button[type=submit]'),stepBefore=state.step,previousButton=submit?.textContent;state.busy++;if(submit){submit.disabled=true;submit.textContent='لطفاً صبر کنید…';}try{
if(f.id==='patient-form'){
  if(state.step===1){if(!state.verified){await api('/api/patient/verify',{variant:state.variant,code:normalDigits(document.getElementById('otp').value.trim())});state.verified=true;}state.step=2;await patientForm(state.view);}
  else if(state.step===2){if(!state.sample)throw Error('لطفاً تصویر نمونه را اضافه کنید.');state.step=3;await patientForm(state.view);}
  else {if(!state.verified||!state.sample)throw Error('ابتدا مراحل قبلی را تکمیل کنید.');const r=await api('/api/request',{kind:state.view,variant:state.variant,sample:true,consent:data.get('consent')==='on',...(state.view==='booking'?{slot:data.get('slot')}:{})});success(r);}
}
else if(f.id==='exam-form'){
  captureExam();
  await api('/api/doctor/treatment',{action:'save',...(state.examEdit?{id:state.examEdit}:{}),patient:f.dataset.patient,jaw:data.get('jaw'),tooth:Number(data.get('tooth')),finding:data.get('finding'),treatment:data.get('treatment')||null,status:data.get('status'),priority:data.get('priority')});
  state.examEdit=null;state.examDraft=null;await loadDashboard();toast('معاینه و طرح درمان ثبت شد.');
}
else if(f.id==='catalog-form'){
  await api('/api/doctor/catalog',{kind:state.catalogKind,action:'add',label:data.get('label')});await loadDashboard();toast('گزینه جدید اضافه شد.');
}
else if(f.classList.contains('doctor-book')){await api('/api/doctor/book',{patient:f.dataset.patient,slot:data.get('slot')});await loadDashboard();toast('نوبت توسط پزشک ثبت شد؛ پیامک شبیه‌سازی شد.');}
else if(f.id==='bulk-form'){const r=await api('/api/doctor/slots/bulk',{day:data.get('day'),from:data.get('from'),to:data.get('to'),duration:Number(data.get('duration'))});await loadDashboard();toast(fa(r.count)+' ظرفیت جدید ایجاد شد.');}
}catch(err){if(f.id==='patient-form')state.step=stepBefore;const box=f.querySelector('#form-error, #exam-error');if(box)box.textContent=err.message;else toast(err.message,true);}finally{state.busy=Math.max(0,state.busy-1);if(submit){submit.disabled=false;submit.textContent=previousButton;}}});
nav();
if(page==='doctor'){
  login();ensureSession().then(s=>{if(s.doctor)return loadDashboard();}).catch(e=>{connectionStatus('offline');const box=document.getElementById('doctor-login-error');if(box)box.textContent=e.message;});
}else{
  patientForm(page==='booking'?'booking':'consultation');ensureSession().catch(()=>{});
}
setInterval(refreshQuiet,3000);
window.addEventListener('focus',refreshQuiet);
