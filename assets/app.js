'use strict'
const $ = (s, root=document) => root.querySelector(s)
const all = (s,root=document) => Array.from(root.querySelectorAll(s))
document.documentElement.classList.add('js')
const languagePicker=$('#site-language')
let languageIndex=0, translate=text=>text
function remember(l){
    try{
      localStorage.setItem('ab.site.language',l)
      localStorage.setItem('ab.map.language',l)
    }catch{}
  }

function savedLanguage(){
  try{return localStorage.getItem('ab.site.language')}catch{return null}
}
function withPreference(link,lang){
  const u=new URL(link.href)
  u.searchParams.set('lang',lang)
  link.href=u.href
}
if(languagePicker && $('#home-language')){
  const url=new URL(location.href)
  const {languages,countries,categories,areas,trips}=JSON.parse($('#atlas-data').textContent)
  const {words,paths,monthlyPicks,climateAreas,comparisons}=JSON.parse($('#home-language').textContent)
  const lang=[url.searchParams.get('lang'),savedLanguage(),'en'].find(l=>languages.includes(l))
  languageIndex=languages.indexOf(lang)
  languagePicker.value=lang
  $('#language-code').textContent=lang.toUpperCase()
  if(url.searchParams.get('lang')===lang)remember(lang)
  languagePicker.onchange=()=>{
    const url=new URL(location.href)
    remember(languagePicker.value)
    url.searchParams.set('lang',languagePicker.value)
    url.searchParams.delete('maplang')
    url.hash=location.hash
    location.assign(url)
  }
  if(languageIndex){
    document.documentElement.lang=lang
    document.documentElement.dir=lang==='ar'?'rtl':'ltr'
    const local=arr=>arr[languageIndex]||arr[0]
    for(const arr of [...Object.values(countries),...Object.values(categories)]){
      if(!Object.hasOwn(words,arr[0]))words[arr[0]]=arr.slice(1)
    }
    translate=text=>words[text]?.[languageIndex-1]||text
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()){
      const node=walker.currentNode
      if(node.parentElement.closest('script,#explore,.language-control,.mini-grid,.country-links,.logo,.brand'))continue
      const key=node.data.trim()
      if(key && words[key])node.data=node.data.replace(key,translate(key))
    }
    for(const el of all('[aria-label],[placeholder]')){
      if(el.closest('#explore'))continue
      for(const attr of ['aria-label','placeholder'])if(el.hasAttribute(attr))el.setAttribute(attr,translate(el.getAttribute(attr)))
    }
    for(const dot of all('[data-slide]')){
      for(const key of ['line','accent','copy','place'])dot.dataset[key]=translate(dot.dataset[key])
      dot.setAttribute('aria-label',dot.dataset.place)
    }
    const byId=new Map(trips.map(t=>[t.id,t]))
    for(const row of all('#matches a')){
      const trip=byId.get(row.hash.slice(1))
      if(!trip)continue
      const v=trip.versions[lang]
      row.href=v.path
      row.hreflang=v.pageLang
      if(v.pageLang!==lang)withPreference(row,lang)
      $('small',row).textContent=local(areas[trip.area].name)+' · '+local(countries[row.dataset.place])+(v.pageLang!==lang?' (EN)':'')
      $('h3',row).textContent=v.name
    }
    for(const link of all('.country-gallery a,#menu .navdrop a')){
      const [path,fragment]=link.getAttribute('href').split('#')
      const route=Object.values(paths).find(arr=>arr[0]===path)
      if(route){
        link.href=local(route)+(fragment?'#'+fragment:'')
        if(local(route)===path){
          link.hreflang='en'
          withPreference(link,lang)
          const title=$('h3',link)||link
          title.firstChild.appendData(' (EN)')
        }
      }
      const count=$('span',link)
      if(count)count.textContent=local(['Activities','Занятий','Aktivitäten','الأنشطة'])+' · '+parseInt(count.textContent)
    }
    document.title='Adventures Booking | '+translate('Outdoor adventures')
    $('.search-meta [role=status]').firstChild.data=local(['Results','Найдено','Treffer','النتائج'])+' · '
    const form=$('#builder').elements
    form.place.value=translate(form.place.value)
    form.language.value=local(['English','Русский','Deutsch','العربية'])
    form.ages.placeholder='8, 12'
  }
  if($('#surf-now'))$('#surf-now').href=(lang==='en'?'':lang+'/')+'compare/?activity=surf&month=now'
  const month=$('#season-month')
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:1})
  const date=new Intl.DateTimeFormat(lang,{month:'long'})
  monthlyPicks.forEach((_,i)=>month.add(new Option(date.format(new Date(2024,i,15)),i)))
  month.selectedIndex=new Date().getMonth()
  function updatePicks(){
    const items=monthlyPicks[month.selectedIndex].map(({area,water,wind})=>{
      const place=climateAreas[area]
      const card=$('#season-item').content.firstElementChild.cloneNode(true)
      const target=place.targets?.[lang]
      card.hreflang=target?.language||(lang==='ru'||!place.en?'ru':'en')
      card.href=target?.url||place[card.hreflang]
      $('h3',card).textContent=place.label[languageIndex]||place.label[0]
      $('small',card).textContent=countries[place.country][languageIndex]+(card.hreflang===lang?'':' · '+card.hreflang.toUpperCase())
      const [sea,breeze]=all('b',card)
      sea.textContent=translate('Water')+' '+number.format(water)+' °C'
      if(wind==null)breeze.parentElement.hidden=true
      else breeze.textContent=translate('Daytime wind')+' '+number.format(wind)+' '+translate('km/h')
      return card
    })
    for(const [i,link] of all('[data-compare]').entries()){
      const spots=comparisons?.[month.selectedIndex]?.[i]||[]
      const names=(spots.ids||spots).map(key=>areas[key].name[languageIndex]).join(' · ')
      $('span',link).textContent=names?(spots.grade==='conditional'?translate('Check locally')+' · ':'')+names:translate('No clear match')
      link.href=(lang==='en'?'':lang+'/')+'compare/?activity='+link.dataset.compare+'&month='+(month.selectedIndex+1)
    }
    $('#season-list').replaceChildren(...items)
    $('.season-picks').hidden=!items.length
  }
  month.onchange=updatePicks
  updatePicks()
}

