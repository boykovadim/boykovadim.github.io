const $ = selector => document.querySelector(selector)
const profile=JSON.parse($('#prototype-leads').textContent)
const get=key=>({co:profile.name,city:profile.city,kind:profile.headline,intro:profile.intro})[key]
for (const [key,id] of Object.entries({co:'company',city:'city',kind:'headline',intro:'intro'})) {
  $('#'+id).textContent=get(key)
}
if(profile.name.length>14)$('#company').style.fontSize='15px'
document.title=profile.name+' — '+profile.headline
$('#project-focus').textContent=profile.focus
$('#project-detail').textContent=profile.focusText
$('#prototype-source').href=profile.src
const select = $('#service')
select.replaceChildren(...profile.services.map(([name])=>new Option(name)))
for(const [index,[name,description]] of profile.services.entries()){
  const card=document.createElement('div')
  card.className='service-card'
  card.style.setProperty('--order',index)
  const title=document.createElement('h3')
  const info=document.createElement('p')
  const button=document.createElement('button')
  const arrow=document.createElement('span')
  title.textContent=name
  info.textContent=description
  button.type='button'
  button.textContent='Запросить смету'
  button.setAttribute('aria-label', 'Запросить смету — '+name)
  arrow.textContent='↗'
  arrow.setAttribute('aria-hidden','true')
  button.append(arrow)
  button.onclick=()=>{
    select.value=name
    openQuote()
  }
  card.append(title,info,button)
  $('#services .grid').append(card)
}
const dialog=$('dialog'),phone=(get('phone')||'').replace(/[^0-9+]/g,'')
document.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>openQuote())
$('#close').onclick=()=>dialog.close()
$('#hint').textContent=phone?'Откроется SMS на номер '+phone+'. Перед отправкой вы сможете изменить текст.':'Демо без получателя. Скопируйте текст запроса для отправки подрядчику.'
if(phone)$('#send').textContent='Подготовить SMS'
$('form').onsubmit=async e=>{
 e.preventDefault()
 const msg='Здравствуйте! Прошу рассчитать стоимость. '+$('#service').value+', '+$('input[type=number]').value+' м². '+$('#city').textContent+'. '+[$('#client').value,$('#tel').value].filter(Boolean).join(', ')
 if(phone)location.href='sms:'+phone+'?body='+encodeURIComponent(msg)
 else{try{await navigator.clipboard.writeText(msg);$('#hint').textContent='Скопировано. '+msg}catch{$('#hint').textContent=msg}}
}


