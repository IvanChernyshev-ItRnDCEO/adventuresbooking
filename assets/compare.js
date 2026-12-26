'use strict'
;(function initComparison(compare){
 const $=s=>document.querySelector(s)
 const data=JSON.parse($('#compare-data').textContent)
 const {t,months}=data
 const url=new URL(location.href)
 const now=()=>String(new Date().getMonth()+1)
 let model
 function update(params,message=''){
  model=compare(data,params)
  for(const [key,options] of Object.entries(model.lists))$('#'+key).innerHTML=options
  $('#scope').innerHTML=model.summary
  $('#output').innerHTML=model.hero
  $('#compare').innerHTML=model.list+model.out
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
  else if(example)update({diveExample:{month:'12'},surfExample:{activity:'surf',month:now(),level:'try'},windExample:{activity:'windsurf',country:'MU',month:now()},demo:{activity:'surf',month:'morning'}}[example])
  else update(key==='reset'?{month:now()}:{...model.filters,[key]:val})
 })
 $('#search').onsubmit=e=>{
  e.preventDefault()
  const raw=$('#query').value.trim().toLowerCase().replaceAll('ё','е')
  if(/сегодня|сейчас|завтра|today|now\b|tomorrow|heute|morgen|jetzt|اليوم|غد|الآن/.test(raw)){
    const cat=/винд|windsurf|بالشراع|الشراعي/.test(raw)?'windsurf':/серф|surf|wellenreit|الأمواج/.test(raw)?'surf':/дайв|ныр|погруж|diving|dive|tauch|غوص/.test(raw)?'dive':null
    if(cat)update({month:now(),activity:cat},t.noLive)
    else $('#message').textContent=t.noLive
    return
  }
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
  update({activity,month:i<0?now():String(i+1),level,priority,country},t.note)
 }
 $('#export').onclick=()=>{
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
 const month=allowed('month',['12','near','morning',...months.map((_,i)=>String(i+1))])
 const country=allowed('country',['all',...Object.keys(data.countries)])
 const demo=month==='near'||month==='morning'
 const dive=activity==='dive',surf=activity==='surf'
 const levels=dive?['any','try','course','cert']:['any','try']
 const priorities=dive?(demo?['low','light']:['clear','warm','low']):surf?(demo?['mix','period','light','low','high']:['light','low','high','warm']):['windy','light','low',...demo?[]:['warm']]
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
  const seasonal=a.history?.months[demo?11:Number(month)-1]
  const v=demo?a.forecast?.[month]:seasonal&&{water:seasonal.water_c,wind:seasonal.day_wind_kmh,wave:seasonal.mean_daily_max_wave_m,clear:seasonal.clarity_grade??null}
  const hour=Number(v?.valid?.slice(11,13))
  const reason=!programs.length?'format':!v?'missing':demo&&(hour<8||hour>=17)?'night':priority==='mix'?([v.wave,v.period,v.wind].every(Number.isFinite)&&v.wave>0?'':'missing'):score({v},keys[0])==null?'missing':''
  if(reason){excluded.push({id:a.id,area:a.area,reason,url:a.programs[0].url});continue}
  placings.push({...a,programs,v,seasonal})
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
 const stamp=demo?t[month]:months[Number(month)-1]
 const fmt=n=>new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(n)
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const grades=t.grades.split('/')
 const compass=d=>t.compass.split('/')[Math.round(d/45)%8]
 const unit=(n,u)=>fmt(n)+' '+u
 const facts=x=>{
   const {v}=x
   return demo?[[t.offshore,unit(v.wave,t.m)],[t.wperiod,unit(v.period,t.s)],[t.from,compass(v.waveDir)+' '+fmt(v.waveDir)+'°'],[t.windFrom+' '+compass(v.windDir),unit(v.wind,t.kmh)]]:
   [[t.water,v.water!=null?unit(v.water,'°C'):null],[t.waves,v.wave!=null?unit(v.wave,t.m):null],[t.wind,v.wind!=null?unit(v.wind,t.kmh):null],[t.clarity,dive?grades[v.clear]:null]].filter(v=>v[1])
 }
 const pick=x=>priority==='mix'?unit(x.v.period,t.s)+' · '+unit(x.v.wind,t.kmh):priority==='clear'?grades[x.v.clear]:unit(Math.abs(score(x,keys[0])),({low:t.m,high:t.m,light:t.kmh,windy:t.kmh,warm:'°C',period:t.s})[priority])
 const why=x=>{
   const other=placings.find(r=>r.id!==x.id)
   if(!other)return t.single
   if(demo?x.v.point.join()===other.v.point.join():x.climate?.url&&x.climate.url===other.climate?.url)return t.same
   const describe=p=>p.area+(priority==='clear'?' ('+p.history.clarity_reference+')':'')+' — '+pick(p)
   let answer=describe(x)+'. '+describe(other)+'.'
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
 const link=(url,title,primary=false)=>'<a class="'+(primary?'go':'sub-link')+'" href="'+esc(url)+'"'+(primary?'':' target="_blank" rel="noopener noreferrer"')+'>'+esc(title)+' ↗</a>'
 const urlFor=url=>root+new URL(url).pathname.slice(1)+new URL(url).hash
 function show(x){
   const {v}=x
   const date=demo?stamp+' · '+v.valid.slice(11,16)+' '+t.local:stamp+' · '+t.season
   const scope=x.climate?.scope==='regional'?t.regional+' · ':''
   const detail=demo?t.point+' '+unit(v.km,t.km)+(x.seasonal?.water_c!=null?' · '+scope+t.dec+' '+unit(x.seasonal.water_c,'°C'):''):
     scope+t.waveNote+(dive&&v.clear!=null?' '+x.history.clarity_reference+' · '+t.clarityNote:'')
   const source=x.climate?link(x.climate.url,t.source+' · Tourism Climate'):''
   const map=link(root+'?lang='+lang+'&maplang='+lang+'&country='+x.cc+'&activity='+activity+'#explore',t.map)
   const image=root+'assets/photos/'+data.photos[activity]+'-card.webp'
   return '<article class="result-card"><div class="photo"><img alt="" src="'+image+'"><span>'+t.photo+' · '+t[activity]+'</span></div><div class="result"><div class="top"><span class="kicker">'+(x===placings[0]?t.first:t.others)+'</span><small>'+esc(x.country)+'</small></div><h2>'+esc(x.area)+'</h2><p class="meta">'+date+'</p><p class="reason">'+esc(why(x))+'</p><div class="facts">'+facts(x).map(([label,n])=>'<div class="metric"><small>'+label+'</small><b>'+n+'</b></div>').join('')+'</div><p class="note">'+esc(detail)+'</p><div class="links">'+source+map+'</div>'+
    x.programs.map(p=>'<div class="school"><bdi>'+esc(p.provider)+'</bdi><p>'+esc(p.name)+'</p>'+(p.description?'<p class="note">'+esc(p.description)+'</p>':'')+(p.question?'<p class="note">'+esc(p.question)+'</p>':'')+'<div class="links">'+link(urlFor(p.url),t.link+(lang===p.lang?'':' (EN)'),true)+link(p.source,t.source)+'<small>'+t.checked+' · '+p.checked+'</small></div></div>').join('')+
    '<p class="note end">'+t['check'+activity]+' '+t.available+'</p></div></article>'
 }
 const toggle=(key,val,label)=>'<button type="button" data-key="'+key+'" data-val="'+val+'">'+label+'</button>'
 const options=(key,values,labels={})=>values.map(v=>'<option value="'+esc(v)+'"'+(filters[key]===v?' selected':'')+'>'+esc(labels[v]||t[v])+'</option>').join('')
 const lists={
  activity:options('activity',['dive','surf','windsurf']),
  month:options('month',[...months.map((_,i)=>String(i+1)),'near','morning'],Object.fromEntries(months.map((m,i)=>[i+1,m]))),
  country:options('country',['all',...Object.keys(data.countries)],data.countries),
  level:options('level',levels,{try:dive?t.tryDive:t.trySurf}),priority:options('priority',priorities)
 }
 const count='<bdi dir="ltr">'+fmt(placings.length)+' / '+fmt(placings.length+excluded.length)+'</bdi>'
 const shortcuts=[dive&&level==='any'&&placings.some(x=>x.programs.some(p=>p.kind==='try'))&&toggle('level','try',t.tryDive),priority==='clear'&&toggle('priority','warm',t.warm),priority==='warm'&&dive&&placings.some(x=>x.v.clear!=null)&&toggle('priority','clear',t.clear),month==='near'&&toggle('month','morning',t.morning),country!=='all'&&toggle('country','all',t.all)].filter(Boolean)
 const summary='<p class="scope">'+(demo?t.sample:t.season+' · '+(priority==='clear'?'2016–2025':'2023–2025'))+' · '+t.count+' '+count+'</p><div class="quick">'+shortcuts.join('')+'</div>'
 const hero=current?show(current):'<div class="result empty"><h2>'+t.empty+'</h2>'+toggle('reset','',t.reset)+'</div>'
 const list=placings.length<2?'':'<section class="alternatives"><h3>'+t.more+'</h3><div class="rows">'+placings.map(x=>
  '<button class="place" type="button" data-area="'+x.id+'" aria-pressed="'+(x===current)+'"><span><b>'+esc(x.area)+'</b><small>'+esc(x.country)+'</small></span><span class="numbers">'+facts(x).map(pair=>pair.join(' ')).join(' · ')+'<small>'+(demo?x.v.valid.slice(11,16)+' · ':'')+esc(x.programs.map(p=>p.provider).join(' / '))+'</small></span><span aria-hidden="true">↗</span></button>').join('')+'</div></section>'
 const out=excluded.length?'<details><summary>'+t.out+' · '+fmt(excluded.length)+'</summary>'+excluded.map(x=>'<p>'+link(urlFor(x.url),x.area)+' · '+t[x.reason]+'</p>').join('')+'</details>':''
 const report=()=>({schema:'adventuresbooking.compare.v1',locale:lang,scope:'planning_only',filters,mode:demo?'dated_forecast_example':'monthly_history',forecast_run:demo?'2026-12-26T12:00:00Z':null,selected:current?.id||null,order:keys,availability:'unknown',bookings:false,units:{wave:'m',wind:'km/h',water:'degC',period:'s',waveDir:'degrees_from_true_north',windDir:'degrees_from_true_north',point:['latitude','longitude'],clear:grades},results:placings.map(x=>({area_id:x.id,area:x.area,country:x.country,time_zone:x.zone,conditions:x.v,source:x.climate,seasonal:x.seasonal,history_checked:x.history?.checked,years:x.history?.years,clarity_reference:x.history?.clarity_reference,clarity_years:x.history?.clarity_years,programs:x.programs,reason:why(x),local_check_required:true})),excluded})
 return {lists,filters,summary,hero,list,out,report,rows:placings,current}
})
