'use strict'
const $ = (s, root=document) => root.querySelector(s)
const all = (s,root=document) => Array.from(root.querySelectorAll(s))
document.documentElement.classList.add('js')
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
  const refresh=()=>{
    let n=0
    for(const row of rows){
      row.hidden=filters.some(f=>f.value && row.dataset[f.dataset.filter]!==f.value)
      if(!row.hidden)n++
    }
    $('[data-total]').textContent=n
    $('[data-empty]').hidden=n!==0
  }
  function applyHash(){
    const anchor=location.hash.slice(1)
    if(anchor.startsWith('type-')||rows.some(r=>r.id && r.id===anchor)){
      filters[0].value=''
      filters[1].value=anchor.startsWith('type-')?anchor.slice(5):''
      refresh()
      if(!anchor.startsWith('type-')) document.getElementById(anchor).scrollIntoView()
    }
  }
  function change(){
    if(location.hash.startsWith('#type-')||rows.some(r=>r.id && '#'+r.id===location.hash))
      history.replaceState(null,'',location.href.split('#')[0]+'#directory')
    refresh()
  }
  box.hidden=false
  box.addEventListener('change',change)
  $('[data-reset]').onclick=()=>{for(const f of filters)f.value='';change()}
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
  const getIdea=id=>ideas.find(a=>a.id===id)
  const dots=all('[data-slide]')
  const scene=$('.landscape')
  const locationLink=$('.location a')
  let current=0
  let change=0
  async function showSlide(index){
    current=(index+dots.length)%dots.length
    const seq=++change
    const chosen=dots[current]
    const {photo,id,place}=chosen.dataset
    const picture=$('picture',scene).cloneNode(true)
    $('source',picture).srcset=`assets/photos/${photo}-small.webp`
    const image=$('img',picture)
    image.src=`assets/photos/${photo}.webp`
    try { await image.decode() } catch { if(!image.naturalWidth)return }
    if(seq!==change)return
    scene.replaceChildren(picture)
    locationLink.href='#'+id
    locationLink.dataset.idea=id
    $('span',locationLink).textContent=place
    dots.forEach(dot=>dot.setAttribute('aria-pressed',chosen===dot))
  }
  dots.forEach((el,n)=>el.addEventListener('click',()=>showSlide(n)))
  all('[data-step]').forEach(btn=>btn.addEventListener('click',()=>showSlide(current+Number(btn.dataset.step))))
  let touch
  $('.hero').addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true})
  $('.hero').addEventListener('touchend',e=>{
    if(!touch)return
    const dx=e.changedTouches[0].clientX-touch.clientX
    const dy=e.changedTouches[0].clientY-touch.clientY
    if(Math.abs(dx)>60 && Math.abs(dx)>2*Math.abs(dy))showSlide(current-Math.sign(dx))
    touch=null
  },{passive:true})

  const expand=$('#expand')
  const cards=$('#cards')
  function expandList(open){
    cards.classList.toggle('expanded',open)
    expand.setAttribute('aria-expanded',open)
    $('span',expand).textContent=open?'Show fewer':'View all activities'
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
    $('#saved-button').setAttribute('aria-label',`Saved activities (${selected.size})`)
    all('[data-save]').forEach(button=>{
      const id=button.dataset.save
      const on=selected.has(id)
      button.setAttribute('aria-pressed',on)
      button.setAttribute('aria-label',on?`Remove ${getIdea(id).name} from saved`:`Save ${getIdea(id).name}`)
    })
  }
  function drawList(){
    const list=$('#shortlist')
    list.replaceChildren()
    $('#saves-note').textContent=selected.size?
      (persistent?'Saved on this browser. Choose an idea to plan your trip.':'Saved for this visit only. Your browser blocked local storage.'):
      'Tap the heart on an activity to keep it here while you plan.'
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
    const children=ages?ages.split(/[,;]/).map(a=>a.trim()):[]
    f.ages.setCustomValidity(children.every(a=>/^(?:\d|1[0-7])$/.test(a))?'':'Enter ages from 0 to 17 separated by commas, such as 8, 12.')
    f.end.setCustomValidity(f.start.value&&f.end.value&&f.start.valueAsNumber>f.end.valueAsNumber?'Please choose an end date on or after the start.':'')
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
    $('#brief').value=brief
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
    $('#copy-state').textContent=copied?'Copied. Paste into your AI assistant.':'Select the text above and copy it manually.'
  }
  $('#download').onclick=()=>{
    const file=new Blob([JSON.stringify(record,null,2)],{type:'application/json'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download='adventure-brief.json'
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
