'use strict'
;(function initComparison(compare,marineView){
 const $=s=>document.querySelector(s)
 const data=JSON.parse($('#compare-data').textContent)
 const {t,months}=data
 const url=new URL(location.href)
 const now=()=>String(new Date().getMonth()+1)
 const endpoint='https://raw.githubusercontent.com/IvanChernyshev-ItRnDCEO/adventuresbooking/marine/forecast.json'
 const cacheKey='ab.forecast.v1'
 let model,feed,busy=false,lastCheck=0,failed=false,retryTimer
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
   const fresh=compare({...data,live},{...model.filters,area:model.current?.id===model.rows[0]?.id?null:model.current?.id})
   const changed=model.summary!==fresh.summary||model.hero!==fresh.hero||model.list!==fresh.list||model.out!==fresh.out
   data.live=live
   model=fresh
   if(changed)paint()
   else status()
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
    const body=await response.text()
    if(body.length>75000)throw Error('size')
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
  model=compare(data,params)
  for(const [key,options] of Object.entries(model.lists))$('#'+key).innerHTML=options
  paint()
  if(model.marine&&(!lastCheck||Date.now()-lastCheck>=15*60000))refresh()
  $('#message').textContent=message
  if(!message)$('#query').value=''
  const state=new URLSearchParams(model.filters)
  if(model.current&&model.rows[0]!==model.current)state.set('area',model.current.id)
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
  else update(key==='reset'?{month:now()}:{...model.filters,[key]:val})
 })
 $('#search').onsubmit=e=>{
  e.preventDefault()
  const textEntered=$('#query').value
  const raw=textEntered.trim().toLowerCase().replaceAll('ё','е')
  const horizon=/завтра|tomorrow|\bmorgen\b|غد/.test(raw)?'tomorrow':/ближайшее утро|next morning|nächster morgen|أقرب صباح/.test(raw)?'next':/сегодня|сейчас|today|\bnow\b|heute|jetzt|اليوم|الآن/.test(raw)?'now':null
  const activity=/винд|windsurf|بالشراع|الشراعي/.test(raw)?'windsurf':/серф|surf|wellenreit|الأمواج/.test(raw)?'surf':/дайв|ныр|погруж|diving|dive|tauch|غوص/.test(raw)?'dive':null
  if(!activity||/кайт|kitesurf|سفاري|snork|снорк|рыбал|яхт|мал[ь]?див|бали|сейшел|seychell|maldiv|\bbali\b/.test(raw)){
    $('#message').textContent=t.unknown
    return
  }
  const ru='январ феврал март апрел ма[йеяю] июн июл август сентябр октябр ноябр декабр'.split(' ')
  const i=months.findIndex((name,n)=>raw.includes(name.toLowerCase())||new RegExp('(^|[^а-я])'+ru[n]).test(raw))
  const country=Object.entries({EG:/егип|egypt|ägypt|مصر/,TH:/таиланд|тайланд|thailand|تايلاند/,TR:/турци|turkey|türkei|تركيا/,MU:/маврик|mauritius|موريشيوس/,CR:/коста.рик|costa.rica|كوستاريكا/,VN:/вьетнам|vietnam|فيتنام/}).find(([,re])=>re.test(raw))?.[0]
  const level=/нович|перв|учить|учиться|начина|first|beginner|erste|anfänger|مبتد|أول/.test(raw)?'try':/курс|course|kurs|دورة/.test(raw)?'course':/с сертификат|certified|brevet|شهادة/.test(raw)?'cert':'any'
  const priority=/тепл|warm|داف|أدفأ/.test(raw)?'warm':/прозрач|видим|clear|klar|صفاء/.test(raw)?'clear':/небольш|спокойн|calm|klein|هادئ/.test(raw)?'low':null
  update({activity,month:horizon||(i<0?now():String(i+1)),level,priority,country},horizon&&!/\d/.test(raw)?'':t.note)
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
 const activity=allowed('activity',['dive','surf','windsurf'])
 const month=allowed('month',['12','now','next','tomorrow',...months.map((_,i)=>String(i+1))])
 const country=allowed('country',['all',...Object.keys(data.countries)])
 const marine=['now','next','tomorrow'].includes(month)
 const live=data.live||{status:'loading',points:{}}
 const ready=marine&&live.status==='ready'
 const label=ts=>new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ts.length===16?ts+':00Z':ts))
 const dive=activity==='dive',surf=activity==='surf'
 const levels=dive?['any','try','course','cert']:['any','try']
 const priorities=dive?(marine?['low','light']:['clear','warm','low']):surf?(marine?['mix','period','light','low','high']:['light','low','high','warm']):['windy','light','low',...marine?[]:['warm']]
 const level=allowed('level',levels),priority=allowed('priority',priorities)
 const keys={clear:['clear','low','warm'],warm:['warm','clear','low'],low:['low','light'],high:['high','light'],windy:['windy','low'],light:['light','low'],period:['period','light'],mix:['mix','light','period']}[priority]
 const placings=[],excluded=[]
 const score=(r,k)=>{
  const v=r.v
  const n=({clear:v.clear,warm:v.water,light:v.wind,windy:v.wind,low:v.wave,high:v.wave,period:v.period,mix:r.mix})[k]
  return Number.isFinite(n)?(['low','light'].includes(k)?-n:n):null
 }
 for(const a of areas){
  if(a.activity!==activity||country!=='all'&&country!==a.cc)continue
  const programs=a.programs.filter(p=>level==='any'||level===p.kind)
  const slot=ready?live.points[a.id]:null
  const forecast=slot?.[month]
  const seasonal=a.history?.months[marine?Number(forecast?.valid.slice(5,7))-1:Number(month)-1]
  const v=marine?forecast:seasonal&&{water:seasonal.water_c,wind:seasonal.day_wind_kmh,wave:seasonal.mean_daily_max_wave_m,clear:seasonal.clarity_grade??null}
  const reason=!programs.length?'format':!v?'missing':month==='now'&&!slot?.daytime?'night':priority==='mix'?([v.wave,v.period,v.wind].every(Number.isFinite)&&v.wave>0?'':'missing'):score({v},keys[0])==null?'missing':''
  if(reason){excluded.push({id:a.id,area:a.area,reason,url:a.programs[0].url});continue}
  placings.push({...a,programs,v,seasonal,localTime:slot?.clock})
 }
 if(priority==='mix')for(const x of placings)x.mix=-placings.reduce((n,r)=>n+Number(r.v.period>x.v.period)+Number(r.v.wind<x.v.wind),0)
 placings.sort((a,b)=>{
  for(const k of keys){
   const x=score(a,k),y=score(b,k)
   if(x!==y)return x==null?1:y==null?-1:y-x
  }
  return a.id.localeCompare(b.id,'en')
 })
 const current=placings.find(x=>x.id===params.area)||placings[0]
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
   [[t.water,v.water!=null?unit(v.water,'°C'):null],[t.waves,v.wave!=null?unit(v.wave,t.m):null],[t.wind,v.wind!=null?unit(v.wind,t.kmh):null],[t.clarity,dive?grades[v.clear]:null]].filter(v=>v[1])
 }
 const pick=x=>priority==='mix'?unit(x.v.period,t.s)+' · '+unit(x.v.wind,t.kmh):priority==='clear'?grades[x.v.clear]:unit(Math.abs(score(x,keys[0])),({low:t.m,high:t.m,light:t.kmh,windy:t.kmh,warm:'°C',period:t.s})[priority])
 const why=x=>{
   const other=placings.find(r=>r.id!==x.id)
   if(!other)return t.single+(x.id==='tamarindo'?' '+t.familyOnly:'')
   if(marine?x.v.point.join()===other.v.point.join():x.climate?.url&&x.climate.url===other.climate?.url)return t.same
   const describe=p=>p.area+(priority==='clear'?' ('+p.history.clarity_reference+')':'')+' — '+pick(p)
   let answer=describe(x)+'. '+describe(other)+'.'
   if(lang==='ru'&&priority==='mix'){
    answer=x.area+' — период волны '+unit(x.v.period,t.s)+', ветер '+unit(x.v.wind,t.kmh)+'. Для сравнения, '+other.area+' — '+unit(other.v.period,t.s)+' и '+unit(other.v.wind,t.kmh)+'.'
   }
   if(lang==='ru'&&priority==='clear'){
    answer='У берега в районе '+x.history.clarity_reference+' вода обычно '+pick(x)+'. Для сравнения, '+other.area+' ('+other.history.clarity_reference+') — '+pick(other)+'.'
   }
   if(dive&&x===placings[0]&&['clear','warm'].includes(priority)){
    const k=priority==='clear'?'water':'clear'
    const alt=placings.filter(y=>y.v[k]!=null&&x.v[k]!=null&&y.v[k]>x.v[k]).sort((a,b)=>b.v[k]-a.v[k])[0]
    if(alt)answer+=' '+(k==='water'?t.alsoWarm:t.alsoClear)+' — '+alt.area+', '+(k==='water'?unit(alt.v.water,'°C'):grades[alt.v.clear])+'.'
   }
   return answer
 }
 const link=(url,title,primary=false,locale='')=>'<a '+(locale?'hreflang="'+esc(locale)+'" ':'')+'class="'+(primary?'go':'sub-link')+'" href="'+esc(url)+'"'+(primary?'':' target="_blank" rel="noopener noreferrer"')+'>'+esc(title)+' ↗</a>'
 const urlFor=url=>root+new URL(url).pathname.slice(1)+new URL(url).hash
 function show(x){
   const {v}=x
   const date=marine?t.slot+' '+label(v.valid)+' · '+t.local+' · '+t.localNow+' '+label(x.localTime):stamp+' · '+t.season
   const scope=x.climate?.scope==='regional'?t.regional+' · ':''
   const detail=marine?t.point+' '+unit(v.km,t.km)+(x.seasonal?.water_c!=null?' · '+scope+t.season+' · '+months[x.seasonal.month-1]+' · '+t.water+' '+unit(x.seasonal.water_c,'°C'):''):
     scope+t.waveNote+(dive&&v.clear!=null?' '+x.history.clarity_reference+' · '+t.clarityNote:'')
   const source=x.climate?link(x.climate.url,t.source+' · Tourism Climate'+(x.climate.suffix||''),false,x.climate.language):''
   const map=link(root+'?lang='+lang+'&maplang='+lang+'&country='+x.cc+'&activity='+activity+'#explore',t.map)
   const image=root+'assets/photos/'+data.photos[activity]+'-card.webp'
   return '<article class="result-card"><div class="photo"><img alt="" src="'+image+'"><span>'+t.photo+' · '+t[activity]+'</span></div><div class="result"><div class="top"><span class="kicker">'+(x===placings[0]?t.first:t.others)+'</span><small>'+esc(x.country)+'</small></div><h2>'+esc(x.area)+'</h2><p class="meta">'+date+'</p><p class="reason">'+esc(why(x))+'</p><div class="facts">'+facts(x).map(([label,n])=>'<div class="metric"><small>'+label+'</small><b>'+n+'</b></div>').join('')+'</div><p class="note">'+esc(detail)+'</p><div class="links">'+source+map+'</div>'+
    x.programs.map(p=>'<div class="school"><bdi>'+esc(p.provider)+'</bdi><p>'+esc(p.name)+'</p>'+(p.description?'<p class="note">'+esc(p.description)+'</p>':'')+(p.question?'<p class="note">'+esc(p.question)+'</p>':'')+'<div class="links">'+link(urlFor(p.url),t.link+(lang===p.lang?'':' (EN)'),true)+link(p.source,t.source)+'<small>'+t.checked+' · '+p.checked+'</small></div></div>').join('')+
    '<p class="note end">'+(marine?t.checkSea+' ':'')+t['check'+activity]+' '+t.available+'</p></div></article>'
 }
 const toggle=(key,val,label)=>'<button type="button" data-key="'+key+'" data-val="'+val+'">'+label+'</button>'
 const options=(key,values,labels={})=>values.map(v=>'<option value="'+esc(v)+'"'+(filters[key]===v?' selected':'')+'>'+esc(labels[v]||t[v])+'</option>').join('')
 const lists={
  activity:options('activity',['dive','surf','windsurf']),
  month:options('month',['now','next','tomorrow',...months.map((_,i)=>String(i+1))],Object.fromEntries(months.map((m,i)=>[i+1,m]))),
  country:options('country',['all',...Object.keys(data.countries)],data.countries),
  level:options('level',levels,{try:dive?t.tryDive:t.trySurf}),priority:options('priority',priorities)
 }
 const count='<bdi dir="ltr">'+fmt(placings.length)+' / '+fmt(placings.length+excluded.length)+'</bdi>'
 const shortcuts=[dive&&level==='any'&&placings.some(x=>x.programs.some(p=>p.kind==='try'))&&toggle('level','try',t.tryDive),priority==='clear'&&toggle('priority','warm',t.warm),priority==='warm'&&dive&&placings.some(x=>x.v.clear!=null)&&toggle('priority','clear',t.clear),month==='now'&&toggle('month','next',t.next),marine&&month!=='now'&&toggle('month','now',t.now),marine&&toggle('season','',t.seasonLink),country!=='all'&&toggle('country','all',t.all)].filter(Boolean)
 const cycle=ready?t.model+' '+label(live.run)+' UTC':''
 const summary=(marine&&!ready?'':'<p class="scope">'+(marine?cycle:t.season+' · '+(priority==='clear'?'2016–2025':'2023–2025'))+' · '+t.count+' '+count+'</p>')+'<div class="quick">'+shortcuts.join('')+'</div>'
 const morningAvailable=excluded.some(x=>x.reason==='night'&&live.points[x.id]?.next)
 const dark=excluded.some(x=>x.reason==='night')&&excluded.every(x=>['night','format'].includes(x.reason))
 const hero=marine&&!ready?'':current?show(current):'<div class="result empty"><h2>'+(dark?t.allNight:t.empty)+'</h2>'+(morningAvailable?toggle('month','next',t.next):toggle('reset','',t.reset))+'</div>'
 const list=placings.length<2?'':'<section class="alternatives"><h3>'+t.more+'</h3><div class="rows">'+placings.map(x=>
  '<button class="place" type="button" data-area="'+x.id+'" aria-pressed="'+(x===current)+'"><span><b>'+esc(x.area)+'</b><small>'+esc(x.country)+'</small></span><span class="numbers">'+facts(x).map(pair=>pair.join(' ')).join(' · ')+'<small>'+(marine?label(x.v.valid)+' · ':'')+esc(x.programs.map(p=>p.provider).join(' / '))+'</small></span><span aria-hidden="true">↗</span></button>').join('')+'</div></section>'
 const out=excluded.length&&(!marine||ready)?'<details><summary>'+t.out+' · '+fmt(excluded.length)+'</summary>'+excluded.map(x=>'<p>'+link(urlFor(x.url),x.area)+' · '+t[x.reason]+'</p>').join('')+'</details>':''
 const report=()=>({schema:'adventuresbooking.compare.v1',locale:lang,scope:'planning_only',filters,mode:marine?'marine_forecast':'monthly_history',forecast_run:ready?live.run:null,forecast:marine?{source:'NOAA GFS Wave 0.25',status:live.status,retrieved:live.retrieved,as_of:live.asOf,expires:live.expires,cache:!!live.cached,alerts_checked:false,beach_conditions_verified:false,daytime_filter:month==='now'?'08:00–17:00 local':null}:null,selected:current?.id||null,order:keys,availability:'unknown',bookings:false,units:{wave:'m',wind:'km/h',water:'degC',period:'s',waveDir:'degrees_from_true_north',windDir:'degrees_from_true_north',point:['latitude','longitude'],clear:grades},results:placings.map(x=>({area_id:x.id,area:x.area,country:x.country,time_zone:x.zone,conditions:x.v,local_time:x.localTime,source:marine?x.v.source:x.climate,seasonal_source:x.climate,seasonal:x.seasonal,history_checked:x.history?.checked,years:x.history?.years,clarity_reference:x.history?.clarity_reference,clarity_years:x.history?.clarity_years,programs:x.programs,reason:why(x),local_check_required:true})),excluded})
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
})