const set = $('.viewport .set')
const room = $('#room')
set.prepend(room)
const daylight=document.createElement('div')
daylight.className='daylight'
room.after(daylight)
for(const i of [9,8,7,6,5])set.insertBefore($('#unit'+i),$('#counter'))
const compare = $('.compare')
function split(){
  const fraction = $('.compare input').value
  compare.style.setProperty('--split',fraction+'%')
}
const slider=$('.compare input')
let portalTimer
function moveSplit(){
  split()
  if(reduced)return
  compare.classList.add('moving')
  clearTimeout(portalTimer)
  portalTimer=setTimeout(()=>compare.classList.remove('moving'),220)
}
slider.oninput=moveSplit
slider.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||event.buttons)return
  const box=slider.getBoundingClientRect()
  slider.value=100*(event.clientX-box.left)/box.width
  moveSplit()
})
const viewport=$('.viewport')
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const clamp=x=>Math.max(0,Math.min(x,1))
function smooth(x){
  const t=clamp(x)
  return t*t*(3-2*t)
}
const pieces=[]
function add(name,start,length,mode){
  pieces.push({el:$('#'+name),start,length,mode})
}
for(let i=0;i<10;i++){
  add('unit'+i,.09+Math.min(i,9-i)*.046,.15,'rise')
}
add('counter',.399,.085,'drop')
add('stone',.465,.11,'rise')
add('upper',.525,.132,'hang')
add('shelf',.49,.12,'rise')
add('garden',.575,.11,'rise')
add('fruit',.89,.09,'rise')
for(let i=0;i<3;i++) add('bulb'+i,.60+i*.027,.144,'pendant')
add('island',.7,.196,'rise')
add('tap',.875,.083,'rise')
const hero=$('.hero'),middle=$('.middle'),last=$('.last'),down=$('.down')
function caption(node,opacity,shift){
  node.style.opacity=opacity
  node.style.transform='translateY('+shift+'svh)'
  node.inert=opacity<.3
}
function display(progress){
  const p=reduced?(progress<.16?0:progress<.65?.51:1):progress
  for(const {el,start,length,mode} of pieces){
    const t=smooth((p-start)/length)
    el.style.visibility=t?'visible':'hidden'
    if(mode==='rise'){
      const travel=(1-t)*100
      el.style.transform='translate3d(0,'+travel+'%,0)'
      el.style.clipPath='inset(0 0 '+travel+'% 0)'
    }else if(mode==='drop'){
      el.style.transform='translateY('+(-80*(1-t))+'%)'
      el.style.opacity=Math.min(1,t*4)
    }else{
      el.style.transform='translateY('+((t-1)*(mode==='hang'?115:100))+'%)'
      el.style.clipPath='inset('+((1-t)*100)+'% 0 0)'
    }
  }
  $('.floor').style.opacity=smooth((p-.13)/.2)
  $('.rug').style.opacity=smooth((p-.73)/.14)
  const intro=smooth(p/.18)
  caption(hero,1-intro,-22*intro)
  down.style.opacity=1-intro
  down.inert=intro>.65
  const enter=smooth((p-.11)/.14)
  const leave=smooth((p-.46)/.17)
  caption(middle,enter-leave,(1-enter)*22-leave*23-6*p)
  const done=smooth((p-.74)/.22)
  caption(last,done,(1-done)*20)
}
let distance,position,target,request
function animate(){
  const delta=target-position
  position+=delta*.19
  if(Math.abs(delta)<.00012 || reduced) position=target
  display(position)
  request=position===target?0:requestAnimationFrame(animate)
}
function scrollScene(){
  target=clamp(scrollY/distance)
  if(!request)request=requestAnimationFrame(animate)
}
function resize(){
  distance=$('main').offsetHeight-viewport.offsetHeight
  position=clamp(scrollY/distance)
  scrollScene()
  split()
}
addEventListener('resize',resize)
addEventListener('scroll',scrollScene,{passive:true})
if(!reduced)addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse')viewport.style.setProperty('--light',30+e.clientX/innerWidth*40+'%')
})
resize()
const header=$('header')
const menu=$('#menu')
const form=$('form')
const inline=$('#inline')
inline.append(form)
const companyTitle=$('#hero-company')
companyTitle.textContent=$('#company').textContent
if(companyTitle.textContent.length>18)companyTitle.classList.add('long-name')
$('.end span').textContent=$('#company').textContent+' · '+$('#city').textContent
if(phone){
  $('#call').textContent=get('phone')
  $('#call').href='tel:'+phone
}else{
  $('#hint').textContent='Демо-заявка. Кнопка копирует текст запроса.'
}
function showMenu(open){
  header.classList.toggle('open',open)
  menu.setAttribute('aria-expanded',open)
  menu.textContent=open?'×':'☰'
}
menu.onclick=()=>showMenu(!header.classList.contains('open'))
document.addEventListener('click',e=>{
  if(!menu.contains(e.target))showMenu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')showMenu(false)
})
function openQuote(){
  dialog.append(form)
  dialog.showModal()
  select.focus({preventScroll:true})
}
dialog.onclose=()=>{if(!dialog.open)inline.append(form)}
dialog.onclick=e=>{
  if(e.target===dialog && !dialog.matches(':hover'))dialog.close()
}
if(profile.location){
  $('#where').hidden=false
  $('#location-nav').hidden=false
  $('#location-city').textContent=profile.city
  $('#location-name').textContent=profile.name
  $('#location-address').textContent=profile.location.address
  $('#location-route').href=profile.location.route
}
const links=[...document.querySelectorAll('nav a:not([hidden])')]
const items=document.querySelectorAll('article h2,li,footer>div')
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue
    entry.target.classList.remove('waiting')
    observer.unobserve(entry.target)

  }
},{rootMargin:'0px 0px -4% 0px'})
if(!reduced)items.forEach(el=>{
  el.classList.add('reveal','waiting')
  observer.observe(el)
})

