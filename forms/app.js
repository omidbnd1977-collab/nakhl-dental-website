'use strict';
const app=document.getElementById('app');
const state={session:null,view:'consultation',variant:'0',verified:false,sample:false,step:1,slot:'',tab:'consultations',dashboard:null,patient:null,refreshing:false};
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
function savedToken(){try{return sessionStorage.getItem(SESSION_KEY)||'';}catch{return '';}}
function keepToken(token){try{sessionStorage.setItem(SESSION_KEY,token);}catch{}}
async function request(path,data,token,csrf){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(data!==undefined){headers['Content-Type']='application/json';headers['X-CSRF-Token']=csrf;}
  const r=await fetch(API+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(45000)});
  if(!r.headers.get('Content-Type')?.includes('application/json'))throw Error('سرور در حال آماده‌سازی است؛ دوباره تلاش کنید.');
  const d=await r.json();if(!r.ok)throw Error(d.error||'عملیات انجام نشد.');return d;
}
function ensureSession(){
  if(state.session)return Promise.resolve(state.session);
  if(!sessionPromise)sessionPromise=(async()=>{
    for(let i=0;i<3;i++){try{const d=await request('/api/session',undefined,savedToken());if(!d.token||d.mode!=='demo')throw Error('نشست آزمایشی معتبر نیست.');state.session=d;keepToken(d.token);return d;}catch(e){if(i===2)throw Error('ارتباط با سامانه برقرار نشد؛ چند لحظه بعد دوباره تلاش کنید.');await new Promise(r=>setTimeout(r,1500*(i+1)));}}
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
function login(){app.innerHTML=`<div class="wrap"><div class="surface"><h1 class="page-title">ورود به پنل پزشک</h1><p class="subtitle">این محیط فقط نمایشی است؛ ورود آزمایشی به پرونده‌ها تنها برای نشست فعلی مرورگر کار می‌کند. نسخه عملیاتی به احراز هویت امن پزشک متصل خواهد شد.</p>${btn('ورود به محیط آزمایشی پزشک','login','primary full')}</div></div>`;}
const tabs=[['consultations','درخواست‌های مشاوره'],['appointments','نوبت‌ها'],['patients','پرونده بیماران'],['schedule','تقویم و زمان‌بندی'],['messages','پیامک‌ها'],['audit','گزارش فعالیت']];
function dashboardShell(){const d=state.dashboard;app.innerHTML=`<div class="toolbar"><div><h1>پنل مدیریت کلینیک نخل</h1><span class="statusline">دکتر صحرا عباسی · داده آزمایشی · تازه‌سازی دوره‌ای</span></div><div class="row">${btn('به‌روزرسانی','refresh')}${btn('خروج','logout','danger')}</div></div><div class="dashboard-kpis"><div class="kpi"><span>درخواست جدید</span><b>${fa(d.consultations.filter(x=>x.status==='new').length)}</b></div><div class="kpi"><span>نوبت فعال</span><b>${fa(d.appointments.filter(x=>x.status==='booked').length)}</b></div><div class="kpi"><span>پرونده بیمار</span><b>${fa(d.patients.length)}</b></div><div class="kpi"><span>پیامک شبیه‌سازی‌شده</span><b>${fa(d.messages.length)}</b></div></div><div class="dashboard"><nav class="sidebar" aria-label="منوی پنل">${tabs.map(([id,label])=>`<button data-action="tab" data-id="${id}" class="${state.tab===id?'active':''}">${label}</button>`).join('')}</nav><section id="panel" class="surface"></section></div>`;renderPanel();}
function availableSelect(d){const avail=d.slots.filter(s=>s.active&&!s.booked&&Date.parse(s.start+'+03:30')>Date.now());return `<select name="slot" required aria-label="زمان آزاد"><option value="">انتخاب زمان آزاد</option>${avail.map(s=>`<option value="${esc(s.id)}">${esc(fmt(s.start))} · ${fa(s.duration)} دقیقه</option>`).join('')}</select>`;}
function bookingForPatient(id){return `<form class="doctor-book" data-patient="${esc(id)}"><div class="row">${availableSelect(state.dashboard)}<button class="btn primary" type="submit">ثبت نوبت توسط پزشک</button></div></form>`;}
function patientDetail(p){const d=state.dashboard;const files=d.files.filter(x=>x.patient===p.id);const cons=d.consultations.filter(x=>x.patient===p.id);const apt=d.appointments.filter(x=>x.patient===p.id);return `<div class="row"><h2>پرونده ${esc(p.given+' '+p.family)}</h2>${btn('بازگشت','patients-back')}</div><div class="patient-data"><div><b>نام و نام خانوادگی</b><span>${esc(p.given+' '+p.family)}</span></div><div><b>تاریخ تولد</b><span>${esc(birthday(p.birth))}</span></div><div><b>شماره موبایل نمونه</b><span class="ltr">${esc(p.mobile)}</span></div><div><b>شماره پرونده</b><span dir="ltr">${esc(p.id.slice(0,8))}</span></div></div><h3 class="subheading">تصاویر پرونده (${fa(files.length)})</h3>${files.length?`<img class="opg-preview" src="/forms/demo-opg.svg" alt="نمونه شماتیک غیرپزشکی"><small class="muted">تصویر داده ساختگی، برای تشخیص نیست.</small>`:empty('تصویری ثبت نشده است.')}<h3 class="subheading">سوابق مشاوره</h3>${cons.length?cons.map(c=>`<div class="record"><div class="row">${pill(c.status)}<small>${esc(fmt(c.created))}</small></div><small>${esc(c.note||'در انتظار بررسی')}</small></div>`).join(''):empty('مشاوره‌ای ثبت نشده است.')}<h3 class="subheading">نوبت‌ها</h3>${apt.length?apt.map(a=>`<div class="record row"><b>${esc(fmt(a.start))}</b>${pill(a.status)}</div>`).join(''):empty('نوبتی ثبت نشده است.')}<h3 class="subheading">ثبت نوبت جدید</h3>${bookingForPatient(p.id)}`;}
function renderPanel(){const panel=document.getElementById('panel');if(!panel)return;const d=state.dashboard;if(state.tab==='consultations'){panel.innerHTML=`<h2>درخواست‌های مشاوره</h2><p class="muted">مشاهده پرونده، بررسی، و تعیین نیاز به ویزیت.</p>${d.consultations.length?d.consultations.map(c=>`<article class="record"><div class="row"><h3>${esc(c.given+' '+c.family)}</h3>${pill(c.status)}</div><small>${esc(fmt(c.created))} · ${esc(c.mobile)}</small>${c.note?`<small>${esc(c.note)}</small>`:''}<div class="actions">${btn('مشاهده پرونده و OPG','patient','secondary',c.patient)}${btn('بررسی شد','review','secondary',c.id)}${btn('نیاز به نوبت','needs','primary',c.id)}${btn('بستن','close','secondary',c.id)}</div>${c.status==='needs_visit'?bookingForPatient(c.patient):''}</article>`).join(''):empty('درخواستی ثبت نشده است.')}`;}
else if(state.tab==='patients'){const p=d.patients.find(x=>x.id===state.patient);panel.innerHTML=p?patientDetail(p):`<h2>پرونده بیماران</h2><input class="search" id="search-patient" placeholder="جستجوی نام یا شماره نمونه" aria-label="جستجوی بیمار"><div id="patient-list">${d.patients.map(p=>`<article class="record patient-row" data-search="${esc(p.given+' '+p.family+' '+p.mobile)}"><div class="row"><h3>${esc(p.given+' '+p.family)}</h3>${btn('پرونده','patient','primary',p.id)}</div><small>${esc(p.mobile)} · ${esc(birthday(p.birth))}</small></article>`).join('')}</div>`;}
else if(state.tab==='appointments'){panel.innerHTML=`<h2>نوبت‌های ثبت‌شده</h2>${d.appointments.length?d.appointments.map(a=>`<article class="record"><div class="row"><h3>${esc(a.given+' '+a.family)}</h3>${pill(a.status)}</div><small>${esc(fmt(a.start))} · ${fa(a.duration)} دقیقه · ${a.source==='doctor'?'ثبت پزشک':'رزرو بیمار'}</small><div class="actions">${btn('پرونده','patient','secondary',a.patient)}${a.status==='booked'?btn('انجام شد','complete','primary',a.id)+btn('لغو نوبت','cancel','danger',a.id):''}</div></article>`).join(''):empty('هنوز نوبتی ثبت نشده است.')}`;}
else if(state.tab==='schedule'){panel.innerHTML=`<h2>تنظیم ساعت کاری و ظرفیت نوبت</h2><p class="muted">روز، شروع و پایان و مدت هر نوبت را تعیین کنید. زمان‌ها به وقت ایران هستند. تاریخ ورودی میلادی است و نوبت شمسی نمایش داده می‌شود.</p><form id="bulk-form" class="form-grid"><label class="field">روز<input name="day" type="date" required></label><label class="field">مدت هر نوبت<select name="duration"><option value="15">۱۵ دقیقه</option><option value="30" selected>۳۰ دقیقه</option><option value="45">۴۵ دقیقه</option><option value="60">۶۰ دقیقه</option></select></label><label class="field">ساعت شروع<input name="from" type="time" value="09:00" required></label><label class="field">ساعت پایان<input name="to" type="time" value="12:00" required></label><button class="btn primary field full" type="submit">ایجاد ظرفیت‌های نوبت</button></form><h3 class="subheading">ظرفیت‌های ثبت‌شده</h3>${d.slots.map(s=>`<article class="record row"><div><b>${esc(fmt(s.start))}</b><small> · ${fa(s.duration)} دقیقه</small></div><span class="pill ${s.booked?'booked':''}">${s.booked?'رزرو شده':'آزاد'}</span></article>`).join('')}`;}
else if(state.tab==='messages'){panel.innerHTML=`<h2>صف پیامک‌ها</h2><p class="muted">در این نسخه هیچ پیامکی ارسال نمی‌شود؛ رویدادها برای اتصال سرویس پیامکی آماده‌اند.</p>${d.messages.length?d.messages.map(m=>`<article class="record"><div class="row"><b>${esc(events[m.event]||m.event)}</b><span class="pill">شبیه‌سازی‌شده</span></div><small>${esc(m.given+' '+m.family)} · ${esc(fmt(m.created))}</small></article>`).join(''):empty('رویداد پیامکی ثبت نشده است.')}`;}
else{panel.innerHTML=`<h2>گزارش فعالیت آزمایشی</h2>${d.audit.length?d.audit.map(a=>`<article class="record row"><b dir="ltr">${esc(a.event)}</b><small>${esc(fmt(a.created))}</small></article>`).join(''):empty('فعالیتی ثبت نشده است.')}`;}}
async function loadDashboard(){state.dashboard=await api('/api/doctor/dashboard');dashboardShell();}
async function refreshQuiet(){if(state.refreshing||!state.session?.doctor||page!=='doctor'||document.hidden)return;if(app.contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;state.refreshing=true;try{const next=await api('/api/doctor/dashboard');if(JSON.stringify(next)!==JSON.stringify(state.dashboard)){state.dashboard=next;dashboardShell();}}catch{}finally{state.refreshing=false;}}
function normalDigits(x){return x.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));}
app.addEventListener('change',async e=>{if(e.target.name==='slot'&&e.target.type==='radio')state.slot=e.target.value;if(e.target.id==='variant'){state.variant=e.target.value;state.verified=false;state.sample=false;state.step=1;state.slot='';await patientForm(state.view);}});
app.addEventListener('input',e=>{if(e.target.id==='search-patient'){const q=e.target.value.trim();for(const row of document.querySelectorAll('.patient-row'))row.hidden=!row.dataset.search.includes(q);}});
app.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id;el.disabled=true;try{
if(a==='verify'){await api('/api/patient/verify',{variant:state.variant,code:normalDigits(document.getElementById('otp').value.trim())});state.verified=true;await patientForm(state.view);toast('شماره نمونه تأیید شد.');}
else if(a==='sample'||a==='remove-sample'){state.sample=a==='sample';await patientForm(state.view);}
else if(a==='wizard-back'){state.step=Math.max(1,state.step-1);await patientForm(state.view);}
else if(a==='login'){await api('/api/doctor/login',{});state.session.doctor=true;await loadDashboard();}
else if(a==='logout'){await api('/api/doctor/logout',{});state.session.doctor=false;login();}
else if(a==='refresh'){await loadDashboard();toast('اطلاعات به‌روز شد.');}
else if(a==='tab'){state.tab=id;state.patient=null;dashboardShell();}
else if(a==='patient'){state.tab='patients';state.patient=id;dashboardShell();}
else if(a==='patients-back'){state.patient=null;dashboardShell();}
else if(['review','needs','close'].includes(a)){await api('/api/doctor/consultation',{id,status:{review:'reviewed',needs:'needs_visit',close:'closed'}[a]});await loadDashboard();toast('وضعیت ذخیره شد.');}
else if(['complete','cancel'].includes(a)){await api('/api/doctor/appointment',{id,status:a==='complete'?'completed':'cancelled'});await loadDashboard();toast('وضعیت نوبت ذخیره شد.');}
}catch(err){toast(err.message,true);}finally{el.disabled=false;}});
app.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,data=new FormData(f);const submit=f.querySelector('button[type=submit]'),stepBefore=state.step,previousButton=submit?.textContent;if(submit){submit.disabled=true;submit.textContent='لطفاً صبر کنید…';}try{
if(f.id==='patient-form'){
  if(state.step===1){if(!state.verified){await api('/api/patient/verify',{variant:state.variant,code:normalDigits(document.getElementById('otp').value.trim())});state.verified=true;}state.step=2;await patientForm(state.view);}
  else if(state.step===2){if(!state.sample)throw Error('لطفاً تصویر نمونه را اضافه کنید.');state.step=3;await patientForm(state.view);}
  else {if(!state.verified||!state.sample)throw Error('ابتدا مراحل قبلی را تکمیل کنید.');const r=await api('/api/request',{kind:state.view,variant:state.variant,sample:true,consent:data.get('consent')==='on',...(state.view==='booking'?{slot:data.get('slot')}:{})});success(r);}
}
else if(f.classList.contains('doctor-book')){await api('/api/doctor/book',{patient:f.dataset.patient,slot:data.get('slot')});await loadDashboard();toast('نوبت توسط پزشک ثبت شد؛ پیامک شبیه‌سازی شد.');}
else if(f.id==='bulk-form'){const r=await api('/api/doctor/slots/bulk',{day:data.get('day'),from:data.get('from'),to:data.get('to'),duration:Number(data.get('duration'))});await loadDashboard();toast(fa(r.count)+' ظرفیت جدید ایجاد شد.');}
}catch(err){if(f.id==='patient-form')state.step=stepBefore;const box=f.querySelector('#form-error');if(box)box.textContent=err.message;else toast(err.message,true);}finally{if(submit){submit.disabled=false;submit.textContent=previousButton;}}});
nav();
if(page==='doctor'){
  login();ensureSession().then(s=>{if(s.doctor)return loadDashboard();}).catch(e=>toast(e.message,true));
}else{
  patientForm(page==='booking'?'booking':'consultation');ensureSession().catch(()=>{});
}
setInterval(refreshQuiet,8000);
