(() => {
'use strict'
const items=JSON.parse(document.querySelector('#spot-data').textContent)
const lang=document.documentElement.lang
const ru=lang==='ru', t=(a,b)=>ru?a:b
const h=x=>String(x??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]))
const ext=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+h(url)+'">'+h(title)+' ↗</a>'
const dateLabel=s=>new Date(s+'T12:00Z').toLocaleDateString(ru?'ru-RU':'en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const money=(value,unit)=>Number(value).toLocaleString(ru?'ru':'en')+' '+(unit==='EUR'?'€':unit)
const time=(r,options)=>new Intl.DateTimeFormat(options.year?'sv-SE':'en-GB',{timeZone:r.time_zone,...options}).format(new Date())
const today=r=>time(r,{year:'numeric',month:'2-digit',day:'2-digit'})
const clock=r=>time(r,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const maxPeople=r=>Math.min(r.max_group_size||30,30)
const duration=r=>{
 const d=r.duration||{}, mins=d.total_minutes
 if(d.minimum_minutes)return t('от ','at least ')+d.minimum_minutes+t(' мин',' min')
 if(d.maximum_minutes)return t('до ','up to ')+d.maximum_minutes+t(' мин',' min')
 if(d.range_minutes)return d.range_minutes.join('–')+t(' мин',' min')
 if(d.beach_minutes)return d.beach_minutes+t(' мин на пляже',' min on the beach')
 if(d.min_on_water_minutes)return t('от ','at least ')+d.min_on_water_minutes+t(' мин на воде',' min on the water')
 if(d.format==='half_day')return t('Полдня','Half a day')
 if(d.sessions)return d.sessions+' × '+d.minutes_per_session+t(' мин',' min')
 if(mins)return (d.approximate?'≈ ':'')+(mins%60?mins+t(' мин',' min'):mins/60+t(' ч',' h'))
 if(d.flight_minutes)return d.flight_minutes.join(' – ')+t(' мин в воздухе',' min in the air')
 if(r.periods)return t('1 или 2 ч','1 or 2 h')
 if(d.days)return d.days+t(' дня',' days')
 if(d.format==='full_day')return t('Весь день','Full day')
 if(d.day_minutes)return t('4–5 ч','4–5 h')
 if(r.id==='tr-kas-discovery')return '09:00 – 15:30/16:00'
 if(r.finishes)return t('4 или 6 ч','4 or 6 h')
 return ''
}
function price(r){
 const p=r.price
 if(r.price_review?.status==='conflict')return t('Цена уточняется','Price under review')
 if(!p)return t('Цена по запросу','Ask for a price')
 return (p.qualifier==='from'||r.id==='cr-tamarindo-family'?t('от ','from '):'≈ ')+money(p.amount,p.currency)+(r.priceUnit?' '+r.priceUnit:'')+(p.tariff_year?' · '+p.tariff_year:'')
}
function estimate(r,n,ages,minutes){
 if(!r.price)return null
 if(r.price.age_rates){
  if(ages.some(age=>!Number.isInteger(age)||age<0)||n<ages.length)return null
  let sum=(n-ages.length)*r.price.amount
  for(const age of ages){
   const bands=r.price.age_rates.filter(b=>age>=b.min_age&&(b.max_age==null||age<=b.max_age))
   if(bands.length!==1||!Number.isFinite(bands[0].amount))return null
   sum+=bands[0].amount
  }
  return money(sum,r.price.currency)
 }
 if(r.id==='cr-samara-cr-surf')return money(n*(n===1?40000:n===2?35000:30000),'CRC')
 if(r.id==='pt-albufeira-sup')return money(n*35,'EUR')
 if(r.id==='id-gili-trawangan-dive')return money(n*1350000,'IDR')
 if(r.id==='lk-hiriketiya-surf')return money(n===1?9000:n*(n>=6?6000:7000),'LKR')
 if(r.id==='lk-kabalana-surf'&&n<=2)return money(n===1?7000:12000,'LKR')
 if(r.id==='ma-tamraght-surf'&&n>=2&&n<=5)return money(n*350,'MAD')
 if(r.id==='es-las-americas-surf'&&n>=3)return money(n*45,'EUR')
 if(r.id==='id-sanur-surf'&&n===1)return money(2100000,'IDR')+' · '+t('за три урока','for three lessons')
 if(r.prices)return r.prices[n-1]?money(r.prices[n-1],'MUR')+' · '+t('за группу','per group'):null
 if(r.id==='sc-la-passe-snorkel')return money(n*65,'EUR')+' / '+money(n*1000,'SCR')
 if(r.id==='cr-tamarindo-family')return money(n*80+ages.filter(a=>a<=12).length*25,'USD')+' '+t('без налога','before tax')
 if(r.id==='sc-eden-tina'&&n>=2)return money(630+100*(n-2),'EUR')
 if(r.id==='mu-bel-ombre-wingfoil'&&n===2)return '230 € · '+t('за двоих','for two')
 if(r.id==='mu-bel-ombre-windsurf'&&n<=2)return money((n===2?[140,240]:[100,180])[minutes===120?1:0],'EUR')+' · '+minutes+t(' мин',' min')
 return null
}
const modal=document.createElement('dialog')
modal.className='sp'
modal.setAttribute('aria-labelledby','sp-title')
document.body.append(modal)
const $=s=>modal.querySelector(s)
let restore=()=>{}, current=null, photoStep
const icon=(name)=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+({back:'M15 5l-7 7 7 7',forward:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6L6 18',pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1114 0M14 10a2 2 0 11-4 0 2 2 0 114 0',arrow:'M3 12h17M14 6l6 6-6 6'})[name]+'"/></svg>'
const local=t('Места по запросу','Check availability')
const openLabel=t('Посмотреть и выбрать дату','Explore and pick a date')
const illustration=t('Иллюстрация занятия','Activity illustration')
const areaPic=t('Фото района','Area photo')
const credits=c=>ext(c.page,c.author)+' · '+ext(c.terms,c.license)
const topLabel=r=>r.photos[0].illustration?illustration:areaPic
function renderGallery(r){
 let i=0,x=0
 const list=r.photos
 const picture=$('.sp-mainpic'),credit=$('.sp-credit')
 function update(step){
   i=(i+step+list.length)%list.length
   const c=list[i]
   picture.src=c.src
   picture.alt=c.illustration?illustration+' · '+r.t.activity_type:r.t.area+' · '+c.title
   $('.sp-count').hidden=list.length<2
   $('.sp-count').textContent=list.length>1?(i+1)+' / '+list.length:''
   $('.sp-label').textContent=c.illustration?illustration:areaPic
   credit.innerHTML=c.illustration?t('Иллюстрация Adventures Booking. Фотографии от оператора пока нет.','Adventures Booking artwork. No operator photo yet.'):credits(c)
   modal.querySelectorAll('.sp-thumb').forEach((el,j)=>el.setAttribute('aria-pressed',j===i))
 }
 photoStep=update
 if(list.length>1){
   $('.sp-prev').onclick=()=>update(-1)
   $('.sp-next').onclick=()=>update(1)
   modal.querySelectorAll('.sp-thumb').forEach((el,j)=>el.onclick=()=>update(j-i))
   picture.ontouchstart=e=>x=e.changedTouches[0].clientX
   picture.ontouchend=e=>{const d=e.changedTouches[0].clientX-x;if(Math.abs(d)>45)update(d<0?1:-1)}
 }
 update(0)
}
const block=(title,body)=>body?'<section class="sp-section"><h3>'+title+'</h3>'+body+'</section>':''
function content(r){
 const p=r.t
 const a=r.age_policy||{},cancel=r.cancellation||{}
 const factual=(title,value)=>value?'<div class="sp-fact"><dt>'+title+'</dt><dd>'+h(value)+'</dd></div>':''
 const age=r.age||(r.minAge?t('С ','From age ')+r.minAge+t(' лет',''):'')+(a.children_per_instructor_max?t('. До двух детей на инструктора','. Two children per instructor at most'):'')
 const refund=r.cancel||(cancel.notice_days_for_full_refund?t('Полный возврат при отмене минимум за 3 дня','Full refund with at least 3 days’ notice'):cancel.notice_hours_for_refund?t('Для возврата предупредите за 24 часа. При отмене оператором из-за погоды — полный возврат.','Give 24 hours’ notice for a refund. Full refund if the operator cancels due to weather.'):'')
 const langs=r.languages?.map(code=>new Intl.DisplayNames([lang],{type:'language'}).of(code)).join(', ')
 const unknown=[!r.price&&t('полную стоимость','total cost'),!duration(r)&&t('длительность','duration'),!age&&t('возрастные ограничения','age limits'),(!langs||r.language_scope!=='listed_for_tour')&&t('язык инструктажа','language of instruction'),!refund&&t('правила отмены','cancellation policy')].filter(Boolean)
 const intro=r.intro||p.description
 const bullets=[duration(r),r.max_group_size&&t('До '+r.max_group_size+' чел.','Up to '+r.max_group_size+' guests'),r.level&&(r.level==='intermediate'?t('Для продолжающих','Intermediate'):r.level==='certified'?t('С сертификатом','Certified'):r.level==='beginner_to_intermediate'?t('Начальный и средний уровни','Beginner to intermediate'):t('Для начинающих','Beginner friendly')),r.id==='sc-la-passe-snorkel'&&t('Гид в воде','In-water guide')].filter(Boolean)
 const timeline=r.itinerary?.map(([title,desc])=>'<li><b>'+h(title)+'</b><p>'+h(desc)+'</p></li>').join('')
 const route=document.getElementById(r.id).querySelector('.dir-route')?.textContent.trim()||r.route
 return '<div class="sp-stage"><img class="sp-mainpic" alt=""><span class="sp-label"></span><span class="sp-count"></span>'+
 (r.photos.length>1?'<button class="sp-prev sp-round" aria-label="'+t('Предыдущее фото','Previous image')+'">'+icon('back')+'</button><button class="sp-next sp-round" aria-label="'+t('Следующее фото','Next image')+'">'+icon('forward')+'</button>':'')+
 '</div><div class="sp-under">'+(r.photos.length>1?'<div class="sp-thumbs">'+r.photos.map((v,i)=>'<button class="sp-thumb" aria-label="'+(v.illustration?illustration:areaPic)+' '+(i+1)+'"><img src="'+v.src+'" alt=""></button>').join('')+'</div>':'')+'<div class="sp-credit" aria-live="polite"></div></div>'+
 '<div class="sp-copy"><div class="sp-badges">'+bullets.map(v=>'<span>'+h(v)+'</span>').join('')+'</div>'+
 '<p class="sp-lead">'+h(intro)+'</p>'+
 '<div class="sp-path">'+icon('pin')+h(route)+'</div>'+
 (timeline?block(r.id==='mu-le-morne-windsurf'?t('Две базы клуба','Choose your base'):r.id==='mu-le-morne-kite'?t('Этапы обучения','Learning stages'):t('Как всё пройдёт','What to expect'),'<ol class="sp-timeline">'+timeline+'</ol>'):'')+
 block(t('Перед поездкой','Plan your visit'),'<dl>'+
 factual(t('Где встречаемся','Meeting point'),r.location)+
 factual(t('Сбор и выход','Meet and depart'),r.meet&&r.starts.map(v=>r.meet[v]+' → '+v).join('  ·  '))+
 factual(t('Включено','Included'),r.includes||(r.equipment_included?t('Снаряжение','Equipment'):null))+
 factual(t('Стоимость','Pricing'),r.tariff||(r.price||r.price_review?price(r):''))+
 (r.priceSource?'<div class="sp-fact"><dt>'+t('Цена записана','Price recorded')+'</dt><dd>'+ext(r.priceSource,dateLabel(r.priceChecked))+'</dd></div>':'')+
 factual(t('Участники','Participants'),age)+
 factual(t('Обратите внимание','Good to know'),r.prep)+
 factual(t('Языки','Languages'),langs&&langs+(r.language_scope==='staff_only'?t(' (сотрудники)',' (staff)'):''))+
 factual(t('Отмена','Cancellation'),refund)+
 factual(t('Уточнить','Check with the operator'),unknown.join(', '))+'</dl><div class="sp-sea"></div>')+
 (r.review?block(t('Что отмечают гости','Guest impressions'),'<div class="sp-voice"><p>'+h(r.review)+'</p><small>'+t('По отзывам на сайте оператора. Даты не указаны. Мы не проверяли факт посещения. ','Based on undated testimonials selected by the operator. Visits have not been verified. ')+ext(r.urls[0],t('Отзывы','Read reviews'))+'</small></div>'):'')+
 (r.marine?'<div class="sp-provider">'+ext('/'+(ru?'ru/':'')+'compare/?activity='+r.category+'&month=next&country='+r.country+'&area='+r.area_id,t('Прогноз волн и ветра','Wave and wind forecast'))+'</div>':'')+
 block(t('Что стоит спросить','A question to consider'),'<p>'+h(p.ask)+'</p><div class="sp-provider"><strong>'+h(r.provider.name)+'</strong>'+ext(r.provider.contact_page,t('Сайт оператора','Operator website'))+'</div><p class="sp-note">'+t('Данные карточки на ','Card details as of ')+dateLabel(r.checked)+' · '+r.urls.map((u,i)=>ext(u,t('Источник','Source')+(r.urls.length>1?' '+(i+1):''))).join(' · ')+'</p>')+
 '</div>'
}
function show(r){
 if(!r||current===r)return
 restore()
 current=r
 const p=r.t
 const proximity=v=>2*Number(v.area_id===r.area_id)+Number(v.category===r.category)
 const next=items.filter(v=>v!==r).sort((a,b)=>proximity(b)-proximity(a)).slice(0,2)
 modal.innerHTML='<div class="sp-head"><span class="sp-country">'+icon('pin')+h(p.country)+'<span> / </span>'+h(p.area)+'</span><span class="sp-availability">'+local+'</span><button class="sp-round sp-close" aria-label="'+t('Закрыть','Close')+'">'+icon('close')+'</button></div>'+
 '<div class="sp-inner"><div class="sp-title"><div class="sp-kicker">'+h(p.activity_type)+' &nbsp;·&nbsp; '+h(r.provider.name)+'</div><h2 id="sp-title">'+h(p.name)+'</h2></div>'+
 '<div class="sp-layout"><div class="sp-body">'+content(r)+'</div><aside class="sp-side" tabindex="-1"></aside></div>'+
 '<div class="sp-more">'+(next.length?'<h3>'+t('Ещё в этой стране','More to explore')+'</h3>':'')+'<div>'+next.map(v=>'<button data-more="'+v.id+'"><img src="'+v.photos[0].src+'" alt=""><span><small>'+h(v.t.area)+'</small>'+h(v.t.name)+'</span>'+icon('arrow')+'</button>').join('')+'</div></div></div>'+
 '<div class="sp-dock"><strong>'+h(price(r))+'</strong><button class="sp-cta">'+t('Выбрать дату','Pick a date')+'</button></div>'
 const sea=document.getElementById(r.id).querySelector('[data-sea]')
 if(sea){
   const marker=document.createComment('sea')
   sea.before(marker)
   $('.sp-sea').append(sea)
   restore=()=>{marker.replaceWith(sea);restore=()=>{}}
 }
 $('.sp-close').onclick=close
 modal.querySelectorAll('[data-more]').forEach(button=>button.onclick=()=>visit(items.find(v=>v.id===button.dataset.more)))
 renderGallery(r)
 const side=$('.sp-side'),dock=$('.sp-dock')
 const jump=()=>{side.focus({preventScroll:true});side.scrollIntoView({block:'start',behavior:'instant'})}
 $('.sp-dock button').onclick=jump
 modal.onscroll=()=>{dock.hidden=side.getBoundingClientRect().top<modal.getBoundingClientRect().bottom-85}
 const fit=()=>side.classList.toggle('sp-tall',side.offsetHeight>modal.clientHeight-93)
 const resize=new ResizeObserver(fit);resize.observe(side)
 const restorePanel=restore
 restore=()=>{resize.disconnect();restorePanel();restore=()=>{}}
 initRequest(r,side,jump)
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 modal.onscroll()
}
function close(){modal.close();history.replaceState(null,'',location.pathname+location.search);reset()}
function reset(){restore();current=null;modal.innerHTML='';modal.onscroll=null}
function visit(r){history.replaceState(null,'','#'+r.id);show(r)}
function fromUrl(){
 const r=items.find(v=>'#'+v.id===location.hash)
 if(r)show(r)
 else if(modal.open){modal.close();reset()}
}
modal.oncancel=e=>{e.preventDefault();close()}
modal.onkeydown=e=>{
 if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
 if(e.key==='ArrowRight')photoStep(1)
 if(e.key==='ArrowLeft')photoStep(-1)
}
for(const r of items){
 const card=document.getElementById(r.id)
 const opener=document.createElement('button')
 opener.className='sp-cover'
 opener.innerHTML='<img loading="lazy" src="'+r.photos[0].src+'" alt="'+h(r.t.area)+'"><span>'+topLabel(r)+'</span>'
 opener.setAttribute('aria-label',r.t.name+' · '+openLabel)
 opener.onclick=()=>visit(r)
 card.prepend(opener)
 if(!r.photos[0].illustration){
   const credit=document.createElement('div')
   credit.className='sp-byline'
   credit.innerHTML=credits(r.photos[0])
   opener.after(credit)
 }
 const button=document.createElement('button')
 button.className='sp-cta'
 button.innerHTML=openLabel+icon('arrow')
 button.onclick=()=>visit(r)
 const links=card.querySelector('.oplinks')
 if(links){links.querySelector('a')?.classList.remove('btn','dark');links.prepend(button)}
 else card.append(button)
 const heading=card.querySelector('.dirhead h2')
 if(heading){heading.onclick=()=>visit(r);heading.style.cursor='pointer'}
}
window.addEventListener('hashchange',fromUrl)
window.addEventListener('load',fromUrl)
fromUrl()
/* Message preparation stays on the visitor's device. */

function initRequest(r,panel,jump){
 const max=maxPeople(r)
 const scheduled=!!r.starts.length
 const options=scheduled?r.starts.map(v=>[v,v+(r.end?' – '+r.end[v]:'')]):[['flex',t('Любое время','Flexible')],['morning',t('Утром','Morning')],['afternoon',t('После полудня','Afternoon')]]
 const opt=([id,text])=>'<option value="'+h(id)+'">'+h(text)+'</option>'
 const field=(label,control)=>'<label>'+label+control+'</label>'
 const choices=(from,to)=>Array.from({length:Math.max(0,to-from+1)},(_,i)=>opt([i+from,i+from])).join('')
 const until=new Date(Date.parse(today(r)+'T00:00Z')+365*86400000).toISOString().slice(0,10)
 const zone=r.time_zone
 const friendlyZone=()=>new Intl.DateTimeFormat(lang,{timeZone:zone,timeZoneName:'shortOffset'}).formatToParts(date.value?new Date(date.value+'T12:00Z'):new Date()).find(part=>part.type==='timeZoneName').value
 const localTime=t('Местное время','Local time')
 const fee=t('Без оплаты. Текст отправляете вы.','You send the message. No payment here.')
 panel.innerHTML='<div class="sp-box"><form class="sp-form" autocomplete="off"><div class="sp-cost">'+h(price(r))+'</div><p class="sp-note">'+t('О наличии мест спросите у ','Check availability directly with ')+h(r.provider.name)+'</p>'+
 field(t('Дата занятия','Preferred date'),'<input type="date" name="date" required min="'+today(r)+'" max="'+until+'">')+
 field(r.meetingOnly?t('Сбор','Meeting time'):scheduled?t('Начало по расписанию','Scheduled start'):t('Желаемое время','Preferred time'),'<select required name="start">'+options.map(opt).join('')+'</select>')+
 (r.periods?field(t('Длительность','Duration'),'<select name="minutes">'+r.periods.map(x=>opt([x,x+t(' мин',' min')])).join('')+'</select>'):'')+
 (r.finishes?field(t('Возвращение','Return'),'<select name="finish">'+r.finishes.map(x=>opt([x,x+(x==='15:30'?t(' · с обедом',' · with lunch'):'')])).join('')+'</select>'):'')+
 '<p class="sp-note sp-time"></p><div class="sp-pair">'+field(t('Взрослые','Adults'),'<select name="adults">'+choices(1,max)+'</select>')+
 field(t('Дети до 18','Under 18'),'<select name="kids" '+(max===1?'disabled':'')+'>'+choices(0,max-1)+'</select>')+'</div><div class="sp-ages"></div>'+
 '<p class="sp-subtotal" aria-live="polite"></p><p class="sp-problem" role="alert"></p>'+
 '<button class="sp-cta" type="submit">'+t('Подготовить запрос','Prepare a message')+icon('arrow')+'</button>'+
 '<p class="sp-note sp-centered">'+fee+'</p></form><div class="sp-step" hidden></div></div>'
 const form=panel.querySelector('form'),step=panel.querySelector('.sp-step')
 const {date,start,finish,adults,kids,minutes}=form.elements
 const problem=panel.querySelector('.sp-problem')
 const ageFields=panel.querySelector('.sp-ages')
 const ages=()=>Array.from(ageFields.querySelectorAll('select'),e=>e.value===''?null:Number(e.value))
 const count=()=>Number(adults.value)+Number(kids.value)
 function update(){
   const selected=date.value, same=selected===today(r)
   date.min=today(r)
   let warning=''
   if(selected&&r.weekdays&&!r.weekdays.includes('SU MO TU WE TH FR SA'.split(' ')[new Date(selected+'T00:00Z').getUTCDay()])){
     warning=t('Выберите понедельник, вторник, среду или пятницу.','Choose Monday, Tuesday, Wednesday or Friday.')
   }
   if(selected&&r.openMonths&&!r.openMonths.includes(Number(selected.slice(5,7)))){
     warning=t('Для базы Най-Янг выберите дату с апреля по сентябрь.','Choose a date between April and September for the Nai Yang base.')
   }
   for(const o of start.options){
     const cutoff=r.meet?.[o.value]||({morning:'12:00',afternoon:'18:00',flex:'23:59'})[o.value]||o.value
     o.disabled=same&&clock(r)>=cutoff
   }
   if(start.selectedOptions[0]?.disabled)start.value=''
   if(!start.value&&Array.from(start.options).every(o=>o.disabled)){
     warning=t('Сегодня время сбора прошло. Выберите другую дату.','Today’s meeting times have passed. Choose another date.')
   }else if(!start.value){
     const available=Array.from(start.options).find(o=>!o.disabled)
     if(available)start.value=available.value
   }
   date.setCustomValidity(warning)
   problem.textContent=warning
   const meet=r.meet?.[start.value]
   panel.querySelector('.sp-time').textContent=(meet?t('Сбор в ','Meet at ')+meet+' · ':localTime+' · ')+friendlyZone()+(scheduled?t(' · Места по запросу',' · On request'):'')
   if(r.weekdays)panel.querySelector('.sp-time').textContent+=t(' · Пн, вт, ср, пт',' · Mon, Tue, Wed, Fri')
   const allowed=max-Number(adults.value)
   for(const o of kids.options)o.disabled=Number(o.value)>allowed
   if(Number(kids.value)>allowed)kids.value=String(allowed)
   while(ageFields.children.length>Number(kids.value))ageFields.lastElementChild.remove()
   while(ageFields.children.length<Number(kids.value)){
     const i=ageFields.children.length+1
     ageFields.insertAdjacentHTML('beforeend',field(t('Возраст ребёнка ','Child age · ')+i,'<select required><option value="">—</option>'+choices(r.minAge||0,17)+'</select>'))
   }
   const sum=ages().includes(null)?null:estimate(r,count(),ages(),Number(minutes?.value||0))
   panel.querySelector('.sp-subtotal').textContent=sum?t('Ориентир','Estimate')+' · '+sum:
     Number(kids.value)&&ages().includes(null)?t('Укажите возраст на день занятия.','Enter ages on the activity date.'):t('Итоговую стоимость уточните у оператора.','Ask the operator for the full price.')
   const day=$('.sp-sea input[type="date"]')
   if(day&&selected&&day.value!==selected){day.value=selected;day.dispatchEvent(new Event('input'))}
 }
 form.onchange=update
 update()
 const back=()=>{
   step.hidden=true
   step.innerHTML=''
   form.hidden=false
   jump()
 }
 form.onsubmit=event=>{
   event.preventDefault()
   const requested=start.value
   update()
   if(!form.reportValidity())return
   if(start.value!==requested){
      problem.textContent=t('Время уже прошло. Проверьте другой вариант.','That time has passed. Check the new time first.')
      return
   }
   const childAges=ages(),adultCount=Number(adults.value)
   const sum=estimate(r,count(),childAges,Number(minutes?.value||0))
   const when=dateLabel(date.value)+' · '+start.selectedOptions[0].textContent+(finish?' – '+finish.value:'')+(minutes?' · '+minutes.value+t(' мин',' min'):'')
   const timeLabel={flex:'flexible',morning:'morning',afternoon:'afternoon'}[start.value]||start.value
   const meet=r.meet?.[start.value],end=finish?.value||r.end?.[start.value]
   form.hidden=true
   step.hidden=false
   step.innerHTML='<button class="sp-link sp-back">'+icon('back')+t('Изменить','Edit details')+'</button><h3>'+t('Запрос для оператора','Message to the operator')+'</h3>'+
     '<p><b>'+h(r.provider.name)+'</b><br>'+h(when)+' · '+h(friendlyZone())+'</p>'+
     (sum?'<p>'+t('Ориентир','Estimate')+' · '+h(sum)+'</p>':'')+
     '<p class="sp-note">'+t('Скопируйте текст на английском и отправьте его через сайт оператора. Места пока не подтверждены.','Copy the message and send it via the operator’s website. Places have not been confirmed.')+'</p>'+
     (childAges.length?'<label class="sp-check"><input type="checkbox" name="ages"><span>'+t('Добавить возраст детей','Include children’s ages')+'</span></label>':'')+
     '<label class="sp-check"><input type="checkbox" name="question"><span>'+h(r.t.ask)+'</span></label>'+
     '<textarea class="sp-letter" readonly lang="en" aria-label="'+t('Текст запроса','Your message')+'"></textarea>'+
     '<button type="button" class="sp-cta sp-copy-msg">'+t('Скопировать запрос','Copy message')+'</button>'+
     '<p class="sp-note" role="status"></p><a class="sp-contact" rel="noopener noreferrer" target="_blank" href="'+h(r.provider.contact_page)+'">'+t('Открыть сайт оператора','Open operator website')+' ↗</a>'
   const message=step.querySelector('.sp-letter')
   const status=step.querySelector('[role=status]')
   step.querySelector('.sp-back').onclick=back
   function compose(){
     status.textContent=''
     const shareAges=step.querySelector('[name=ages]')?.checked
     const optional=step.querySelector('[name=question]').checked
     message.value=[
       'Hello '+r.provider.name+',',
        'I’d like to ask about “'+r.enName+'” ('+r.enArea+'). Do you have space for our group?',
       'Date: '+date.value+'. Local time: '+timeLabel+(end?' to '+end:'')+' ('+r.time_zone+').',
       meet?'Meeting time: '+meet+'.':'',
       minutes?'Duration: '+minutes.value+' minutes.':'',
       'Adults: '+adultCount+'. Children: '+childAges.length+(shareAges?' (ages '+childAges.join(', ')+')':'')+'.',
       optional?r.enAsk:'',
       'Please confirm the total price, meeting point and cancellation terms. If this time is unavailable, could you suggest another?',
       'Thank you!'
     ].filter(Boolean).join('\n')
   }
   step.querySelectorAll('input').forEach(el=>el.onchange=compose)
   compose()
   step.querySelector('.sp-copy-msg').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(message.value)
        status.textContent=t('Скопировано. Теперь отправьте запрос оператору.','Copied. Now send it to the operator.')
      }catch{
        message.focus()
        message.select()
        status.textContent=t('Текст выделен. Выберите «Скопировать».','Text selected. Choose Copy.')
      }
   }
   jump()
 }
}
})()