const serviceCards=[...$('#services .grid').children]
if(!reduced){
  const cardsInView=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return
    serviceCards.forEach(card=>card.classList.add('service-enter'))
    cardsInView.disconnect()
  },{threshold:.24})
  cardsInView.observe($('#services .grid'))
}
const plan=$('.drawing canvas')
const pen=plan.getContext('2d')
function tracePlan(progress){
  pen.clearRect(0,0,860,600)
  pen.strokeStyle='#d7c3a2'
  pen.lineWidth=7
  const paths=[
    'M48 48H789V520H48V48 M375 48V215 M375 290V520 M375 350H465 M535 350H789 M610 350V520',
    'M48 350H220 M290 350H375 M235 350V520 M610 180H789 M610 48V105',
    'M55 60H177V107H55Z M64 144H151V301H64Z M165 169H242V268H165Z M296 87H363V220H296Z',
    'M395 65H590V221H395Z M442 66V221 M396 142H442 M629 67H766V126H629Z M409 379H579V495H409Z M647 383H752V490H647Z',
    'M47 17H789 M47 8V28 M789 8V28 M819 48V520 M807 48H831 M807 520H831'
  ]
  paths.forEach((path,index)=>{
    if(index>1)pen.lineWidth=2
    const fraction=smooth(clamp(progress*2.35-index*.33))
    const length=[2470,500,530,700,750][index]
    pen.globalAlpha=Math.min(1,fraction*8)
    pen.setLineDash(fraction===1?[]:[length,length])
    pen.lineDashOffset=length*(1-fraction)
    pen.stroke(new Path2D(path))
  })
}
if(reduced)tracePlan(1)
else {
  const firstView=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return
    firstView.disconnect()
    const start=performance.now()
    function drawPlan(now){
      const fraction=clamp((now-start)/2150)
      tracePlan(fraction)
      if(fraction<1)requestAnimationFrame(drawPlan)
    }
    requestAnimationFrame(drawPlan)
  },{threshold:.18})
  firstView.observe(plan)
}
let ticking=false
function pageMotion(){
  ticking=false
  header.classList.toggle('compact',$('main').getBoundingClientRect().bottom<=header.getBoundingClientRect().bottom)
  const height=innerHeight
  links.forEach(link=>{
    const rect=$(link.hash).getBoundingClientRect()
    link.classList.toggle('active',rect.top<height*.45 && rect.bottom>height*.45)
  })
  if(reduced)return
  const steps=$('ol').getBoundingClientRect()
  const linePosition=height*.68-steps.top-50
  const railHeight=$('#how li:last-child').offsetTop
  $('ol').style.setProperty('--rail-height',railHeight+'px')
  $('ol').style.setProperty('--rail',clamp(linePosition/railHeight))
  for(const step of document.querySelectorAll('#how li')){
    step.classList.toggle('passed',step.offsetTop<=linePosition)
  }
  const reveal=clamp((height-compare.getBoundingClientRect().top)/(height*.52))
  compare.style.setProperty('--cut',(1-smooth(reveal))*55+'%')
  const end=clamp((height-$('footer').getBoundingClientRect().top)/height)
  $('footer').style.setProperty('--glow',end*80+'%')
}
function onPageScroll(){
  if(!ticking)requestAnimationFrame(pageMotion)
  ticking=true
}
addEventListener('scroll',onPageScroll,{passive:true})
addEventListener('resize',onPageScroll)
pageMotion()
let x=.5,y=.5,lightFrame
function lightMotion(){
  x+=(goalX-x)*.095
  y+=(goalY-y)*.095
  set.style.setProperty('--lx',12+x*48+'%')
  set.style.setProperty('--ly',31+y*44+'%')
  set.style.setProperty('--drift',(x-.5)*41+'px')
  set.style.setProperty('--sx',(x-.5)*10.8+'px')
  set.style.setProperty('--sy',(y-.5)*7.56+'px')
  const distance=Math.abs(goalX-x)+Math.abs(goalY-y)
  lightFrame=distance>.001?requestAnimationFrame(lightMotion):0
}
let goalX=.5,goalY=.5
if(!reduced)addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||scrollY>distance)return
  goalX=event.clientX/innerWidth
  goalY=event.clientY/innerHeight
  if(!lightFrame)lightFrame=requestAnimationFrame(lightMotion)
})
function fitCompany(){
  companyTitle.style.fontSize=''
  const bounds=Math.min(innerHeight*.27,innerWidth*.47)
  let size=parseFloat(getComputedStyle(companyTitle).fontSize)
  while(size>25 && (companyTitle.offsetHeight>bounds || companyTitle.scrollWidth>companyTitle.clientWidth+1)){
    size-=2
    companyTitle.style.fontSize=size+'px'
  }
}
if(profile.location)initLocationMap(profile.location)

