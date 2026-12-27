;(()=>{
'use strict'
const root=document.querySelector('#explore')
if(!root)return
const get=k=>document.getElementById('atlas-'+k)
const {languages,countries,categories,areas,trips}=JSON.parse(get('data').textContent)
if(!trips.length)return
const el=(tag,cls,label)=>{
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(label!=null)node.textContent=label
 return node
}
const groupsBySport=[
 {color:'#2454c6',types:['boat','yacht'],names:['Boats & yachts','Катера и яхты','Boote & Yachten','قوارب ويخوت']},
 {color:'#008c92',types:['dive','snorkel'],names:['Diving & snorkeling','Дайвинг и снорклинг','Tauchen & Schnorcheln','غوص وغطس']},
 {color:'#f5ab12',types:['surf','kite','windsurf','wingfoil','sup'],names:['Board sports','На доске','Boardsport','رياضات الألواح']},
 {color:'#388935',types:['canoe','kayak'],names:['Kayaks & canoes','Каяки и каноэ','Kajaks & Kanus','كاياك وكانو']},
 {color:'#43bcff',types:['paraglide'],names:['Paragliding','Парапланы','Gleitschirmfliegen','طيران شراعي']}
]
const colorGroup=new Map(groupsBySport.flatMap(group=>group.types.map(type=>[type,group])))
const key=el('div','atlas-key')
get('controls').after(key)
const strings={
 countryCount:['Countries','Стран','Länder','البلدان'],
 subtitle:['Outdoor activity map','Карта занятий','Karte der Aktivitäten','خريطة الأنشطة'],
 country:['Country','Страна','Land','البلد'],all:['All countries','Все страны','Alle Länder','كل البلدان'],
 activity:['Activity type','Вид занятия','Aktivität','النشاط'],any:['All activities','Все занятия','Alle Aktivitäten','كل الأنشطة'],
 query:['Search places or activities','Поиск места или занятия','Ort oder Aktivität','البحث عن مكان أو نشاط'],
 sample:['Antalya, surfing…','Анталья, сёрфинг…','Antalya, Surfen…','أنطاليا، ركوب الأمواج…'],
 find:['Find','Найти','Suchen','بحث'],reset:['Reset','Сбросить','Zurücksetzen','إعادة ضبط'],
 language:['Language','Язык','Sprache','اللغة'],world:['World map','Весь мир','Weltkarte','العالم'],
 moreInEnglish:['Details in English','Подробнее на английском','Details auf Englisch','التفاصيل بالإنجليزية'],
 places:['Places','Места','Orte','الأماكن'],trips:['Activities','Занятия','Aktivitäten','الأنشطة'],latest:['New','Новые','Neu','الجديد'],
 legend:['Last addition','Последнее добавление','Zuletzt ergänzt','آخر إضافة'],
 list:['Catalog','Каталог','Katalog','الدليل'],about:['Back to top','Наверх','Nach oben','إلى الأعلى'],
 notice:['An icon shows one activity. A number shows how many are in the area. Confirm the meeting point with the operator.',
 'Значок показывает вид занятия. Если в районе несколько занятий, на метке видно их количество. Место встречи уточняйте у организатора.',
 'Ein Symbol steht für eine Aktivität. Eine Zahl zeigt, wie viele es in der Gegend gibt. Den Treffpunkt beim Anbieter erfragen.',
 'يشير الرمز إلى نوع النشاط والرقم إلى عدد الأنشطة في المنطقة. يُرجى تأكيد نقطة اللقاء مع المنظّم.'],
 summary:['Places · %p   Activities · %n','Мест · %p   Занятий · %n','Orte · %p   Aktivitäten · %n','الأماكن · %p   الأنشطة · %n'],
 nearby:['Choose a place','Выберите место','Ort auswählen','اختر مكانًا'],
 recent:['Recently added','Недавние добавления','Neu im Katalog','أضيفت مؤخرًا'],
 none:['No matches. Try another place or activity.','Ничего не найдено. Измените место или занятие.','Keine Treffer. Bitte Ort oder Aktivität ändern.','لا توجد نتائج. جرّب مكانًا أو نشاطًا آخر.'],
 allPlaces:['All places','Все места','Alle Orte','كل الأماكن'],
 zoomIn:['Zoom in','Приблизить','Vergrößern','تكبير'],zoomOut:['Zoom out','Отдалить','Verkleinern','تصغير'],
 zoom:['Show on map','Показать на карте','Auf der Karte anzeigen','عرض على الخريطة'],
 map:['Activity map','Карта занятий','Aktivitätskarte','خريطة الأنشطة'],

}
const country=get('country'),kind=get('kind'),query=get('search'),language=get('lang')
const stage=get('stage'),land=get('land'),dots=get('dots'),results=get('results'),head=get('result-head')
const ctx=land.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const latest=trips.map(t=>t.added).sort().at(-1)
const preferred=document.documentElement.lang.split('-')[0]
const requested=new URL(location.href).searchParams.get('maplang')
let lang=languages.includes(preferred)?preferred:'en'
try{
 const saved=localStorage.getItem('ab.map.language')
 if(languages.includes(saved))lang=saved
}catch{}
if(languages.includes(requested))lang=requested
let selected=null,view='places',filtered=[],points=[],camera,gl=null,active=false
let framing=null
let width=0,height=0,frame=0,zoomLimit=14
const loc=v=>v[languages.indexOf(lang)]||v[0]
const t=k=>loc(strings[k])
const clean=s=>s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replaceAll('ё','е')
const texts=trips.map(a=>clean([a.provider,...countries[areas[a.area].country],...categories[a.type],...areas[a.area].name,...Object.values(a.versions).flatMap(s=>[s.name,s.route])].join(' ')))
const displayName=p=>loc(p.name)
const day=d=>new Intl.DateTimeFormat(lang,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d))
const asURL=path=>location.protocol==='file:'?path.replace('/#','/index.html#'):path
const optionList=(select,data,title)=>{
 const value=select.value
 select.replaceChildren(new Option(title,''),...Object.entries(data).map(([k,v])=>new Option(loc(v),k)))
 select.value=value
}
function translate(){
 key.replaceChildren(...groupsBySport.filter(group=>group.types.some(type=>categories[type])).map(group=>{
  const label=el('span','',loc(group.names))
  label.style.setProperty('--swatch',group.color)
  label.title=group.types.filter(type=>categories[type]).map(type=>loc(categories[type])).join(' · ')
  return label
 }))
 root.lang=lang
 root.dir=lang==='ar'?'rtl':'ltr'
 root.setAttribute('aria-label',t('map'))
 language.value=lang
 language.setAttribute('aria-label',t('language'))
 for(const n of root.querySelectorAll('[data-i]'))n.textContent=t(n.dataset.i)
 root.querySelector('[data-i="legend"]').append(' · '+day(latest))
 optionList(country,countries,t('all'))
 optionList(kind,categories,t('any'))
 query.placeholder=t('sample')
 get('controls').querySelector('[type=reset]').title=t('reset')
 get('in').setAttribute('aria-label',t('zoomIn'))
 get('out').setAttribute('aria-label',t('zoomOut'))
}
function normalize(){
 const words=clean(query.value.trim()).split(/\s+/)
 filtered=trips.filter((a,i)=>(!country.value||areas[a.area].country===country.value)&&(!kind.value||a.type===kind.value)&&words.every(w=>texts[i].includes(w)))
 const groups=new Map()
 for(const a of filtered){
  if(!groups.has(a.area))groups.set(a.area,{...areas[a.area],id:a.area,rows:[],fresh:false})
  const p=groups.get(a.area)
  p.rows.push(a)
  if(a.added===latest)p.fresh=true
 }
 points=Array.from(groups.values()).sort((a,b)=>Number(b.fresh)-Number(a.fresh)||displayName(a).localeCompare(displayName(b),lang))
 if(!groups.has(selected))selected=null
 get('summary').textContent=t('summary').replace('%p',points.length).replace('%n',filtered.length)
}
function selectPlace(p,fromPin=false){
 selected=p.id
 view='trips'
 renderSide()
 if(!fromPin)focusOn([p],10.1)
 else renderPins()
 if(matchMedia('(max-width:740px)').matches) {
  const panel=get('tabs').getBoundingClientRect()
  if(fromPin&&panel.top>innerHeight-245)get('tabs').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'center'})
  if(!fromPin)stage.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'})
 }
}
function showMarker(node,rows){
 const count=rows.length,type=rows[0].type
 const totals=new Map()
 for(const row of rows){
  const group=colorGroup.get(row.type)
  totals.set(group,(totals.get(group)||0)+1)
 }
 let end=0
 const bands=[],summary=[]
 for(const group of [...groupsBySport,undefined]){
  const n=totals.get(group)
  if(!n)continue
  const start=end
  end+=n
  bands.push((group?.color||'#64748b')+' '+100*start/count+'% '+100*end/count+'%')
  summary.push((group?loc(group.names):t('trips'))+' '+n)
 }
 const ring='conic-gradient('+bands.join(',')+')'
 if(node.dataset.ring!==ring){
  node.style.setProperty('--ring',ring)
  node.dataset.ring=ring
 }
 node.dataset.summary=summary.join(' · ')

 const symbol=count===1?type:''
 if(node.dataset.count===String(count)&&node.dataset.symbol===symbol)return
 node.dataset.count=count
 node.dataset.symbol=symbol
 const template=symbol&&get('symbol-'+symbol)
 if(template)node.replaceChildren(template.content.cloneNode(true))
 else node.textContent=count
}
function renderSide(){
 for(const n of get('tabs').children)n.setAttribute('aria-pressed',String(n.dataset.view===view))
 const point=points.find(p=>p.id===selected)
 const inPlace=view==='trips'&&point
 head.textContent=inPlace?displayName(point):view==='latest'?t('recent'):view==='places'?t('nearby'):t('any')
 if(inPlace){
  const back=el('button','',t('allPlaces'))
  back.onclick=()=>{selected=null;view='places';renderSide();orient()}
  head.append(back)
 }
 results.replaceChildren()
 results.scrollTop=0
 if(!filtered.length){results.append(el('p','',t('none')));return}
 if(view==='places'){
  const groupNames=[...new Set(points.map(p=>p.country))]
  for(const key of groupNames){
   const group=points.filter(p=>p.country===key)
   const button=el('button','atlas-country-row',loc(countries[key]))
   button.append(el('span','','↗'))
   button.title=t('zoom')
   button.onclick=()=>focusOn(group)
   results.append(button)
   for(const p of group){
    const row=el('button','atlas-item')
    const text=el('div')
    text.append(el('strong','',displayName(p)),el('small','',[...new Set(p.rows.map(a=>loc(categories[a.type])))].join(' · ')))
    const badge=el('span','badge')
    showMarker(badge,p.rows)
    row.append(text,badge)
    row.onclick=()=>selectPlace(p)
    results.append(row)
   }
  }
 }else{
  const list=inPlace?point.rows:[...filtered]
  if(view==='latest')list.sort((a,b)=>b.added.localeCompare(a.added))
  for(const a of list){
   const item=a.versions[lang]
   const row=el('a','atlas-item')
   row.href=asURL(item.path)
   row.hreflang=item.pageLang
   const text=el('div')
   const title=el('strong','',item.name)
   text.append(title,el('small','',inPlace?a.provider:displayName(areas[a.area])+' · '+loc(countries[areas[a.area].country])))
   if(view==='latest'){
    const date=el('small','',day(a.added))
    text.append(date)
    const show=el('button','atlas-point-link',t('zoom'))
    show.onclick=()=>selectPlace(points.find(p=>p.id===a.area))
    const entry=el('div','atlas-latest')
    row.append(text,el('span','','↗'))
    entry.append(row,show)
    results.append(entry)
   }else{
    text.append(el('small','',item.route))
    row.append(text,el('span','','↗'))
    results.append(row)
   }
   if(item.pageLang!==lang)text.append(el('small','atlas-fallback',t('moreInEnglish')))
  }
 }
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const xy=p=>[(p.lon+180)/360,(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2]
const coords=(x,y)=>[x*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI]
function setCamera(x,y,z,animate=true){
 const zoom=clamp(z,-1,zoomLimit)
 x=clamp(x,0,1);y=clamp(y,0,1)
 if(active){
  const options={center:coords(x,y),zoom}
  const scale=512*2**Math.min(zoom,camera.z)
  const jump=Math.abs(zoom-camera.z)>=2||Math.abs(x-camera.x)*scale>width*.65||Math.abs(y-camera.y)*scale>height*.65
  // Keep the local coastline under the pins while MapLibre fetches a different region.
  if(jump)stage.classList.remove('live')
  if(animate&&!reduced.matches&&!jump)gl.easeTo({...options,duration:350})
  else gl.jumpTo(options)
  syncCamera()
 }else{
  camera={x,y,z:zoom}
  drawLand()
  renderPins()
 }
}
function focusOn(list,maxZoom=9.7,animate=true){
 framing={list,maxZoom}
 if(!list.length){renderPins();return}
 let west=1,east=0,north=1,south=0
 for(const p of list){
  const [x,y]=xy(p)
  west=Math.min(west,x);east=Math.max(east,x);north=Math.min(north,y);south=Math.max(south,y)
 }
 const overview=maxZoom===2.4
 const pad=overview?clamp(width*.08,30,85):width<360?60:75
 const span=Math.min(Math.max(100,width-2*pad)/(east-west||1e-8),Math.max(90,height-170)/(south-north||1e-8))
 const z=Math.min(maxZoom,Math.log2(span/512)-(width>640&&!overview ? .24 : 0))
 setCamera((west+east)/2,(north+south)/2,z,animate)
}
function orient(animate=true){
 const world=!country.value&&!kind.value&&!query.value.trim()
 focusOn(points,world?2.4:10,animate)
}
function drawLand(){
 if(!camera||stage.classList.contains('live'))return
 const ratio=Math.min(devicePixelRatio||1,2),scale=512*2**camera.z
 if(land.width!==Math.round(width*ratio)||land.height!==Math.round(height*ratio)){
  land.width=Math.round(width*ratio);land.height=Math.round(height*ratio)
 }
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.clearRect(0,0,width,height)
 ctx.lineWidth=.85;ctx.strokeStyle='#c1bdc7';ctx.fillStyle='#f8f5f1'
 const dx=width/2-camera.x*scale,dy=height/2-camera.y*scale
 ctx.beginPath()
 for(const path of window.abLand||[]){
  for(let i=0;i<path.length;i+=2){
   const x=dx+path[i]*scale/1e6,y=dy+path[i+1]*scale/1e6
   if(!i)ctx.moveTo(x,y)
   else ctx.lineTo(x,y)
  }
  ctx.closePath()
 }
 ctx.fill();ctx.stroke()
}
function countryLabel(n){
 if(lang==='ru'){
  const form=new Intl.PluralRules('ru').select(n)
  return n+' '+(form==='one'?'страна':form==='few'?'страны':'стран')
 }
 if(lang==='ar')return n===2?'بلدان':t('countryCount')+' · '+n
 return n+' '+t('countryCount')
}
function renderPins(){
 if(!camera)return
 const scale=512*2**camera.z
 const clusters=[],cells=new Map()
 // At world scale a country's total must not depend on the language or the newest listing.
 const overview=camera.z<=2.4 && points.length>1
 const spread=overview && scale>1100
 const groups=new Map()
 for(const point of points){
  const key=overview?point.country:point.id
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(point)
 }
 for(const keyName of [...groups.keys()].sort()){
  const members=groups.get(keyName)
  const [mx,my]=members.reduce(([x,y],p)=>{
   const [px,py]=xy(p)
   return [x+px/members.length,y+py/members.length]
  },[0,0])
  const x=(mx-camera.x)*scale+width/2,y=(my-camera.y)*scale+height/2
  if(x < -18||x>width+18||y< -18||y>height+18)continue
  const i=Math.floor(x/40),j=Math.floor(y/40)
  let near
  for(let u=i-1;u<=i+1&&!near;u++)for(let v=j-1;v<=j+1&&!near;v++){
   near=cells.get(u+':'+v)?.find(c=>Math.hypot(x-c.x,y-c.y)<(spread?16:40))
  }
  if(near){near.list.push(...members);continue}
  const cluster={x,y,list:[...members]}
  const key=i+':'+j
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push(cluster)
  clusters.push(cluster)
 }
 // At regional overview scales keep neighboring country totals legible.
 if(spread){
  for(let pass=0;pass<6;pass++)for(let i=0;i<clusters.length;i++){
   const a=clusters[i]
   for(const b of clusters.slice(i+1)){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
    if(d>=43||!d)continue
    const delta=(43-d)/(2*d)
    a.x-=dx*delta;a.y-=dy*delta
    b.x+=dx*delta;b.y+=dy*delta
   }
  }
 }
 const keep=new Set()
 const captions=[]
 for(const {x,y,list} of clusters){
  const id=list.map(p=>p.id).join('--')
  let pin=pinCache.get(id)
  if(!pin){
   pin=el('button','atlas-pin')
   pin.type='button'
   pin.append(el('span','dot'),el('span','caption'))
   pin.dataset.point=id
   pinCache.set(id,pin)
   dots.append(pin)
  }
  keep.add(id)
  const first=list[0],n=list.reduce((s,p)=>s+p.rows.length,0)
  const countCountries=new Set(list.map(p=>p.country)).size
  const name=countCountries>1?countryLabel(countCountries):
   list.length===1&&(!overview||points.length===1)?displayName(first):loc(countries[first.country])
  pin.style.transform=`translate(${x}px,${y}px)`
  pin.style.setProperty('--size',Math.max(String(n).length*10+12,width<420?34:38)+'px')
  const half=Math.min(100,name.length*3.9+7)
  const cx=clamp(x,half+3,width-half-3)
  pin.style.setProperty('--shift',(cx-x)+'px')
  const free=cy=>cy>12&&cy<height-12&&
   !clusters.some(c=>Math.abs(cx-c.x)<half+21&&Math.abs(cy-c.y)<32)&&
   !captions.some(c=>Math.abs(cx-c.x)<half+c.half+3&&Math.abs(cy-c.y)<24)
  const cy=free(y+35)?y+35:free(y-35)?y-35:null
  pin.classList.toggle('above',cy!==null&&cy<y)
  pin.classList.toggle('dense',cy===null)
  if(cy!==null)captions.push({x:cx,y:cy,half})
  showMarker(pin.firstChild,list.flatMap(p=>p.rows))
  const label=name+' · '+(n===1?loc(categories[first.rows[0].type]):t('trips')+' '+n+' · '+pin.firstChild.dataset.summary)
  pin.setAttribute('aria-label',label)
  pin.title=label
  pin.setAttribute('aria-pressed',String(list.some(p=>p.id===selected)))
  if(pin.lastChild.textContent!==name)pin.lastChild.textContent=name
  pin.onclick=()=>{
   if(list.length===1){selectPlace(first,true);return}
   if(camera.z<zoomLimit-0.1)focusOn(list,zoomLimit)
   else {selected=null;view='places';renderSide()}
  }
 }
 for(const [key,pin] of pinCache)if(!keep.has(key)){pin.remove();pinCache.delete(key)}
}
const pinCache=new Map()
function syncCamera(){
 if(!active)return
 const c=gl.getCenter()
 const [x,y]=xy({lon:c.lng,lat:c.lat})
 camera={x,y,z:gl.getZoom()}
 drawLand()
 renderPins()
}
function size(){
 const before=width!==stage.clientWidth||height!==stage.clientHeight
 width=stage.clientWidth;height=stage.clientHeight
 if(active)gl.resize()
 if(before&&framing)focusOn(framing.list,framing.maxZoom,false)
 else if(!active){drawLand();renderPins()}
}
function localMode(){
 if(!active)return
 active=false
 stage.classList.remove('live','interactive')
 drawLand();renderPins()
}
let nameLayers=[]
function localizeBasemap(){
 if(!gl||!nameLayers.length)return
 // Only translate geographic labels. Keep highway shields and route numbers intact.
 const keys=[...new Set(['name:'+lang,'name_'+lang,'name:latin','name:en','name_en','name'])]
 const label=['coalesce',...keys.map(k=>['get',k]),'']
 for(const id of nameLayers)gl.setLayoutProperty(id,'text-field',label)
 gl.getCanvas().setAttribute('aria-label',t('map'))
}
function liveMap(){
 if(!navigator.onLine){
  window.addEventListener('online',liveMap,{once:true})
  return
 }
 if(!window.maplibregl||!document.createElement('canvas').getContext('webgl2'))return
 try{
  if(location.protocol!=='file:'&&maplibregl.getRTLTextPluginStatus()==='unavailable'){
   maplibregl.setRTLTextPlugin(new URL('assets/map/rtl.js',document.baseURI).href,true).catch(()=>{})
  }
  gl=new maplibregl.Map({
   container:get('base'),style:'https://tiles.openfreemap.org/styles/bright',center:coords(camera.x,camera.y),zoom:camera.z,
   renderWorldCopies:false,attributionControl:false,dragRotate:false,touchPitch:false,
   pitchWithRotate:false,maxPitch:0,minZoom:-1,maxZoom:zoomLimit,refreshExpiredTiles:true
  })
  gl.touchZoomRotate.disableRotation()
  gl.on('style.load',()=>{
   nameLayers=gl.getStyle().layers.filter(layer=>layer.type==='symbol'&&
    JSON.stringify(layer.layout?.['text-field']||'').includes('"name')).map(layer=>layer.id)
   localizeBasemap()
  })
  gl.on('move',syncCamera)
  gl.on('movestart',e=>{if(e.originalEvent)framing=null})
  gl.on('load',()=>{
   gl.resize()
   gl.jumpTo({center:coords(camera.x,camera.y),zoom:camera.z})
   active=true;stage.classList.add('interactive');syncCamera()
  })
  gl.on('idle',()=>{
   if(active&&!stage.classList.contains('live')&&gl.queryRenderedFeatures().length)stage.classList.add('live')
  })
  gl.on('webglcontextlost',localMode)
  gl.on('error',e=>{
   if(active&&e.tile&&!gl.queryRenderedFeatures().length){stage.classList.remove('live');drawLand()}
   if(active&&!gl.isStyleLoaded()&&!e.tile&&e.error?.status>=400)localMode()
  })
 }catch{localMode()}
}
let drag=null
land.addEventListener('pointerdown',e=>{
 if(active||!e.isPrimary)return
 framing=null
 drag={x:e.clientX,y:e.clientY,origin:camera}
 land.setPointerCapture(e.pointerId)
})
land.addEventListener('pointermove',e=>{
 if(!drag||active||!land.hasPointerCapture(e.pointerId))return
 const {x,y,z}=drag.origin,scale=512*2**z
 cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>setCamera(x-(e.clientX-drag.x)/scale,y-(e.clientY-drag.y)/scale,z,false))
})
land.addEventListener('lostpointercapture',()=>{cancelAnimationFrame(frame);drag=null})
function zoomBy(v){framing=null;setCamera(camera.x,camera.y,camera.z+v)}
get('in').onclick=()=>zoomBy(1)
get('out').onclick=()=>zoomBy(-1)
get('world').onclick=()=>{
 clearTimeout(timer)
 selected=null;view='places';country.value='';kind.value='';query.value=''
 update()
}
function update(){
 clearTimeout(timer)
 if(location.protocol!=='file:' && location.hash==='#explore'){
  const url=new URL(location.href)
  for(const [param,value] of [['country',country.value],['activity',kind.value]]){
   if(value)url.searchParams.set(param,value)
   else url.searchParams.delete(param)
  }
  if(url.href!==location.href)history.replaceState(history.state,'',url.href)
 }
 selected=null;view='places';normalize();renderSide();orient()
}
country.onchange=kind.onchange=update
let timer
query.oninput=()=>{clearTimeout(timer);timer=setTimeout(update,200)}
get('controls').onsubmit=e=>{
 e.preventDefault();clearTimeout(timer);update()
 if(points.length===1)selectPlace(points[0])
}
get('controls').onreset=e=>{
 e.preventDefault();clearTimeout(timer)
 country.value='';kind.value='';query.value=''
 update()
}
language.onchange=()=>{
 lang=language.value
 try{localStorage.setItem('ab.map.language',lang)}catch{}
 const url=new URL(location.href)
 url.searchParams.set('maplang',lang)
 try{history.replaceState(history.state,'',url.href)}catch{}
 translate();normalize();renderSide();renderPins()
 localizeBasemap()
}
get('tabs').onclick=e=>{
 const btn=e.target.closest('[data-view]')
 if(!btn)return
 view=btn.dataset.view
 if(view!=='trips')selected=null
 renderSide();renderPins()
}
translate()
const params=new URL(location.href).searchParams
if(Object.hasOwn(countries,params.get('country')))country.value=params.get('country')
if(Object.hasOwn(categories,params.get('activity')))kind.value=params.get('activity')
root.hidden=false
size();normalize();renderSide();orient(false)
new ResizeObserver(size).observe(stage)
// Load the detailed basemap only when the visitor approaches the final section.
function loadBasemap(){
 const outlines=el('script')
 outlines.src='assets/map/land.js'
 outlines.onload=drawLand
 document.head.append(outlines)
 if(window.maplibregl){liveMap();return}
 const style=el('link')
 style.rel='stylesheet'
 style.href='assets/map/maplibre-gl.css'
 const script=el('script')
 script.src='assets/map/maplibre-gl.js'
 script.onload=liveMap
 document.head.append(style,script)
}
if('IntersectionObserver' in window){
 const nearMap=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return
  nearMap.disconnect()
  loadBasemap()
 },{rootMargin:'700px 0px'})
 nearMap.observe(root)
}else loadBasemap()
})()