// Keep the navigation language when only an English edition is available.
if(document.body.matches('.directory,.guide')){
  const current=document.documentElement.lang
  const requested=new URL(location.href).searchParams.get('lang')
  const preferred=[requested,savedLanguage()].find(l=>['en','ru','de','ar'].includes(l))
  const fallback=current==='en' && preferred && !languagePicker?.querySelector('option[value="'+preferred+'"]')
  const lang=fallback?preferred:current
  if(languagePicker){
    languagePicker.value=current
    languagePicker.onchange=()=>{
      const option=languagePicker.selectedOptions[0]
      const target=new URL(option.dataset.path,location.href)
      if(location.protocol==='file:')target.pathname+='index.html'
      target.search=location.search
      target.searchParams.delete('lang')
      target.searchParams.delete('maplang')
      target.hash=location.hash
      remember(option.value)
      location.assign(target)
    }
  }
  for(const a of all('#menu a[data-routes]')){
    const routes=JSON.parse(a.dataset.routes)
    a.href=(routes[lang]||routes.en)+a.hash
    if(!routes[lang]){
      withPreference(a,lang)
      if(!a.firstChild.data.endsWith(' (EN)'))a.firstChild.appendData(' (EN)')
    }
  }
  const home=new URL($('header .bar > a').href)
  for(const a of all('a[href]')){
    const destination=new URL(a.href)
    if(destination.origin!==home.origin || destination.pathname!==home.pathname)continue
    if(destination.searchParams.has('maplang'))destination.searchParams.set('maplang',lang)
    if(lang!=='en'||savedLanguage())destination.searchParams.set('lang',lang)
    a.href=destination.href
  }
}

// Keep directory links canonical on a server and usable when opened from a ZIP.
if (location.protocol==='file:') {
  for (const link of all('a[href]')) {
    const url=new URL(link.href)
    if(url.protocol==='file:' && url.pathname.endsWith('/')){
      url.pathname+='index.html'
      link.href=url.href
    }
  }
}