function initLocationMap(place){
  const wrap=$('#mapwrap')
  const status=$('#map-status')
  const cdn='https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/'
  const center=place.coordinates
  let map, pin, ready=false, visible=false, flown=false, stopped=false, frame=0
  let deadline

  function mapUnavailable(){
    if(ready)return
    status.textContent='3D-карта недоступна. Маршрут можно открыть в 2ГИС.'
  }

  function rotate(){
    if(!visible||stopped||reduced||frame)return
    const orbit=()=>{
      frame=0
      if(!visible||stopped||document.hidden)return
      map.setBearing(map.getBearing()+0.04)
      frame=requestAnimationFrame(orbit)
    }
    frame=requestAnimationFrame(orbit)
  }

  function revealPin(){
    pin.classList.add('on')
    rotate()
  }

  function fly(){
    if(!ready||!visible||flown)return
    flown=true
    const camera={center,zoom:16.4,pitch:58,bearing:-28}
    if(reduced){
      map.jumpTo(camera)
      revealPin()
      return
    }
    map.once('moveend',revealPin)
    map.flyTo({...camera,duration:5200,curve:1.5,essential:true,easing:t=>1-Math.pow(1-t,3)})
  }

  function buildMap(){
    try{
      const maplibre=window.maplibregl
      map=new maplibre.Map({
        container:'location-map',
        style:'https://tiles.openfreemap.org/styles/positron',
        center,zoom:3.2,pitch:0,bearing:0,attributionControl:{compact:true},fadeDuration:0
      })
      map.scrollZoom.disable()
      map.touchZoomRotate.disableRotation()
      map.addControl(new maplibre.NavigationControl(),'top-right')
      pin=document.createElement('div')
      pin.className='place-pin'
      pin.innerHTML='<b></b><i></i><span>Мы здесь</span>'
      pin.setAttribute('aria-hidden','true')
      new maplibre.Marker({element:pin,anchor:'center'}).setLngLat(center).addTo(map)
      map.once('load',()=>{
        const style=map.getStyle()
        for(const layer of style.layers){
          if(layer.type==='symbol'&&layer.layout?.['text-field']){
            map.setLayoutProperty(layer.id,'text-field',['coalesce',['get','name:ru'],['get','name_int'],['get','name']])
          }
          if(layer.type==='background')map.setPaintProperty(layer.id,'background-color','#f2ede2')
          if(layer.type==='fill'&&/water/.test(layer.id))map.setPaintProperty(layer.id,'fill-color','#c7d8d9')
          if(layer.type==='fill'&&/park|landcover|wood|grass/.test(layer.id))map.setPaintProperty(layer.id,'fill-color','#dce3d2')
        }
        const firstLabel=style.layers.find(layer=>layer.type==='symbol')?.id
        const building=style.layers.find(layer=>layer['source-layer']==='building')
        const vector=building?.source||Object.keys(style.sources).find(key=>style.sources[key].type==='vector')
        if(vector)map.addLayer({
          id:'place-buildings',type:'fill-extrusion',source:vector,'source-layer':'building',minzoom:13.5,
          paint:{
            'fill-extrusion-color':'#f8efe0',
            'fill-extrusion-height':['coalesce',['get','render_height'],12],
            'fill-extrusion-base':['coalesce',['get','render_min_height'],0],
            'fill-extrusion-opacity':.92
          }
        },firstLabel)
        ready=true
        clearTimeout(deadline)
        status.hidden=true
        fly()
      })
    }catch{
      clearTimeout(deadline)
      mapUnavailable()
    }
  }

  function loadMap(){
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href=cdn+'maplibre-gl.css'
    document.head.append(css)
    const script=document.createElement('script')
    script.src=cdn+'maplibre-gl.js'
    script.onload=buildMap
    script.onerror=()=>{
      clearTimeout(deadline)
      mapUnavailable()
    }
    deadline=setTimeout(mapUnavailable,16000)
    document.head.append(script)
  }

  const loadObserver=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return
    loadObserver.disconnect()
    loadMap()
  },{rootMargin:'850px'})
  loadObserver.observe(wrap)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(!visible)return
    fly()
    if(pin?.classList.contains('on'))rotate()
  },{threshold:.45}).observe(wrap)
  for(const type of ['pointerdown','keydown'])wrap.addEventListener(type,()=>{stopped=true})
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&pin?.classList.contains('on'))rotate()
  })
}

document.fonts.ready.then(fitCompany)
addEventListener('resize',fitCompany)

