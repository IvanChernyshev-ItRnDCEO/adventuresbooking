'use strict'
;(()=>{const evaluateSport=function evaluateSport(activity,level,v,profile,month,live){
 const reasons=[],checks=[],limits={}
 const finite=Number.isFinite, angle=(a,b)=>Math.abs((a-b+540)%360-180)
 const peak=profile.peak?.includes(month)??null
 let grade='good',score=100
 const finish=()=>({grade,score:Math.round(score),peak,limits,reasons,checks})
 function warn(reason,cost=12){
  if(grade==='good')grade='conditional'
  reasons.push(reason)
  score-=cost
 }
 function reject(reason){
  grade='poor'
  reasons.unshift(reason)
 }
 function missing(reason){
  grade='unknown'
  reasons.push(reason)
  return finish()
 }
 const surf=activity==='surf',windSport=['kite','windsurf','wingfoil'].includes(activity)
 const diving=activity==='dive',mask=activity==='snorkel',paddle=['kayak','canoe','sup'].includes(activity)
 if(profile.beachOnly)return missing('beachTraining')
 if(profile.river)return missing('river')
 if(profile.openMonths&&Number.isInteger(month)&&!profile.openMonths.includes(month))return missing('closedSeason')
 if(live&&profile.evening&&v)return missing('eveningTrip')
 if(!live&&!v&&peak&&profile.source){
  warn('seasonOnly',85)
  checks.push('local_conditions','forecast',...(surf?['tide','breaking_surf']:diving||mask?['visibility','currents']:['wind_direction']))
  return finish()
 }
 if(!v)return missing('missing')
 const {wave,wind,period,waveDir,windDir,water,clear,windChange,windTurn}=v
 if(!finite(wave)||windSport&&!finite(wind)||live&&!finite(wind))return missing('missing')
 // Offshore measurements alone cannot rate a vessel or a sheltered channel.
 if(activity==='boat'||profile.mangrove){
  checks.push(...(profile.mangrove?['tide','currents']:['skipper','crossing_time']))
  return missing(profile.mangrove?'channelCheck':'skipperCheck')
 }
 if(peak===false&&!live)warn('offPeak',24)
 if(peak===false&&live)reasons.push('offPeak')
 if(surf){
  if(profile.mobileBeach)warn('confirmBeach',10)
  if(profile.regionalReef)warn('regionalReef',22)
  if(profile.summerLull&&[6,7,8].includes(month)&&!live)warn('summerLull',15)
  const [min,max,target,minPeriod]=({
   any:[0.5,2.4,1.2,6],try:[0.4,1.1,0.65,5],beginner:[0.5,1.4,0.85,5],
   confident:[0.7,2.2,1.35,6],advanced:[1,3,1.8,7]
  })[level]
  Object.assign(limits,{wave:[min,max],minPeriod:live?minPeriod:null})
  checks.push('tide','breaking_surf','beach_wind')
  if(wave<min)reject('flat')
  else if(wave>max)reject('big')
  else if(wave<0.5)warn('small')
  else reasons.push('waveBand')
  score-=18*Math.abs(wave-target)
  if(!finite(wind))warn('noWind')
  else if(wind>32)reject('strong')
  else if(wind>20)warn('breeze')
  if(live){
   if(![period,waveDir,windDir].every(finite))return missing('missing')
   if(period<minPeriod)reject('short')
   else if(period<8)warn('brief')
   else score+=Math.min(12,period)-8
   if(finite(profile.waveFrom)&&finite(profile.windFrom)){
    const swell=angle(waveDir,profile.waveFrom),air=angle(windDir,profile.windFrom)
    if(swell>95)reject('angle')
    else if(swell>60)warn('angle')
    if(wind>=10&&air>115)warn('surfWind',18)
    score-=swell/12+air*Math.min(wind,20)/220
   }else warn('orientation')
  }
 }else if(windSport){
  const novice=level==='try'
  const [lo,hi,ideal]=({
   windsurf:novice?[8,24,16]:[12,42,26],
   kite:novice?[22,33,27]:[20,40,29],
   wingfoil:novice?[14,28,21]:[16,38,25]
  })[activity]
  limits.wind=[lo,hi]
  checks.push('gusts','launch_direction','local_chop','equipment')
  if(wind<lo)reject('lightAir')
  else if(wind>hi)reject('strong')
  else reasons.push('windBand')
  score-=Math.abs(wind-ideal)*1.6
  if(profile.lagoon){
   checks.push('lagoon')
   if(wave>2)warn('lagoon')
  }else if(wave>(novice?1:1.6))warn('rough')
  if(live){
   if(!finite(profile.windFrom)||!finite(windDir))warn('orientation')
   else if(angle(windDir,profile.windFrom)>75)reject('windAngle')
   if(!finite(windChange)||!finite(windTurn))warn('noTrend')
   else if(windChange>12||windTurn>65)reject('variable')
   else if(windChange>6||windTurn>35)warn('variable')
   else score-=windChange+windTurn/10
  }
 }else if(diving||mask||paddle){
  const [maxWave,maxWind]=({dive:level==='try'?[1.1,22]:[1.6,28],snorkel:[1.25,18],sup:[0.45,12],kayak:[0.75,17],canoe:[0.45,12]})[activity]
  Object.assign(limits,{maxWave,maxWind})
  checks.push('currents','local_waves',...(paddle?['return_wind','tide']:['visibility','water_temperature']))
  if(wave>maxWave)reject('rough')
  if(!finite(wind))warn('noWind')
  else if(wind>maxWind)reject('strong')
  if(wave>0.8*maxWave&&wave<=maxWave||wind>0.85*maxWind&&wind<=maxWind)warn('marginal')
  score-=wave/maxWave*20+(finite(wind)?wind/maxWind*12:0)
  if(paddle){
   if(live&&windChange>6)warn('variable')
  }else if(!live){
   if(!finite(clear))warn('noClarity')
   else if(clear<2)warn('turbid',22)
   else {reasons.push('clearCoast');score+=clear*5}
   if(!finite(water))warn('noTemp')
   else if(water<(mask?24:21))warn('cool')
   else score+=Math.min(29,water)-24
  }else warn('visibility')
  if(wave<=maxWave&&finite(wind)&&wind<=maxWind)reasons.push('seaBand')
 }else return missing('missing')
 if(peak===true)reasons.push('peak')
 if(live&&grade!=='poor')warn('localOnly',0)
 if(profile.family)reasons.push('familyOnly')
 return finish()
};(function initComparison(compare,marineView,maxForecastBytes){
 const $=s=>document.querySelector(s)
 const data=JSON.parse($('#compare-data').textContent)
 const {t,months}=data
 const url=new URL(location.href)
 const now=()=>String(new Date().getMonth()+1)
 const endpoint='https://raw.githubusercontent.com/IvanChernyshev-ItRnDCEO/adventuresbooking/marine/forecast.json'
 const cacheKey='ab.forecast.v1'
 let targetArea,model,feed,busy=false,lastCheck=0,failed=false,retryTimer
 try{feed=JSON.parse(localStorage.getItem(cacheKey))}catch{}
 function view(){
   let live
   try{live=marineView(feed,data.areas)}catch{live={status:'offline',points:{}}}
   if(live.status!=='ready'&&(!lastCheck||busy))return {status:'loading',points:{}}
   live.cached=failed||!lastCheck
   return live
 }
 function status(){
   const live=data.live
   $('#refresh').disabled=busy
   const x=model.current
   const n=v=>new Intl.NumberFormat(data.lang,{maximumFractionDigits:2}).format(v)
   const local=x&&model.ready?x.area+' · '+t.offshore+' '+n(x.v.wave)+' '+t.m+' · '+t.wperiod+' '+n(x.v.period)+' '+t.s+' · '+t.windFrom+' '+t.compass.split('/')[Math.round(x.v.windDir/45)%8]+' '+n(x.v.wind)+' '+t.kmh:t.checkSea
   $('#weather-status').textContent=busy?t.loading:model.ready?(live.cached?t.cached+' · ':'')+local:model.marine?t[live.status]:''
 }
 function paint(){
   const live=data.live
   $('#weather-bar').hidden=!model.marine
   status()
   $('#export').disabled=model.marine&&!model.ready
   $('#scope').innerHTML=model.summary
   $('#output').innerHTML=model.hero
   $('#compare').innerHTML=model.list+model.out
 }
 function repaint(){
   if(!model?.marine)return
   const live=view()
   const fresh=compare({...data,live},{...model.filters,area:targetArea})
   const changed=model.summary!==fresh.summary||model.hero!==fresh.hero||model.list!==fresh.list||model.out!==fresh.out
   data.live=live
   model=fresh
   if(changed)paint()
   else status()
 }
 // Count decoded bytes as they arrive. Content-Length may be compressed or absent.
 async function readForecast(response){
   const reader=response.body.getReader()
   const decoder=new TextDecoder('utf-8',{fatal:true})
   let total=0,text=''
   try{
     while(true){
       const {done,value}=await reader.read()
       if(done)return text+decoder.decode()
       total+=value.byteLength
       if(total>maxForecastBytes){
         await reader.cancel()
         throw Error('size')
       }
       text+=decoder.decode(value,{stream:true})
     }
   }finally{reader.releaseLock()}
 }
 async function refresh(){
   if(busy||!model?.marine)return
   busy=true
   repaint()
   const controller=new AbortController()
   const timeout=setTimeout(()=>controller.abort(),12500)
   try{
    const response=await fetch(endpoint,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
    if(!response.ok)throw Error('forecast')
    const body=await readForecast(response)
    const candidate=JSON.parse(body)
    const state=marineView(candidate,data.areas)
    if(state.status!=='ready'){
      if(view().status!=='ready'&&state.status==='expired')feed=candidate
      throw Error('unavailable')
    }
    if(view().status==='ready'&&candidate.run<feed.run)throw Error('old')
    feed=candidate
    failed=false
    try{localStorage.setItem(cacheKey,body)}catch{}
   }catch{failed=true}
   finally{
    clearTimeout(timeout)
    busy=false
    lastCheck=Date.now()
    clearTimeout(retryTimer)
    retryTimer=setTimeout(tick,(failed?3:15)*60000)
    repaint()
   }
 }
 function tick(){
   if(document.hidden||!model?.marine)return
   repaint()
   if(Date.now()-lastCheck>=(failed?3:15)*60000)refresh()
 }
 setInterval(tick,60000)
 document.addEventListener('visibilitychange',tick)
 window.addEventListener('pageshow',tick)
 window.addEventListener('online',()=>{if(model?.marine)refresh()})
 $('#refresh').onclick=refresh
 function update(params,message=''){
  data.live=view()
  targetArea=data.areas.find(a=>a.id===params.area&&a.activity===params.activity&&(!params.country||params.country==='all'||a.cc===params.country))?.id
  model=compare(data,params)
  for(const [key,options] of Object.entries(model.lists))$('#'+key).innerHTML=options
  paint()
  if(model.marine&&(!lastCheck||Date.now()-lastCheck>=15*60000))refresh()
  $('#message').textContent=message
  if(!message)$('#query').value=''
  const state=new URLSearchParams(model.filters)
  if(targetArea)state.set('area',targetArea)
  if(location.protocol!=='file:'){
   const hadFilters=['activity','month','country','level','priority','area'].some(k=>url.searchParams.has(k))
   if(hadFilters||params!==initial){
    url.search=state.toString()
    history.replaceState(null,'',url)
   }
  }
 }
 const initial={month:now(),...Object.fromEntries(url.searchParams)}
 update(initial)
 $('#filters').onchange=e=>{
  const key=e.target.id
  const p={...model.filters,[key]:e.target.value}
  if(key==='month'&&targetArea)p.area=targetArea
  if(key==='activity'){delete p.priority;delete p.level}
  if(key==='month'&&Number.isNaN(+p.month)!==Number.isNaN(+model.filters.month))delete p.priority
  update(p)
 }
 $('.picker').addEventListener('click',e=>{
  const btn=e.target.closest('button[data-key],button[data-example],button[data-area]')
  if(!btn)return
  const {key,val,example,area}=btn.dataset
  if(area){
    update({...model.filters,area})
    $('#output').focus({preventScroll:true})
    $('#output').scrollIntoView({block:'start'})
  }
  else if(example)update({diveExample:{month:'12'},surfExample:{activity:'surf',month:now(),level:'try'},windExample:{activity:'windsurf',country:'MU',month:now()},surfNow:{activity:'surf',month:'now'},next:{activity:'surf',month:'next'}}[example])
  else if(key==='season')update({...model.filters,month:now(),priority:null})
  else if(key==='month')update({...model.filters,month:val,area:targetArea})
  else update(key==='reset'?{activity:model.filters.activity,month:now()}:{...model.filters,[key]:val})
 })
 $('#search').onsubmit=e=>{
  e.preventDefault()
  const textEntered=$('#query').value
  const raw=textEntered.trim().toLowerCase().replaceAll('ё','е')
  const horizon=/завтра|tomorrow|\bmorgen\b|غد/.test(raw)?'tomorrow':/ближайшее утро|next morning|nächster morgen|أقرب صباح/.test(raw)?'next':/сегодня|сейчас|today|\bnow\b|heute|jetzt|اليوم|الآن/.test(raw)?'now':null
  const activity=/вин[гд].?фойл|wing.?foil|وينغ|الجناح/.test(raw)?'wingfoil':/кайт|kite|كايت|الطائرة الورقية/.test(raw)?'kite':/винд|wind.?surf|بالشراع|الشراعي/.test(raw)?'windsurf':/снорк|snor[kc]|schnorchel|الغطس|الغوص السطحي/.test(raw)?'snorkel':/каяк|каяч|байдар|kayak|kajak|كاياك/.test(raw)?'kayak':/каноэ|canoe|kanu|كانو/.test(raw)?'canoe':/катер|моторн.*лодк|boat trip|speedboat|bootsfahrt|bootstour|رحلة بالقارب/.test(raw)?'boat':/с[ау]п(?:[аеы]|борд|серф|\s|$)|\bsup\b|stand.?up|paddleboard|وقوف/.test(raw)?'sup':/серф|surf|wellenreit|الأمواج/.test(raw)?'surf':/дайв|ныр|погруж|diving|dive|tauch|غوص/.test(raw)?'dive':null
  if(!activity||/سفاري|рыбал|яхт/.test(raw)){
    $('#message').textContent=t.unknown
    return
  }
  const ru='январ феврал март апрел ма[йеяю] июн июл август сентябр октябр ноябр декабр'.split(' ')
  const i=months.findIndex((name,n)=>raw.includes(name.toLowerCase())||new RegExp('(^|[^а-я])'+ru[n]).test(raw))
  const searchText=raw.replace(/[-–]/g,' ')
  const targets=data.placeTerms.filter(p=>p.terms.some(term=>searchText.includes(term)))
  const target=targets.length===1?targets[0]:null
  if(target&&!target.types.includes(activity)){$('#message').textContent=t.unknown;return}
  const country=target?.country||Object.entries({IN:/индия|индии|индию|(?:^|[^а-я])гоа(?:[^а-я]|$)|\bindia\b|\bgoa\b|الهند/,TZ:/танзани|занзибар|tanzania|tansania|sansibar|zanzibar|تنزانيا|زنجبار/,IT:/итали|сицили|сардини|ital[yia]|sizili|sardini|sardegn|sicil|إيطاليا|صقلية|سردينيا/,MV:/мал[ь]?див|maldiv|malediv|مالديف/,OM:/(?:^|[^а-я])оман(?:[аеу]|ом)?(?:[^а-я]|$)|\boman\b|muscat|маскат|salalah|салал|عُ?مان|مسقط|صلالة/,CN:/кита[йеяю]|хайнан|hainan|china|الصين|هاينان/,AE:/оаэ|эмират|дуба[ийеяю]|dubai|emirates|emirate|uae|الإمارات|دبي/,GR:/грец|(?:^|[^а-я])крит(?:а|е|у|ом)?(?:[^а-я]|$)|greece|crete|kreta|griechen|اليونان|كريت/,LK:/шри.?ланк|sri.?lanka|weligama|велигам|мирисс|mirissa|хирикет|hiriket|кабалан|kabalana|سريلانكا/,PT:/португал|portugal|каркавел|carcavel|البرتغال/,MA:/марокк|морокк|m[ao]ro[ck]|тамраг|tamrag|сувейр|essaouira|المغرب/,ES:/майорк|мальорк|mallorca|majorca|испани|канар|тенериф|фуэртевентур|эль.?котильо|spain|spanien|españa|canar|kanar|tenerif|fuerteventura|el.?cotillo|إسبانيا/,ID:/индонези|бали|санур|indones|\bbali\b|sanur|إندونيسيا|بالي/,SC:/сейшел|seychell|beau.?vallon|бо.?валлон|سيشل/,EG:/егип|egypt|ägypt|хургад|hurghada|рас.?судр|ras.?sudr|el.?quseir|лахами|lahami|эль.?кун?сейр|эль.?гуна|el.?gouna|дахаб|dahab|مصر/,TH:/таиланд|тайланд|пхукет|phuket|nai.?yang|най.?янг|bang.?tao|банг.?тао|ko.?jum|ко.?джум|thailand|تايلاند/,TR:/турци|turkey|türkei|антал|antalya|تركيا/,MU:/маврик|mauritius|le.?morne|ле.?морн|موريشيوس/,CR:/коста.рик|costa.rica|санта.?терес|santa.?teresa|tamarindo|тамариндо|كوستاريكا/,VN:/вьетнам|vietnam|дананг|da.?nang|my.?hoa|mỹ.?hòa|ми.?хоа|phan.?rang|фанранг|فيتنام/}).find(([,re])=>re.test(raw))?.[0]
  const level=/продвинут|эксперт|опытн|advanced|expert|fortgeschritten|متقدم/.test(raw)?'advanced':/уверенн|confident|intermediate|geübt|متوسط/.test(raw)?'confident':/перв|учить|учиться|first|erste|أول/.test(raw)?'try':/нович|начина|beginner|anfänger|مبتد/.test(raw)?activity==='surf'?'beginner':'try':/курс|course|kurs|دورة/.test(raw)?'course':/с сертификат|certified|brevet|شهادة/.test(raw)?'cert':'any'
  const priority=/тепл|warm|داف|أدفأ/.test(raw)?'warm':/прозрач|видим|clear|klar|صفاء/.test(raw)?'clear':/небольш|спокойн|calm|klein|هادئ/.test(raw)?'low':null
  update({activity,month:horizon||(i<0?now():String(i+1)),level,priority,country,area:target?.id},horizon&&!/\d/.test(raw)?'':t.note)
  if(horizon)$('#query').value=textEntered
 }
 $('#export').onclick=()=>{
  repaint()
  if(model.marine&&!model.ready)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(model.report(),null,2)],{type:'application/json'}))
  a.download='adventuresbooking-comparison.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
})(function compare(data,params){
 const {areas,t,months,lang,root}=data
 const allowed=(key,values)=>values.includes(params[key])?params[key]:values[0]
 const activity=allowed('activity',Object.keys(data.photos))
 const month=allowed('month',['12','now','next','tomorrow',...months.map((_,i)=>String(i+1))])
 const country=allowed('country',['all',...Object.keys(data.countries)])
 const marine=['now','next','tomorrow'].includes(month)
 const live=data.live||{status:'loading',points:{}}
 const ready=marine&&live.status==='ready'
 const label=ts=>new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ts.length===16?ts+':00Z':ts))
 const dive=activity==='dive',surf=activity==='surf',windSport=['kite','windsurf','wingfoil'].includes(activity)
 const levels=dive?['any','try','course','cert']:surf?['any','try','beginner','confident','advanced']:windSport?['any','try']:['any']
 const priorities=['fit',...(!marine&&['dive','snorkel'].includes(activity)?['clear']:[]),...(!marine?['warm']:[]),'low','light',...(windSport?['windy']:[]),...(surf?['high',...(marine?['period']:[])]:[])]
 const level=allowed('level',levels),priority=allowed('priority',priorities)
 const keys=['grade',...priority==='fit'?[]:[priority],'fit']
 const placings=[],excluded=[]
 const score=(r,k)=>{
  const v=r.v
  const n=({grade:r.grade==='good'?1:0,fit:r.score,clear:v.clear,warm:v.water,light:v.wind,windy:v.wind,low:v.wave,high:v.wave,period:v.period})[k]
  return Number.isFinite(n)?(['low','light'].includes(k)?-n:n):null
 }
 for(const a of areas){
  if(a.activity!==activity||country!=='all'&&country!==a.cc)continue
  const skilled=surf&&['confident','advanced'].includes(level)
  const unverified=skilled&&!a.programs.some(p=>level===p.kind)
  const programs=a.programs.filter(p=>level==='any'||level===p.kind||level==='beginner'&&p.kind==='try'||unverified&&p.kind!=='try'&&!a.profile.family)
  const slot=ready?live.points[a.id]:null
  const forecast=slot?.[month]
  const number=marine?Number(forecast?.valid.slice(5,7)):Number(month)
  const seasonal=a.history?.months[number-1]
  const v=marine?forecast:seasonal&&{water:seasonal.water_c,wind:seasonal.day_wind_kmh,wave:seasonal.mean_daily_max_wave_m,clear:seasonal.clarity_grade??null}
  const profile=a.profile||{}
  // A general search must still respect the ability required by the actual lesson.
  const onlyBeginners=programs.length>0&&programs.every(p=>p.level==='beginner')
  const onlyIntermediate=programs.length>0&&programs.every(p=>p.level==='intermediate')
  const onlyAdvanced=surf&&programs.length>0&&programs.every(p=>p.kind==='advanced')
  const appliedLevel=level!=='any'?level:onlyBeginners&&windSport?'try':onlyBeginners&&surf?'beginner':onlyIntermediate&&surf?'confident':onlyAdvanced?'advanced':level
  const assessment=evaluateSport(activity,appliedLevel,v,profile,number,marine)
  assessment.appliedLevel=appliedLevel
  if(appliedLevel!==level)assessment.reasons.push(onlyAdvanced?'lessonAdvanced':onlyIntermediate?'lessonIntermediate':'lessonBeginner')
  const reason=!programs.length?'format':month==='now'&&slot&&!slot.daytime?'night':null
  if(reason||['unknown','poor'].includes(assessment.grade)){
   excluded.push({id:a.id,area:a.area,url:a.programs[0].url,profile,source:marine?v?.source:a.climate,conditions:profile.river?null:v||null,
    ...assessment,...reason?reason==='format'&&assessment.grade==='poor'?{reasons:[reason,...assessment.reasons]}:{grade:'unknown',reasons:[reason]}:{},reason:reason||assessment.reasons[0]})
   continue
  }
  placings.push({...a,...assessment,programs,unverified,v:v||{},seasonal,localTime:slot?.clock})
 }
 placings.sort((a,b)=>{
  for(const k of keys){
   const x=score(a,k),y=score(b,k)
   if(x!==y)return x==null?1:y==null?-1:y-x
  }
  return a.id.localeCompare(b.id,'en')
 })
 const requested=excluded.find(x=>x.id===params.area)
 const current=requested?null:placings.find(x=>x.id===params.area)||placings[0]
 const filters={activity,month,country,level,priority}
 const stamp=marine?t[month]:months[Number(month)-1]
 const fmt=n=>new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(n)
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const grades=t.grades.split('/')
 const compass=d=>t.compass.split('/')[Math.round(d/45)%8]
 const unit=(n,u)=>fmt(n)+' '+u
 const facts=x=>{
   const {v}=x
   return marine?[[t.offshore,unit(v.wave,t.m)],[t.wperiod,unit(v.period,t.s)],[t.from,compass(v.waveDir)+' '+fmt(v.waveDir)+'°'],[t.windFrom+' '+compass(v.windDir),unit(v.wind,t.kmh)]]:
   [[t.water,v.water!=null?unit(v.water,'°C'):null],[t.waves,v.wave!=null?unit(v.wave,t.m):null],[t.wind,v.wind!=null?unit(v.wind,t.kmh):null],[t.clarity,dive||activity==='snorkel'?grades[v.clear]:null]].filter(v=>v[1])
 }
 const explain=x=>{
   if(marine&&x.conditions&&['skipperCheck','channelCheck'].includes(x.reason)){
     return facts({v:x.conditions}).map(pair=>pair.join(' ')).join(' · ')+'. '+t[x.reason]
   }
   const range=(values,u)=>values.map(fmt).join('–')+' '+u
   const {wave,wind,maxWave,maxWind,minPeriod}=x.limits
   const band=wave?range(wave,t.m)+(minPeriod?' · '+t.wperiod+' ≥ '+unit(minPeriod,t.s):''):
    wind?range(wind,t.kmh):maxWave?'≤ '+unit(maxWave,t.m)+' · ≤ '+unit(maxWind,t.kmh):''
   const why=x.reasons.map(k=>t[k]).join(' ')
   return [why,band&&!['night','format'].includes(x.reason)?t.target+' '+band+'.':'',x.unverified?t.levelCheck:''].filter(Boolean).join(' ')
 }
 const why=x=>explain(x)+(placings.some(r=>r.id!==x.id&&(marine?r.v.point.join()===x.v.point.join():x.climate?.url&&x.climate.url===r.climate?.url))?' '+t.same:'')
 const link=(url,title,primary=false,locale='')=>'<a '+(locale?'hreflang="'+esc(locale)+'" ':'')+'class="'+(primary?'go':'sub-link')+'" href="'+esc(url)+'"'+(primary?'':' target="_blank" rel="noopener noreferrer"')+'>'+esc(title)+' ↗</a>'
 const urlFor=url=>root+new URL(url).pathname.slice(1)+new URL(url).hash
 function show(x){
   const {v}=x
   const date=marine?t.slot+' '+label(v.valid)+' · '+t.local+' · '+t.localNow+' '+label(x.localTime):stamp+' · '+(x.reasons.includes('seasonOnly')?t.seasonWindow:t.season)
   const scope=x.climate?.scope==='regional'?t.regional+' · ':''
   const trend=marine&&windSport&&Number.isFinite(v.windChange)?' · '+t.change3h+' '+unit(v.windChange,t.kmh)+' / '+fmt(v.windTurn)+'°':''
   const detail=marine?t.point+' '+unit(v.km,t.km)+trend+(x.seasonal?.water_c!=null?' · '+scope+t.season+' · '+months[x.seasonal.month-1]+' · '+t.water+' '+unit(x.seasonal.water_c,'°C'):''):
     x.reasons.includes('seasonOnly')?x.profile.peak.map(i=>months[i-1]).join(' · '):scope+t.waveNote+((dive||activity==='snorkel')&&v.clear!=null?' '+x.history.clarity_reference+' · '+t.clarityNote:'')
   const source=x.climate?link(x.climate.url,t.source+' · Tourism Climate'+(x.climate.suffix||''),false,x.climate.language):''
   const map=link(root+'?lang='+lang+'&maplang='+lang+'&country='+x.cc+'&activity='+activity+'#explore',t.map)
   const context=[x.profile.source&&link(x.profile.source,t.seasonInfo),x.profile.directionSource&&link(x.profile.directionSource,t.orientationInfo)].filter(Boolean).join('')
   const image=root+(x.photo?.src||'assets/photos/'+data.photos[activity]+'-card.webp')
   const caption=x.photo?esc(x.area):t.photo+' · '+t[activity]
   const credit=x.photo?link(x.photo.page,'© '+x.photo.author)+link(x.photo.terms,x.photo.license):''
   return '<article class="result-card" data-grade="'+x.grade+'" data-area-id="'+x.id+'"><div class="photo"><img alt="" src="'+image+'"><span>'+caption+'</span></div><div class="result"><div class="top"><span class="kicker">'+t[x.grade]+'</span><small>'+esc(x.country)+'</small></div><h2>'+esc(x.area)+'</h2><p class="meta">'+date+'</p><p class="reason">'+esc(why(x))+'</p><div class="facts">'+facts(x).map(([label,n])=>'<div class="metric"><small>'+label+'</small><b>'+n+'</b></div>').join('')+'</div><p class="note">'+esc(detail)+'</p><div class="links">'+source+context+map+credit+'</div>'+
    (x.unverified?'':x.programs.map(p=>'<div class="school"><bdi>'+esc(p.provider)+'</bdi><p>'+esc(p.name)+'</p>'+(p.description?'<p class="note">'+esc(p.description)+'</p>':'')+(p.question?'<p class="note">'+esc(p.question)+'</p>':'')+'<div class="links">'+link(urlFor(p.url),t.link+(lang===p.lang?'':' (EN)'),true)+link(p.source,t.source)+'<small>'+t.checked+' · '+p.checked+'</small></div></div>').join(''))+
    '<p class="note end">'+(marine?t.checkSea+' ':'')+(x.profile.lagoon&&!x.reasons.includes('lagoon')?t.lagoon+' ':'')+t['check'+activity]+' '+t.available+'</p></div></article>'
 }
 const toggle=(key,val,label)=>'<button type="button" data-key="'+key+'" data-val="'+val+'">'+label+'</button>'
 const options=(key,values,labels={})=>values.map(v=>'<option value="'+esc(v)+'"'+(filters[key]===v?' selected':'')+'>'+esc(labels[v]||t[v])+'</option>').join('')
 const lists={
  activity:options('activity',Object.keys(data.photos)),
  month:options('month',['now','next','tomorrow',...months.map((_,i)=>String(i+1))],Object.fromEntries(months.map((m,i)=>[i+1,m]))),
  country:options('country',['all',...Object.keys(data.countries)],data.countries),
  level:options('level',levels,{try:dive?t.tryDive:t.trySurf}),priority:options('priority',priorities)
 }
 const count='<bdi dir="ltr">'+fmt(placings.length)+' / '+fmt(placings.length+excluded.length)+'</bdi>'
 const shortcuts=[!marine&&toggle('month','next',t.next),dive&&level==='any'&&placings.some(x=>x.programs.some(p=>p.kind==='try'))&&toggle('level','try',t.tryDive),!marine&&dive&&priority!=='warm'&&toggle('priority','warm',t.warm),priority==='warm'&&dive&&placings.some(x=>x.v.clear!=null)&&toggle('priority','clear',t.clear),month==='now'&&toggle('month','next',t.next),marine&&month!=='now'&&toggle('month','now',t.now),marine&&toggle('season','',t.seasonLink),country!=='all'&&toggle('country','all',t.all)].filter(Boolean)
 const cycle=ready?t.model+' '+label(live.run)+' UTC':''
 const summary=(marine&&!ready?'':'<p class="scope">'+(marine?cycle:placings.length&&placings.every(x=>x.reasons.includes('seasonOnly'))?t.seasonWindow:t.season+' · '+(['dive','snorkel'].includes(activity)?'2023–2025 · '+t.clarity+' 2016–2025':'2023–2025'))+' · '+t.count+' '+count+'</p>')+'<div class="quick">'+shortcuts.join('')+'</div>'
 const morningAvailable=excluded.some(x=>x.reason==='night'&&live.points[x.id]?.next)
 const dark=excluded.some(x=>x.reason==='night')&&excluded.every(x=>['night','format'].includes(x.reason))
 const emptyMessage=dark?t.allNight:excluded.some(x=>x.grade==='poor')?t.none:t.empty
 const focus=requested?'<h2>'+esc(requested.area)+' · '+esc(t[requested.grade==='unknown'?'insufficient':requested.grade])+'</h2><p>'+esc(explain(requested))+'</p>'+link(urlFor(requested.url),t.link,true):'<h2>'+emptyMessage+'</h2>'
 const hero=marine&&!ready?'':current?show(current):'<div class="result empty">'+focus+(morningAvailable?toggle('month','next',t.next):toggle('reset','',t.reset))+'</div>'
 const list=placings.length<(requested?1:2)?'':'<section class="alternatives"><h3>'+t.more+'</h3><div class="rows">'+placings.map(x=>
  '<button class="place" type="button" data-area="'+x.id+'" aria-pressed="'+(x===current)+'"><span><b>'+esc(x.area)+'</b><small>'+esc(x.country)+' · '+t[x.grade]+'</small></span><span class="numbers">'+facts(x).map(pair=>pair.join(' ')).join(' · ')+'<small>'+(marine?label(x.v.valid)+' · ':'')+esc(x.unverified?t.levelCheck:x.programs.map(p=>p.provider).join(' / '))+'</small></span><span aria-hidden="true">↗</span></button>').join('')+'</div></section>'
 const out=excluded.length&&(!marine||ready)?'<details class="excluded"'+(!current?' open':'')+'><summary>'+t.out+' · '+fmt(excluded.length)+'</summary>'+excluded.map(x=>{
    const v=x.conditions
    const details=v&&x.reason!=='night'?facts({v}).map(([k,n])=>k+' '+n).join(' · '):''
    return '<p data-area-id="'+x.id+'"><b>'+t[x.grade==='unknown'?'insufficient':x.grade]+'</b> · '+link(urlFor(x.url),x.area)+'<br>'+esc(explain(x))+(details?'<br><small>'+esc(details)+'</small>':'')+(x.profile.source?' · '+link(x.profile.source,t.seasonInfo):'')+'</p>'
 }).join('')+'</details>':''
 const report=()=>({schema:'adventuresbooking.compare.v1',locale:lang,scope:'planning_only',filters,mode:marine?'marine_forecast':'monthly_history',forecast_run:ready?live.run:null,forecast:marine?{source:'NOAA GFS Wave 0.25',status:live.status,retrieved:live.retrieved,as_of:live.asOf,expires:live.expires,cache:!!live.cached,alerts_checked:false,beach_conditions_verified:false,daytime_filter:month==='now'?'08:00–17:00 local':null}:null,selected:current?.id||null,recommended:placings.filter(x=>x.grade==='good').map(x=>x.id),conditional:placings.filter(x=>x.grade==='conditional').map(x=>x.id),order:keys,rules_version:3,availability:'unknown',bookings:false,units:{wave:'m',wind:'km/h',windChange:'km/h over adjacent 3h steps',windTurn:'degrees over adjacent 3h steps',water:'degC',period:'s',waveDir:'degrees_from_true_north',windDir:'degrees_from_true_north',point:['latitude','longitude'],clear:grades},results:placings.map(x=>({area_id:x.id,area:x.area,country:x.country,time_zone:x.zone,conditions:x.reasons.includes('seasonOnly')?null:x.v,local_time:x.localTime,source:marine?x.v.source:x.reasons.includes('seasonOnly')?{url:x.profile.source,scope:'local_season'}:x.climate,seasonal_source:x.climate,seasonal:x.seasonal,history_checked:x.history?.checked,years:x.history?.years,clarity_reference:x.history?.clarity_reference,clarity_years:x.history?.clarity_years,grade:x.grade,appliedLevel:x.appliedLevel,reasons:x.reasons,profile:x.profile,planning_limits:x.limits,unverified:x.checks,programs:x.unverified?[]:x.programs,reason:why(x),local_check_required:true})),excluded})
 return {lists,filters,summary,hero,list,out,report,rows:placings,current,marine,ready}
},function marineView(feed,areas,now=Date.now()){
 const H=3600000
 const ms=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)?Date.parse(s):NaN
 const run=ms(feed?.run),received=ms(feed?.retrieved)
 const error=status=>({status,points:{}})
 if(feed?.schema!=='ab.gfswave.v1'||!Number.isFinite(run)||!Number.isFinite(received)||run%(6*H)||received<run||received>now+5*60000||now<run||
  feed.fields?.join?.(',')!=='wave_m,period_s,wave_from_deg,wind_kmh,wind_from_deg'||
  !Array.isArray(feed.hours)||feed.hours.length!==16||feed.hours.some((h,i)=>h!==3*(i+1)))return error('offline')
 if(now-run>=15*H)return error('expired')
 const times=feed.hours.map(h=>run+h*H)
 const points={}
 const ymd=feed.run.slice(0,10).replaceAll('-',''),cycle=feed.run.slice(11,13)
 const nextDay=date=>new Date(Date.parse(date+'T00:00:00Z')+24*H).toISOString().slice(0,10)
 for(const a of areas){
  const area=feed.areas?.[a.id]
  if(!area||!Array.isArray(area.point)||area.point.length!==2||!area.point.every((p,i)=>Number.isFinite(p)&&p===a.grid?.[i])||
     !Number.isFinite(area.km)||area.km<0||area.km>35||!Array.isArray(area.values)||area.values.length!==times.length)continue
  const local=new Intl.DateTimeFormat('sv-SE',{timeZone:a.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  function wall(ts){
   const parts=Object.fromEntries(local.formatToParts(ts).map(p=>[p.type,p.value]))
   return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
  }
  const clock=wall(now),hour=Number(clock.slice(11,13))
  const tomorrow=nextDay(clock.slice(0,10))
  const result={clock,daytime:hour>=8&&hour<17}
  // Pick exactly one 3-hour model step for each local morning. Never substitute a later day for a missing slot.
  for(const [i,ts] of times.entries()){
   const valid=wall(ts)
   const hh=Number(valid.slice(11,13))
   const values=area.values[i]
   if(!Array.isArray(values)||values.length!==5||!values.every((v,n)=>Number.isFinite(v)&&v>=0&&v<=[35,40,359,360,359][n])||values[1]===0)continue
   const [wave,period,waveDir,wind,windDir]=values
   const source='https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.'+ymd+'/'+cycle+'/wave/gridded/gfswave.t'+cycle+'z.global.0p25.f'+String(feed.hours[i]).padStart(3,'0')+'.grib2'
   const v={valid,valid_utc:new Date(ts).toISOString(),point:area.point,km:area.km,wave,period,waveDir,wind,windDir,source}
   // Changes over adjacent model steps describe variability, never gusts.
   const neighbours=[area.values[i-1],area.values[i+1]].filter(z=>Array.isArray(z)&&z.length===5&&Number.isFinite(z[3])&&z[3]>=0&&z[3]<=360&&Number.isFinite(z[4])&&z[4]>=0&&z[4]<360)
   if(neighbours.length){
    v.windChange=Number(Math.max(...neighbours.map(z=>Math.abs(z[3]-wind))).toFixed(1))
    v.windTurn=Math.max(...neighbours.map(z=>Math.abs((z[4]-windDir+540)%360-180)))
   }
   if(Math.abs(ts-now)<=1.5*H)result.now=v
   if(hh>=8&&hh<11){
    if(ts>now&&ts-now<=24*H)result.next=v
    if(valid.slice(0,10)===tomorrow)result.tomorrow=v
   }
  }
  points[a.id]=result
 }
 if(!Object.keys(points).length)return error('offline')
 return {status:'ready',run:feed.run,retrieved:feed.retrieved,asOf:new Date(now).toISOString(),
  expires:new Date(run+15*H).toISOString(),points}
},4000000)})()