const menu=$('#menu')
function toggleNav(open) {
  $('#menu-button').setAttribute('aria-expanded',open)
  menu.classList.toggle('open',open)
}
document.addEventListener('click',e=>{
  const active=e.target.closest('.navdrop summary')
  for(const d of all('.navdrop[open]')) if(!d.contains(active)) d.open=false
  if(e.target.closest('#menu-button')) toggleNav(!menu.classList.contains('open'))
  else if (!active) toggleNav(false)
})
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape') return
  const d=$('.navdrop[open]')
  if(d){d.open=false; $('summary',d).focus()}
  else if(menu.classList.contains('open')){
    toggleNav(false)
    $('#menu-button').focus()
  }
})
if ($('.dirfilter')) {
  const box=$('.dirfilter'), filters=all('select',box), rows=all('[data-entry]')
  const lookup=$('#lookup'), more=$('[data-more]'), less=$('[data-less]')
  const batch=6
  let limit=batch
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  const labels=lookup ? Object.fromEntries(Array.from(filters[1].options,o=>[o.value,o.text])) : {}
  const index=lookup ? rows.map(row=>normalize([$('small',row),$('h3',row),$('p',row)].map(el=>el.textContent).join(' ')+' '+labels[row.dataset.type])) : []
  const refresh=()=>{
    const terms=lookup ? normalize(lookup.value).trim().split(/\s+/) : []
    let n=0
    rows.forEach((row,i)=>{
      const match=filters.every(f=>!f.value || row.dataset[f.dataset.filter]===f.value)
        && terms.every(term=>index[i].includes(term))
      row.hidden=!match || (lookup && n>=limit)
      if(match)n++
    })
    $('[data-total]').textContent=lookup && n>limit ? limit+(languageIndex?' / ':' of ')+n : n
    $('[data-empty]').hidden=n!==0
    if(lookup){
      more.parentElement.hidden=n<=batch
      more.hidden=limit>=n
      less.hidden=limit===batch
      $('[data-reset]').disabled=!lookup.value && filters.every(f=>!f.value)
    }
  }
  if(lookup){
    $('.search-meta').hidden=false
    box.onsubmit=e=>{
      e.preventDefault()
      const q=lookup.value.toLowerCase().replaceAll('ё','е')
      const stems='январ феврал март апрел ма[йеяю] июн июл август сентябр октябр ноябр декабр'.split(' ')
      const monthIndex=Array.from($('#season-month')?.options||[]).findIndex((option,n)=>q.includes(option.text.toLowerCase())||new RegExp('(^|[^а-я])'+stems[n]).test(q))
      const when=/завтра|tomorrow|\bmorgen\b|غد/.test(q)?'tomorrow':/сейчас|сегодня|\bnow\b|today|jetzt|heute|الآن|اليوم/.test(q)?'now':monthIndex<0?null:String(monthIndex+1)
      const sport=/вин[гд].?фойл|wing.?foil|وينغ|الجناح/.test(q)?'wingfoil':/кайт|kite|كايت|الطائرة الورقية/.test(q)?'kite':/винд|wind.?surf|بالشراع|الشراعي/.test(q)?'windsurf':/снорк|snor[kc]|schnorchel|الغطس|الغوص السطحي/.test(q)?'snorkel':/каяк|каяч|байдар|kayak|kajak|كاياك/.test(q)?'kayak':/с[ау]п(?:[аеы]|борд|серф|\s|$)|\bsup\b|stand.?up|paddleboard|وقوف/.test(q)?'sup':/серф|surf|wellenreit|الأمواج/.test(q)?'surf':/дайв|ныр|погруж|diving|dive|tauch|غوص/.test(q)?'dive':null
      if(when&&sport&&$('#surf-now')){
        const destination=new URL($('#surf-now').href)
        destination.searchParams.set('activity',sport)
        destination.searchParams.set('month',when)
        const searchText=q.replace(/[-–]/g,' ')
        const targets=JSON.parse($('#home-language').textContent).placeTerms.filter(p=>p.terms.some(term=>searchText.includes(term)))
        const target=targets.length===1?targets[0]:null
        if(target&&!target.types.includes(sport)){
          filters[0].value=target.country
          filters[1].value=sport
          change()
          $('#local-results').focus()
          return
        }
        if(target)destination.searchParams.set('area',target.id)
        const country=target?.country||Object.entries({IN:/индия|индии|индию|(?:^|[^а-я])гоа(?:[^а-я]|$)|\bindia\b|\bgoa\b|الهند/,TZ:/танзани|занзибар|tanzania|tansania|sansibar|zanzibar|تنزانيا|زنجبار/,IT:/итали|сицили|сардини|ital[yia]|sizili|sardini|sardegn|sicil|إيطاليا|صقلية|سردينيا/,MV:/мал[ь]?див|maldiv|malediv|مالديف/,OM:/(?:^|[^а-я])оман(?:[аеу]|ом)?(?:[^а-я]|$)|\boman\b|muscat|маскат|salalah|салал|عُ?مان|مسقط|صلالة/,LK:/шри.?ланк|sri.?lanka|weligama|велигам|мирисс|mirissa|хирикет|hiriket|кабалан|kabalana|سريلانكا/,PT:/португал|portugal|каркавел|carcavel|البرتغال/,MA:/марокк|морокк|m[ao]ro[ck]|тамраг|tamrag|сувейр|essaouira|المغرب/,ES:/испани|канар|тенериф|фуэртевентур|эль.?котильо|spain|spanien|españa|canar|kanar|tenerif|fuerteventura|el.?cotillo|إسبانيا/,ID:/индонези|бали|санур|indones|\bbali\b|sanur|إندونيسيا|بالي/,SC:/сейшел|seychell|beau.?vallon|бо.?валлон|سيشل/,EG:/егип|egypt|ägypt|хургад|hurghada|рас.?судр|ras.?sudr|el.?quseir|лахами|lahami|эль.?кун?сейр|эль.?гуна|el.?gouna|дахаб|dahab|مصر/,TH:/таиланд|тайланд|пхукет|phuket|nai.?yang|най.?янг|bang.?tao|банг.?тао|ko.?jum|ко.?джум|thailand|تايلاند/,TR:/турци|turkey|türkei|антал|antalya|تركيا/,MU:/маврик|mauritius|le.?morne|ле.?морн|موريشيوس/,CR:/коста.рик|costa.rica|санта.?терес|santa.?teresa|tamarindo|тамариндо|كوستاريكا/,VN:/вьетнам|vietnam|дананг|da.?nang|my.?hoa|mỹ.?hòa|ми.?хоа|phan.?rang|фанранг|فيتنام/}).find(([,pattern])=>pattern.test(q))?.[0]||filters[0].value
        if(country)destination.searchParams.set('country',country)
        const level=/продвинут|эксперт|опытн|advanced|expert|fortgeschritten|متقدم/.test(q)?'advanced':/уверенн|confident|intermediate|geübt|متوسط/.test(q)?'confident':/перв|учить|учиться|first|erste|أول/.test(q)?'try':/нович|начина|beginner|anfänger|مبتد/.test(q)?sport==='surf'?'beginner':'try':/курс|course|kurs|دورة/.test(q)?'course':/с сертификат|certified|brevet|شهادة/.test(q)?'cert':'any'
        if(level!=='any')destination.searchParams.set('level',level)
        location.assign(destination)
        return
      }
      change()
      $('#local-results').focus({preventScroll:true})
      $('#local-results').scrollIntoView()
    }
    lookup.oninput=change
    more.onclick=()=>{
      const next=limit
      limit+=batch
      refresh()
      all('[data-entry]:not([hidden])')[next]?.focus({preventScroll:true})
    }
    less.onclick=()=>{
      limit=batch
      refresh()
      lookup.focus({preventScroll:true})
      box.scrollIntoView()
    }
    refresh()
  }
  function applyHash(){
    const anchor=location.hash.slice(1)
    if(anchor.startsWith('type-')||rows.some(r=>r.id && r.id===anchor)){
      limit=batch
      if(lookup)lookup.value=''
      filters[0].value=''
      filters[1].value=anchor.startsWith('type-')?anchor.slice(5):''
      refresh()
      if(!anchor.startsWith('type-')) document.getElementById(anchor).scrollIntoView()
    }
  }
  function change(){
    limit=batch
    if(location.hash.startsWith('#type-')||rows.some(r=>r.id && '#'+r.id===location.hash))
      history.replaceState(null,'',location.href.split('#')[0]+'#directory')
    refresh()
  }
  box.hidden=false
  box.addEventListener('change',change)
  $('[data-reset]').onclick=()=>{if(lookup)lookup.value='';for(const f of filters)f.value='';change()}
  window.addEventListener('hashchange',applyHash)
  applyHash()
  if($('#entry-data')){
    const data=JSON.parse($('#entry-data').textContent)
    for(const b of all('[data-copy-entry]')){
      const initial=b.textContent
      b.onclick=async()=>{
        const record=data.find(r=>r.id===b.closest('article').id)
        const text=JSON.stringify({purpose:'planning_only',record},null,2)
        try{await navigator.clipboard.writeText(text)}
        catch {
          const field=document.createElement('textarea')
          field.value=text
          b.after(field)
          field.select()
          if(!document.execCommand('copy'))return
          field.remove()
        }
        b.textContent=b.dataset.success
        setTimeout(()=>b.textContent=initial,1800)
      }
    }
  }
}
if ($('#planning-data')) initHome()

