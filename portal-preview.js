/* Only the explicit preview URL activates the demonstration integration.
   The ordinary landing and all actual contact/WhatsApp actions stay intact. */
(() => {
  'use strict';
  if(new URLSearchParams(location.search).get('portal-demo')!=='1')return;
  const portal='https://nakhl-dental-portal-demo.onrender.com';
  const route=(a,path)=>{
    a.href=portal+path;
    a.removeAttribute('target');
    a.removeAttribute('rel');
    const label=a.getAttribute('aria-label');
    if(label)a.setAttribute('aria-label',label.replace(/در واتساپ/g,'آزمایشی').replace(/واتساپ/g,'آزمایشی'));
  };
  document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a=>{
    const text=a.textContent.trim();
    if(a.matches('.wa-fab,.f-soc,[aria-label*="واتساپ کلینیک"]'))return;
    if(/رزرو نوبت|رزرو ویزیت/.test(text)||a.matches('.nakhl-booking-primary'))route(a,'/booking');
    else if(/مشاوره/.test(text)||a.matches('.spec-item,.nakhl-deck-card,.nakhl-compare-cta,.specialty-all'))route(a,'/consultation');
  });
  const nav=document.querySelector('#landingNav');
  if(nav){
    const duplicate=[...nav.querySelectorAll('a')].find(a=>a.textContent.trim()==='درباره ما');
    const experience=[...nav.querySelectorAll('a')].find(a=>a.textContent.trim()==='فضای کلینیک');
    if(duplicate&&experience){duplicate.remove();experience.textContent='فضای کلینیک';}
    for(const [path,label] of [['/consultation','مشاوره آزمایشی'],['/booking','رزرو آزمایشی'],['/doctor','پنل پزشک']]){
      const a=document.createElement('a');a.className='nav-3d';a.href=portal+path;a.textContent=label;nav.append(a);
    }
  }
  const chip=document.createElement('a');
  chip.href=portal;chip.textContent='سامانه آزمایشی نخل';
  chip.setAttribute('aria-label','باز کردن سامانه آزمایشی نخل؛ اطلاعات واقعی وارد نکنید');
  Object.assign(chip.style,{position:'fixed',top:'max(9px, env(safe-area-inset-top))',left:'9px',zIndex:'9999',background:'#fff2d6',color:'#63451d',border:'1px solid #e6cd92',font:'700 11px Tahoma,Arial,sans-serif',padding:'8px 11px',borderRadius:'30px',boxShadow:'0 4px 12px #0001'});
  document.body.append(chip);
})();