function initHome(){
  const data=JSON.parse($('#planning-data').textContent)
  const {ideas,example}=data
  if(languageIndex)for(const idea of ideas){
    idea.name=translate(idea.name)
    idea.place=translate(idea.place)
    idea.questions=idea.questions.map(translate)
  }
  const getIdea=id=>ideas.find(a=>a.id===id)
  const dots=all('[data-slide]')
  const scene=$('.landscape')
  const hero=$('.hero'), locationLink=$('.lead [data-idea]')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const rotation=$('#rotation')
  const duration=8000
  const progress=$('.slide-time div').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration,fill:'both'})
  let playing=!motion.matches,visible=true
  const variant=new URL(location.href).searchParams.get('video')
  const allowVideo=variant!=='0' && !motion.matches && !navigator.connection?.saveData &&
    !['slow-2g','2g'].includes(navigator.connection?.effectiveType)
  let clip,ready=false,current=0
  const films={cruising:'fethiye',skiing:'ski',surfing:'pacific',kayaking:'fjord',hiking:'ridge'}
  const activeFilm=()=>films[dots[current].dataset.id]
  const fadeMs=720
  let upcoming=null
  function newFilm(index){
    const video=document.createElement('video')
    const suffix=matchMedia('(max-width:700px)').matches?'-small':''
    const {id,photo}=dots[index].dataset
    const film=films[id]
    video.poster='assets/photos/'+photo+suffix+'.webp?v=2'
    video.dataset.film=film
    video.dataset.src='assets/video/'+film+suffix+'.mp4?v=2'
    video.muted=true
    video.defaultPlaybackRate=.82
    video.playsInline=true
    video.setAttribute('aria-hidden','true')
    video.className='poster'
    return video
  }
  function release(video){
    if(!video)return
    video.onplaying=video.ontimeupdate=video.onerror=null
    video.pause()
    video.remove()
    video.removeAttribute('src')
    video.load()
  }
  function syncVideo(){
    if(!allowVideo)return
    if(!activeFilm() || motion.matches || progress.playState!=='running'){
      clip?.pause()
      return
    }
    if(!clip){
      clip=upcoming?.dataset.film===activeFilm()?upcoming:newFilm(current)
      if(upcoming!==clip)release(upcoming)
      upcoming=null
      const video=clip
      video.onplaying=()=>{
        if(clip!==video)return
        video.classList.replace('poster','show')
        // End the slide while the outgoing film still has time to dissolve.
        const end=video.duration/video.playbackRate*1000-fadeMs-100
        if(Number.isFinite(end)&&end>0){
          progress.playbackRate=duration/end
          progress.currentTime=Math.min(duration,video.currentTime/video.playbackRate*1000*progress.playbackRate)
        }
      }
      video.ontimeupdate=()=>{
        if(clip!==video || video.paused || upcoming || !visible || document.hidden)return
        if((video.duration-video.currentTime)/video.playbackRate<3.1){
          upcoming=newFilm((current+1)%dots.length)
          upcoming.preload='auto'
          upcoming.src=upcoming.dataset.src
        }
      }
      video.onerror=()=>video.classList.remove('show','poster')
      scene.after(video)
    }
    if(!ready)return
    const video=clip
    if(!video.hasAttribute('src'))video.src=video.dataset.src
    if(!video.ended && video.paused)video.play().catch(()=>video.classList.remove('show','poster'))
  }
  if(allowVideo){
    const deferVideo=()=>setTimeout(()=>{ready=true;syncVideo()},0)
    if(document.readyState==='complete')deferVideo()
    else window.addEventListener('load',deferVideo,{once:true})
  }
  const zoom=motion.matches ? null : $('img',scene).animate(
    [{transform:'scale(1)'},{transform:'scale(1.18)'}],{duration,fill:'both',easing:'cubic-bezier(.22,.38,.55,.88)'})
  zoom?.cancel()
  function syncZoom(){
    if(!zoom)return
    if((allowVideo && activeFilm()) || motion.matches){zoom.cancel();return}
    if(progress.playState==='running')zoom.play()
    else zoom.pause()
  }
  function schedule(){
    rotation.setAttribute('aria-label',translate(playing?'Pause slideshow':'Play slideshow'))
    hero.classList.toggle('paused',!playing)
    if(!playing || document.hidden || !visible || document.querySelector('dialog[open]'))progress.pause()
    else progress.play()
    syncZoom()
    syncVideo()
  }
  progress.onfinish=()=>{if(playing)showSlide(current+1)}
  all('dialog').forEach(dialog=>dialog.addEventListener('close',schedule))
  function stop(){
    playing=false
    schedule()
  }
  rotation.onclick=()=>{playing=!playing;schedule()}
  hero.addEventListener('focusin',e=>{if(e.target!==rotation && !e.target.closest('[data-step],[data-slide]'))stop()})
  motion.addEventListener('change',stop)
  document.addEventListener('visibilitychange',schedule)
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    schedule()
  }).observe(hero)
  let change=0
  async function showSlide(index){
    const next=(index+dots.length)%dots.length
    const seq=++change
    const chosen=dots[next]
    const {photo,id,place}=chosen.dataset
    const version=films[id] ? "?v=2" : ""
    const picture=scene.lastElementChild.cloneNode(true)
    $('source',picture).srcset=`assets/photos/${photo}-small.webp${version}`
    const image=$('img',picture)
    image.src=`assets/photos/${photo}.webp${version}`
    if(upcoming?.dataset.film!==films[id] || upcoming.readyState<2){
      try { await image.decode() } catch { /* Continue with the video if the poster fails. */ }
    }
    if(seq!==change)return
    current=next
    const outgoing=clip
    clip=null
    if(outgoing){
      outgoing.onplaying=outgoing.ontimeupdate=null
      outgoing.className='outgoing'
      if(!motion.matches){
        outgoing.animate([{opacity:1},{opacity:0}],{duration:fadeMs,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>release(outgoing)
      }else release(outgoing)
    }
    progress.playbackRate=1
    progress.currentTime=0
    if(zoom){
      zoom.cancel()
      zoom.effect.target=image
      syncZoom()
    }
    const previous=scene.lastElementChild
    scene.append(picture)
    schedule()
    if(!motion.matches && picture.animate){
      picture.animate([{opacity:0},{opacity:1}],{duration:750}).onfinish=()=>previous.remove()
      $('.scene-copy').animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:500})
    }else previous.remove()
    locationLink.href='#'+id
    locationLink.dataset.idea=id
    $('.location span').textContent=place
    $('h1 > span').textContent=chosen.dataset.line
    $('h1 .accent').textContent=chosen.dataset.accent
    $('.scene-copy p').textContent=chosen.dataset.copy
    $('.scene-nav b').textContent=String(current+1).padStart(2,'0')
    dots.forEach(dot=>dot.setAttribute('aria-pressed',chosen===dot))
  }
  schedule()
  function selectSlide(n){showSlide(n)}
  dots.forEach((el,n)=>el.addEventListener('click',()=>selectSlide(n)))
  all('[data-step]').forEach(btn=>btn.addEventListener('click',()=>selectSlide(current+Number(btn.dataset.step))))
  let touch
  $('.hero').addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true})
  $('.hero').addEventListener('touchend',e=>{
    if(!touch)return
    const dx=e.changedTouches[0].clientX-touch.clientX
    const dy=e.changedTouches[0].clientY-touch.clientY
    if(Math.abs(dx)>60 && Math.abs(dx)>2*Math.abs(dy))selectSlide(current-Math.sign(dx))
    touch=null
  },{passive:true})

  if(!motion.matches && 'IntersectionObserver' in window){
    const reveal=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        reveal.unobserve(target)
        if(!motion.matches)target.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:540,easing:'ease-out'})
      }
    })
    all('main h2').forEach(h=>reveal.observe(h))
  }
  const expand=$('#expand')
  const cards=$('#cards')
  function expandList(open){
    cards.classList.toggle('expanded',open)
    expand.setAttribute('aria-expanded',open)
    $('span',expand).textContent=translate(open?'Show fewer':'View all ideas')
  }
  expand.onclick=()=>expandList(!cards.classList.contains('expanded'))

  const saved=$('#saved')
  const planner=$('#planner')
  const storageKey='adventures.saved.v1'
  let selected=new Set()
  let persistent=true
  try{
    const ids=JSON.parse(localStorage.getItem(storageKey)||'[]')
    if(Array.isArray(ids))selected=new Set(ids.filter(getIdea))
  }catch{persistent=false}
  function syncSaved(){
    $('#count').textContent=selected.size
    $('#count').hidden=selected.size===0
    $('#saved-button').setAttribute('aria-label',`${translate('Saved activities')} (${selected.size})`)
    all('[data-save]').forEach(button=>{
      const id=button.dataset.save
      const on=selected.has(id)
      button.setAttribute('aria-pressed',on)
      button.setAttribute('aria-label',translate(on?'Remove from saved':'Save')+' '+getIdea(id).name)
    })
  }
  function drawList(){
    const list=$('#shortlist')
    list.replaceChildren()
    $('#saves-note').textContent=translate(selected.size?
      (persistent?'Saved on this browser. Choose an idea to plan your trip.':'Saved for this visit only. Your browser blocked local storage.'):
      'Tap the heart on an activity to keep it here while you plan.')
    for(const id of selected){
      const idea=getIdea(id)
      const row=document.createElement('div')
      row.className='saved-one'
      const button=$('#destinations [data-idea="'+id+'"]').cloneNode(true)
      const heart=$('#'+id+' .love').cloneNode(true)
      row.append(button,heart)
      list.append(row)
    }
  }
  syncSaved()
  function openDialog(dialog){
    const previous=$('dialog[open]')
    if(previous)previous.close()
    dialog.showModal()
    schedule()
    dialog.scrollTop=0
  }
  $('#saved-button').onclick=()=>{drawList();openDialog(saved)}
  $('#browse').onclick=()=>{saved.close();$('#activities').scrollIntoView()}
  all('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return
    const box=dialog.getBoundingClientRect()
    if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close()
  }))
  document.addEventListener('click',e=>{
    const target=e.target.closest('[data-idea],[data-save],[data-close],[data-plan],[data-example]')
    if(!target)return
    const d=target.dataset
    e.preventDefault()
    if('close' in d)target.closest('dialog').close()
    if(d.idea)openDialog($('#details-'+d.idea))
    if('save' in d){
      if(selected.has(d.save))selected.delete(d.save)
      else selected.add(d.save)
      try{localStorage.setItem(storageKey,JSON.stringify([...selected]))}catch{persistent=false}
      syncSaved()
      if(saved.open){
        drawList()
        ;($('#shortlist button')||$('#browse')).focus()
      }
    }
    if('plan' in d)showPlan(d.plan)
    if('example' in d)showPlan('surfing',true)
  })

  const form=$('#builder')
  const f=form.elements
  let record
  let last=ideas[0]
  function setActivity(id) {
    const idea=getIdea(id)
    if(!idea)return
    if(!f.place.value.trim()||f.place.value===last.place)f.place.value=idea.place
    f.activity.value=id
    last=idea
  }
  f.activity.onchange=()=>setActivity(f.activity.value)
  function edit(){
    form.hidden=false
    $('#result').hidden=true
    planner.scrollTop=0
    $('#copy-state').textContent=''
  }
  function showPlan(id,fromExample=false){
    if(id)setActivity(id)
    if(id)f.place.value=last.place
    if(fromExample){
      f.adults.value=example.adults
      f.language.value=example.language
      f.ages.value=example.children_ages.join(', ')
      f.level.value=example.level
      f.start.value=example.date_from
      f.end.value=example.date_to
    }
    validate()
    edit()
    openDialog(planner)
  }
  function validate(){
    const ages=f.ages.value.trim()
    const children=ages?ages.split(/[,;،]/).map(a=>a.trim()):[]
    f.ages.setCustomValidity(children.every(a=>/^(?:\d|1[0-7])$/.test(a))?'':translate('Enter ages from 0 to 17 separated by commas, such as 8, 12.'))
    f.end.setCustomValidity(f.start.value&&f.end.value&&f.start.valueAsNumber>f.end.valueAsNumber?translate('Please choose an end date on or after the start.'):'')
    return children.map(Number)
  }
  form.addEventListener('input',validate)
  $('#edit').onclick=()=>{edit();f.activity.focus()}
  form.onsubmit=e=>{
    e.preventDefault()
    const children=validate()
    if(!form.reportValidity())return
    const idea=getIdea(f.activity.value)
    const start=f.start.value
    const end=f.end.value
    const destination=f.place.value.trim()
    const adults=Number(f.adults.value)
    const questions=[...idea.questions,...data.general_questions]
    record={
      purpose:'planning_only',activity:idea.name,destination,date_from:start||null,date_to:end||null,
      adults,children_ages:children,level:f.level.value,language:f.language.value.trim(),
      questions,availability:'unknown',booking_status:'not_requested',
      source:destination===idea.place?(idea.guide||idea.url):data.url
    }
    const dates=start&&end?(end===start?start:`${start} to ${end}`):start?`from ${start}`:end?`by ${end}`:'flexible'
    const group=`${adults} adult${adults===1?'':'s'}`+(children.length?` and ${children.length} ${children.length===1?'child':'children'} aged ${children.join(', ')}`:'')
    const brief=[
      `Help me compare ${idea.name.toLowerCase()} options in ${destination} for ${group}.`,
      `Dates — ${dates}. Experience — ${record.level}. Preferred guide language — ${record.language}.`,
      '',
      'Use current provider sources and include links. List what is known and what I still need to ask the provider.',
      ...questions.map(q=>'• '+q),
      '',
      'Availability is unknown. Please do not contact providers, reserve places or make payments.'
    ].join('\n')
    const local=arr=>arr[languageIndex-1]
    $('#brief').value=languageIndex ? [
      local(['Сравни варианты занятий','Vergleiche Angebote','قارن الخيارات'])+' — '+idea.name+' · '+destination,
      [start,end].filter(Boolean).join(' → '),
      translate('Adults')+' — '+adults,
      children.length?translate('Kids’ ages')+' — '+children.join(', '):'',
      translate('Experience')+' — '+record.level,
      translate('Guide language')+' — '+record.language,
      ...idea.questions.map(q=>'• '+q),
      local(['Уточни цены, даты и условия отмены. Приведи ссылки на источники. Ничего не бронируй и не отправляй.', 'Prüfe Preise, Termine und Stornobedingungen mit Quellen. Nichts buchen oder versenden.', 'تحقق من الأسعار والتواريخ وشروط الإلغاء مع روابط المصادر. لا تحجز ولا ترسل شيئًا.'])
    ].filter(Boolean).join('\n') : brief
    form.hidden=true
    $('#result').hidden=false
    planner.scrollTop=0
    $('#copy').focus({preventScroll:true})
  }
  $('#copy').onclick=async()=>{
    const field=$('#brief')
    let copied=false
    try{await navigator.clipboard.writeText(field.value);copied=true}
    catch{
      field.focus();field.select()
      try{copied=document.execCommand('copy')}catch{}
    }
    $('#copy-state').textContent=copied?translate('Copied. Paste into your AI assistant.'):translate('Select the text above and copy it manually.')
  }
  $('#download').onclick=()=>{
    const file=new Blob([$('#brief').value],{type:'text/plain;charset=utf-8'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download='adventure-brief.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  function handleFragment(){
    const id=location.hash.slice(1).replace(/^details-/,'')
    if(id==='plan-surfing'||id==='example'){
      showPlan('surfing',id==='example')
      history.replaceState(null,'',location.href.split('#')[0])
    }
    if(getIdea(id)){
      if(!$('#'+id).offsetWidth)expandList(true)
      $('#'+id).scrollIntoView({block:'center'})
      openDialog($('#details-'+id))
    }
  }
  window.addEventListener('hashchange',handleFragment)
  handleFragment()
}

// Separate the climatology from an opt-in, time-stamped point forecast.
// The only coordinates sent to MET are public map points. The calendar date is filtered locally.
if(document.querySelector('[data-sea]')){
  const forecasts=new Map()
  const lang=document.documentElement.lang
  const getWind=async url=>{
    const old=forecasts.get(url)
    if(old && old.until>Date.now())return old.pending
    const slot={until:Date.now()+60000}
    slot.pending=(async()=>{
      const controller=new AbortController()
      const timer=setTimeout(()=>controller.abort(),12000)
      try{
        const response=await fetch(url,{credentials:'omit',referrerPolicy:'origin',signal:controller.signal})
        if(!response.ok)throw Error('Forecast unavailable')
        const {properties}=await response.json()
        const {updated_at,units}=properties.meta
        if(units.wind_speed!=='m/s'||units.wind_from_direction!=='degrees'||!Number.isFinite(Date.parse(updated_at)))throw Error('Unexpected units')
        slot.until=Date.parse(response.headers.get('expires'))||Date.now()+3600000
        return properties
      } finally {clearTimeout(timer)}
    })()
    forecasts.set(url,slot)
    return slot.pending
  }
  for(const panel of all('[data-sea]')){
    const {api,zone,wait,error,updated,emptyDay,unit}=panel.dataset
    const month=$('[data-month]',panel),day=$('input',panel),button=$('button',panel),out=$('output',panel)
    const iso=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
    const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    const today=()=>iso.format(new Date())
    let seq=0
    const setMonth=value=>{
      if(!month)return
      month.value=String(value)
      for(const row of all('[data-m]',panel))row.hidden=row.dataset.m!==month.value
    }
    function clear(){
      seq++
      out.textContent=''
      button.disabled=false
    }
    day.min=day.value=today()
    setMonth(Number(day.value.slice(5,7)))
    if(month)month.addEventListener('change',()=>{
      clear()
      setMonth(month.value)
      if(Number(day.value.slice(5,7))!==Number(month.value))day.value=''
    })
    day.addEventListener('input',()=>{
      clear()
      if(day.value)setMonth(Number(day.value.slice(5,7)))
    })
    button.addEventListener('click',async()=>{
      day.min=today()
      if(!day.reportValidity())return
      const requested=day.value, current=++seq
      if(Date.parse(requested)-Date.parse(day.min)>10*86400000){out.textContent=emptyDay;return}
      button.disabled=true
      out.textContent=wait
      try{
        const {meta,timeseries}=await getWind(api)
        if(current!==seq)return
        const timestamp=new Date(meta.updated_at)
        if(Date.now()-timestamp.getTime()>24*3600000)throw Error('Stale forecast')
        const rows=[]
        for(const entry of timeseries){
          const time=new Date(entry.time)
          if(iso.format(time)!==requested || +time < Date.now()-3600000)continue
          const v=entry.data.instant.details
          const {wind_speed:s,wind_from_direction:d}=v
          if(!Number.isFinite(s)||s<0||!Number.isFinite(d)||d<0||d>360)continue
          rows.push([clock.format(time),Math.round(s*3.6),Math.round(d)%360])
        }
        if(!rows.length){out.textContent=emptyDay;return}
        const parts=rows.filter(([t],i)=>i===0||i===rows.length-1||Number(t.slice(0,2))%3===0||rows.length<=8)
        out.textContent=[requested+' · '+zone,...parts.map(([time,s,d])=>'\u2066'+time+'   ·   '+s+' '+unit+'   ·   '+d+'°\u2069'),updated+' '+timestamp.toLocaleString(lang,{timeZone:zone,dateStyle:'short',timeStyle:'short'})].join('\n')
      }catch{if(current===seq)out.textContent=error}
      finally{if(current===seq)button.disabled=false}
    })
    $('.wind-date',panel).hidden=false
  }
}
