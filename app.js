'use strict'
const $=s=>document.querySelector(s)
const stage=$('#stage'),home=$('#home'),gallery=$('#gallery'),detail=$('#detail'),bio=$('#bio')
const pointer=$('#pointer'), header=$('header')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const pad=n=>String(n).padStart(2,'0')
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const out=x=>1-(1-clamp(x))**4
const images={type:lettering()}
const count=projects.length
const state={light:false,color:0,now:0,dots:[]}
let W,H,tall,draw,field,stamp
let ready=0,started,last,tickId
let galleryGoal=0,progress=0,position=0,destination=0,speed=0,caption=-1
let selected=-1,detailGoal=0,zoom=0,changeStart=0
let forceColor=false,hover=-1,cards=[],drag=null,moved=false
const mouse={x:0,y:0,inside:false,dx:0,dy:0}
let historyPoints=[],touched=false
window.addEventListener("pointerdown",()=>{touched=true;historyPoints=[]},{once:true,capture:true})
const enlargement=new Float32Array(count)
const targets=projects.map(({title},i)=>{
  const el=document.createElement('button')
  el.setAttribute('aria-label','Открыть проект «'+title+'»')
  el.onfocus=()=>wake()
  el.onclick=()=>showProject(i)
  $('#targets').append(el)
  return el
})
function resize(){
  W=state.w=stage.clientWidth
  H=state.h=stage.clientHeight
  tall=W<=H
  const ratio=Math.min(devicePixelRatio,1.45,Math.sqrt(1650000/(W*H)))
  stage.width=Math.round(W*ratio);stage.height=Math.round(H*ratio)
  field=surface(Math.ceil(W*.34),Math.ceil(H*.34))
  state.trail=field.canvas
  stamp=surface(160,160)
  const gradient=stamp.createRadialGradient(80,80,0,80,80,80)
  gradient.addColorStop(0,'white');gradient.addColorStop(1,'black')
  stamp.fillStyle=gradient;stamp.fillRect(0,0,160,160)
  images.orbit=orbit(stage.width,stage.height,state.light)
  historyPoints=[]
  updatePreview()
  wake()
}
function enter(nodes,delay=0,step=60,dir=1){
  if(reduced)return
  Array.from(nodes).forEach((el,i)=>{
    el.getAnimations().forEach(anim=>anim.cancel())
    el.animate([{opacity:0,translate:'0 '+dir*110+'%',filter:'blur(6px)'},{opacity:1,translate:'0 0',filter:'blur(0)'}],
      {duration:660,easing:'cubic-bezier(.16,.78,.17,1)',delay:delay+i*step,fill:'backwards'})
  })
}
function heroText(delay){
  enter(document.querySelectorAll('.intro .clip>*,.explore,#reveal'),delay)
}
function setCaption(i){
  const dir=i>=caption?1:-1
  caption=i
  $('#name span').textContent=projects[i].title
  $('#kind').textContent=projects[i].kind
  $('#count').textContent=pad(i+1)+'  /  '+pad(count)
  enter(document.querySelectorAll('#caption .clip>*'),0,48,dir)
}
function go(n){
  if(detail.open||bio.open)return
  destination=clamp(n,0,count-1)
  const mode=+(n>=0)
  if(mode!==galleryGoal){
    galleryGoal=mode
    $('#work').firstChild.nodeValue=mode?'Главная':'Проекты'
    home.inert=!!mode
    gallery.inert=!mode
    if(!mode){
      forceColor=true
      $('#reveal').setAttribute('aria-checked','true')
      heroText(310)
    }
    else caption=-1
  }
  wake()
}
function step(dir){
  if(!galleryGoal && dir<0)return
  if(galleryGoal && destination===0 && dir<0){position+=count;go(count-1)}
  else if(galleryGoal && destination===count-1 && dir>0){position-=count;go(0)}
  else go(galleryGoal?destination+dir:0)
}
function updatePreview(){
  const w=tall?Math.min(W*.9,H*.52):Math.min(W*(H<570?.525:.537),H*1.1)
  const h=w*930/1440
  const x=tall?W*.5:W*.313,y=tall?H*.295:H*.5
  Object.assign($('#preview').style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px'})
  state.preview={x,y,w,h};fitFrame()
}
function showProject(i){
  if(i<0 || bio.open || (selected!==-1&&!detail.open))return
  const changing=detail.open
  if(changing&&!detailGoal)return
  if(changing)changeStart=performance.now()
  const project=projects[i]
  selected=i;detailGoal=1
  $('#category').textContent=pad(i+1)+' / '+pad(count)+'  ·  '+project.kind
  $('#detail-title').textContent=project.title
  $('#detail-copy p').textContent=project.description
  $('#visit').href=project.url
  mount(project)
  if(!changing)detail.showModal()
  if(galleryGoal && changing)position=destination=i
  enter($('#detail-copy').children,changing?0:170,65)
  mouse.inside=false
  historyPoints=[]
  setHover(-1)
  wake()
}
function hideProject(){
  unmount()
  detailGoal=0
  changeStart=0
  if(reduced)detail.close()
  wake()
}
function neighbor(dir){
  showProject((selected+dir+count)%count)
}
function setHover(i){
  if(i!==hover){
    hover=i
    pointer.classList.toggle('active',i>=0)
    if(i>=0)$('#pointer span').textContent='Открыть '+projects[i].title
    stage.style.cursor=i>=0?'pointer':'default'
  }
  if(i>=0){
    const x=Math.min(mouse.x+18,W-pointer.offsetWidth-16)
    pointer.style.transform='translate3d('+x+'px,'+Math.max(10,mouse.y-42)+'px,0)'
  }
}
function hit(x,y){
  for(let i=cards.length-1;i>=0;i--){
    const card=cards[i]
    if(card.opacity<.4)continue
    const a=x-card.x,b=y-card.y,c=Math.cos(card.angle),s=Math.sin(card.angle)
    const u=(a*c+b*s)/card.w,v=(b*c-a*s)/card.h
    const scale=1-u*card.tilt-v*card.roll
    if(Math.max(Math.abs(u),Math.abs(v))<.5*scale)return card.index
  }
  return -1
}
function trail(now,dt){
  const auto=!touched&&tall&&!reduced&&!drag&&!galleryGoal&&!bio.open&&selected<0&&!mouse.inside
  if(auto){
    const elapsed=Math.max(0,now-started),t=(elapsed%4800)/2200
    if(t<1){
      const u=ease(t),a=u*Math.PI*2
      const routes=[[.04+.92*u,.52+.13*Math.sin(a)],[.5+.36*Math.sin(a),.49-.16*Math.cos(a)],[.96-.92*u,.54+.13*Math.cos(a*1.5)],[.5+.31*Math.sin(2*a),.5+.19*Math.sin(a)]]
      const [x,y]=routes[Math.floor(elapsed/4800)%routes.length]
      historyPoints.push({x:x*W,y:y*H,time:now})
    }
  }
  const tracking=mouse.inside && !bio.open && selected<0
  const easeRate=1-Math.exp(-dt/115)
  mouse.dx=mix(mouse.dx,tracking&&!reduced?mouse.x/W-.5:0,easeRate)
  mouse.dy=mix(mouse.dy,tracking&&!reduced?mouse.y/H-.5:0,easeRate)
  if(tracking){
    const prev=historyPoints.at(-1)
    if(prev && prev.x===mouse.x && prev.y===mouse.y)prev.time=now
    else historyPoints.push({x:mouse.x,y:mouse.y,time:now})
  }
  const life=reduced?1:progress>.7?260:510
  historyPoints=historyPoints.filter(p=>now-p.time<life)
  state.active=historyPoints.length>0
  if(!state.active && !state.dots.length)return
  field.globalCompositeOperation='source-over'
  field.fillStyle='black';field.fillRect(0,0,field.canvas.width,field.canvas.height)
  field.globalCompositeOperation='lighten'
  const radius=clamp(Math.min(W*.092,H*.149),51,250)
  const dots=state.dots=[]
  let lastDot
  for(const pt of historyPoints){
    const r=radius*(1-(now-pt.time)/life)**.82
    if(r<1)continue
    const from=lastDot||pt
    const dist=Math.hypot(pt.x-from.x,pt.y-from.y)
    const steps=dist>W*.65?1:Math.max(1,Math.ceil(dist/Math.max(3,r*.115)))
    for(let j=1;j<=steps;j++){
      const x=mix(from.x,pt.x,j/steps),y=mix(from.y,pt.y,j/steps),size=mix(from.r||r,r,j/steps)
      dots.push({x,y,r:size})
    }
    lastDot={...pt,r}
  }
  // Reverse traversal avoids overdrawing concentric stamps at rest.
  let previous
  for(let i=dots.length-1;i>=0;i--){
    const p=dots[i]
    if(previous && Math.hypot(previous.x-p.x,previous.y-p.y)<previous.r-p.r+1)continue
    previous=p
    const r=p.r*.68
    field.drawImage(stamp.canvas,p.x*.34-r,p.y*.34-r,2*r,2*r)
  }
}

// x, y, width, rotation, perspective, depth and transition arc.
const desktop=[
  [.391,.723,.154,-.086,-.04,5,.115],
  [.221,.626,.158,-.163,-.19,4,-.17],
  [.309,.476,.139,-.125,-.11,1,-.29],
  [.653,.72,.149,.09,.06,6,.21],
  [.792,.62,.152,.16,.24,3,-.14],
  [.696,.476,.135,.15,.18,2,-.26]
]
const mobile=[
  [.301,.659,.345,-.09,-.1,5,.14],
  [.119,.546,.28,-.19,-.21,3,-.14],
  [.16,.416,.245,-.11,-.11,1,-.29],
  [.712,.682,.33,.105,.1,6,.21],
  [.882,.555,.255,.16,.23,4,-.11],
  [.858,.429,.23,.14,.18,2,-.25]
]
let portraitRect,portraitMask
function onPortrait(x,y){
  if(!portraitRect)return false
  const {x:cx,y:cy,w,h}=portraitRect
  const u=Math.floor(((x-cx)/w+.5)*704),v=Math.floor(((y-cy)/h+.5)*640)
  return u>=0&&v>=0&&u<704&&v<640&&portraitMask[(v*704+u)*4+3]>90
}
function layout(now){
  const p=ease(progress),z=ease(zoom)
  const items=[]
  const dx=mouse.dx,dy=mouse.dy
  const enterPhoto=out((ready-.11)*1.42)
  const enterType=out(ready*1.65)
  const alpha=(1-ease(progress*1.26))*(1-z)
  const hPhoto=tall?Math.min(H*.735,W*1.22):Math.min(H*.862,W*.67)
  const photoY=tall?H*.233:H*.202
  if(alpha>.001){
    items.push({id:'orbit',kind:3,x:W*(.5+dx*.019),y:H*(.5+dy*.014),w:W*(1+p),h:H,
      opacity:alpha*enterPhoto,angle:-p*.4+(reduced?0:.026*Math.sin(now*.0005))})
    const typeHeight=tall?W*.173:Math.min(H*.244,W*.176)
    items.push({id:'type',kind:0,x:W*(.5-dx*.018),y:(tall?H*.201:H*.155)+typeHeight*.5+H*((1-enterType)*.13+p*.24-dy*.014),
      w:W*(tall?.92:.846),h:typeHeight,rise:1-enterType+p*.22,opacity:enterType*alpha})
    items.push({id:'portrait',kind:1,x:W*(.5+dx*.023),y:photoY+hPhoto/2+H*((1-enterPhoto)*.29+p*.28+dy*.016),
      w:hPhoto*1.1,h:hPhoto,opacity:enterPhoto*alpha})
  }
  if(!galleryGoal&&items.length)portraitRect=items.at(-1)
  const cardWidth=tall?W*.805:Math.min(W*.453,H*.89)
  
  const span=cardWidth*(tall?1.01:1.09)
  const poses=tall?mobile:desktop
  const gap=tall?0:clamp((H/W-.57)*.19,0,.063)
  const newCards=[]
  let chosen
  for(let i=0;i<count;i++){
    const delta=i-position
    const d=delta-count*Math.round(delta/count)
    const dist=Math.abs(d),side=clamp(d,-1,1)
    const spec=poses[i],featured=!!spec
    const [sx,sy,sw,angle,tilt,depth,arc]=spec||[d<0?-.2:1.2,.5,.1,.27,.22,0,0]
    const intro=out((ready-.18-.038*depth)*1.6)
    const transition=ease((progress-.019*(depth%4))/.94)
    const flight=Math.sin(transition*Math.PI)
    const hovered=i===hover && !reduced
    enlargement[i]=mix(enlargement[i],+hovered,.19)
    const enlarge=1+enlargement[i]*.046*(1-p)
    const shade=1-ease((dist-.015)*1.044)
    const bob=reduced?0:Math.sin(.0011*now+depth*1.94)*.006
    const orbitX=W*(sx+Math.sign(sx-.5)*gap+(depth-2)*dx*.014)
    const orbitY=H*(sy+bob+dy*.017*depth+(1-intro)*.37)
    let width=W*sw
    if(!tall)width=Math.min(width,H*.325)
    const spread=dist?side*span*(1-Math.pow(.86,dist))*.64:0
    const galleryX=W*.5+d*span-spread+dx*W*.011*(1-shade)
    const galleryY=H*(tall?.445:.491)+H*(dy*.011*(1-shade)+side*.018*Math.sin(d*8)+speed*.085*side)
    const galleryW=cardWidth*(.83+.17*shade)
    let card={
      id:projects[i].id,index:i,kind:2,
      x:mix(orbitX,galleryX,transition)+flight*W*(sx-.5)*(i===1?.42:1.24),
      y:mix(orbitY,galleryY,transition)+flight*H*arc,
      w:mix(width*(.63+.37*intro),galleryW,transition)*enlarge,
      h:mix(width*(tall?.715:.74)*(.63+.37*intro),galleryW*930/1440,transition)*enlarge,
      angle:mix(angle+(1-intro)*.57+dx*.048,side*.055+speed*.12,transition)+flight*(arc*1.49-.115),
      tilt:mix(tilt,-side*.155,transition)+flight*(sx-.5)*.68,
      roll:mix(.065,0,transition)+flight*.18+speed*.057,
      warp:transition*.82*(1-shade),velocity:speed*.41,
      focus:shade*ease((progress-.26)*1.55),
      opacity:featured?intro:ease((progress-.58)*2.5),
      depth:mix(depth,9-dist*2,transition)
    }
    if(i===selected){
      chosen=card
      const target=state.preview
      if(!featured && galleryGoal===0){
        Object.assign(card,{x:W*.5,y:H*.55,w:W*.22,h:W*.14,opacity:z})
      }
      for(const key of ['x','y','w','h','angle','tilt','roll','warp','velocity']){
        card[key]=mix(card[key],target[key]||0,z)
      }
      card.focus=mix(card.focus,1,ease(zoom*1.6))
      card.opacity=mix(card.opacity,1,z)
      card.shine=zoom*3-.8
      const flip=reduced?1:out((now-changeStart)/540)
      if(changeStart){
        card.x+=W*(1-flip)*.08;card.angle+=(1-flip)*.08;card.opacity*=flip
      }
    }else{
      card.opacity*=1-z
      if(card.x+card.w<0 || card.x-card.w>W || card.opacity<.002)continue
      newCards.push(card)
    }
  }
  newCards.sort((a,b)=>a.depth-b.depth)
  if(chosen)newCards.push(chosen)
  cards=newCards
  for(let i=0;i<count;i++){
    const target=targets[i], c=cards.find(o=>o.index===i)
    const hide=!c || selected!==-1 || (galleryGoal?i!==Math.round(position):i>=6)
    if(target.hidden!==hide)target.hidden=hide
    if(!target.hidden && target===document.activeElement)
      Object.assign(target.style,{left:c.x-c.w/2+'px',top:c.y-c.h/2+'px',width:c.w+'px',height:c.h+'px'})
  }
  chooseClip(now)
  draw(items.concat(cards.filter(c=>!c.live)),state)
  if(!galleryGoal&&selected<0)paintButton(now)
  home.style.opacity=(1-ease(progress*2.4))*(1-z)
  home.style.translate='0 '+(p*65+z*45)+'px'
  gallery.style.opacity=ease((progress-.43)*2.35)*(1-z)
  gallery.style.translate='0 '+((1-p)*30+z*45)+'px'
  const current=(Math.round(position)+count)%count
  if(progress>.44 && caption!==current)setCaption(current)
  header.style.opacity=1-z
  header.style.translate='0 '+(-z*47)+'px'
  if(detail.open){
    const opacity=detailGoal?ease(zoom*2.4):ease((zoom-.52)*2.1)
    $('#detail-copy').style.opacity=opacity
    $('#detail-copy').style.translate='0 '+(1-opacity)*22+'px'
    $('#detail .dismiss').style.opacity=opacity
  }
}
function wake(){
  if(draw&&!tickId)tickId=requestAnimationFrame(frame)
}
function frame(now){
  tickId=0
  const idle=ready===1&&progress===galleryGoal&&position===destination&&zoom===detailGoal&&!drag&&now-lastInput>620
  if(idle&&now-last<32){wake();return}
  const dt=clamp(now-(last||now-16),1,110)
  last=state.now=now
  ready=reduced?1:clamp((now-started)/1350)
  progress=reduced?galleryGoal:clamp(progress+(galleryGoal?dt:-dt)/940)
  zoom=reduced?detailGoal:clamp(zoom+(detailGoal?dt:-dt)/540)
  if(!zoom && !detailGoal){
    selected=-1
    if(detail.open)detail.close()
  }
  const old=position
  const follow=1-Math.exp(-dt/144)
  position=mix(position,destination,reduced?1:follow)
  if(Math.abs(destination-position)<.0004)position=destination
  speed=reduced?0:clamp((position-old)*112/dt,-1,1)
  state.color=mix(state.color,+(forceColor&&!galleryGoal),reduced?1:1-Math.exp(-dt/107))
  trail(now,dt)
  layout(now)
  if(mouse.inside&&!drag&&selected<0)setHover(hit(mouse.x,mouse.y))
  const moving=progress!==galleryGoal||position!==destination||zoom!==detailGoal||now-changeStart<670||ready<1
  const unsettled=state.active||Math.abs(mouse.dx)+Math.abs(mouse.dy)>.001||Math.abs(state.color-+(forceColor&&!galleryGoal))>.001
  if(moving||unsettled||(!reduced&&!galleryGoal&&selected<0&&!bio.open))wake()
}

$('#brand').onclick=()=>go(-1)
$('#work').onclick=()=>go(galleryGoal?-1:0)
function openFeed(e){
  if(!reduced&&(tall||e.pointerType==='touch')){
    const button=$('.explore'),r=button.getBoundingClientRect()
    const x=e.clientX||r.left+r.width/2,y=e.clientY||r.top+r.height/2
    historyPoints.push({x,y,time:performance.now()})
    button.animate([{translate:'0 0',scale:1},{translate:(x-r.left-r.width/2)+'px '+(y-r.top-r.height/2)+'px',scale:.25,opacity:0,boxShadow:'0 0 60px 30px #c4deff'}],{duration:320,easing:'ease-in'})
  }
  go(0)
}
$('.explore').onclick=openFeed
$('#about').onclick=()=>{
  bio.showModal()
  enter($('#bio>div').children,0)
}
$('#bio .dismiss').onclick=()=>bio.close()
bio.addEventListener('close',wake)
bio.onclick=e=>{
  const box=bio.getBoundingClientRect()
  if(e.target===bio && (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))bio.close()
}
$('#see').onclick=()=>{bio.close();go(0)}
$('#theme').onclick=e=>{
  state.light=!state.light
  document.documentElement.classList.toggle('light',state.light)
  e.currentTarget.setAttribute('aria-pressed',state.light)
  images.orbit=orbit(stage.width,stage.height,state.light)
  if(!reduced)$('main').animate([{opacity:.55},{opacity:1}],{duration:410})
  wake()
}
$('#reveal').onclick=e=>{
  forceColor=!forceColor
  e.currentTarget.setAttribute('aria-checked',forceColor)
  wake()
}
$('#prev').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
$('#name').onclick=()=>showProject(caption)
$('#detail .dismiss').onclick=hideProject
detail.oncancel=e=>{e.preventDefault();hideProject()}
detail.onclick=e=>{if(e.target===detail)hideProject()}
$('#more').onclick=()=>neighbor(1)
document.addEventListener('keydown',e=>{
  if(bio.open||e.ctrlKey||e.altKey||e.metaKey)return
  const dir=['ArrowDown','ArrowRight','PageDown'].includes(e.key)?1:
    ['ArrowUp','ArrowLeft','PageUp'].includes(e.key)?-1:0
  if(dir){
    e.preventDefault()
    if(!e.repeat||!detail.open)detail.open?neighbor(dir):step(dir)
  }else if(!detail.open){
    if(e.key==='Escape'||e.key==='Home')go(-1)
    if(e.key==='End')go(count-1)
    if(e.key==='Enter'&&galleryGoal&&[document.body,stage].includes(document.activeElement))showProject(destination)
  }
})
let lastInput=0,previousMagnitude=0
let wheelTime=-1000,lastStep=-1000,wheelSum=0,wheelDirection=0,locked=false
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||bio.open||detail.open)return
  e.preventDefault()
  const now=performance.now()
  const delta=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode===1?22:e.deltaMode===2?H:1)
  const sign=Math.sign(delta),magnitude=Math.abs(delta)
  if(!sign)return
  const gap=now-wheelTime,elapsed=now-lastStep
  const fresh=gap>105||sign!==wheelDirection
  const impulse=magnitude>=12&&magnitude>previousMagnitude*1.6
  const repeated=elapsed>460&&(magnitude>=35||gap>40&&magnitude>=5)
  if(fresh||elapsed>330&&impulse||repeated){locked=false;wheelSum=0}
  previousMagnitude=magnitude
  wheelTime=lastInput=now;wheelDirection=sign
  if(locked||elapsed<245||!galleryGoal&&sign<0)return
  wheelSum+=delta
  if(Math.abs(wheelSum)<(e.deltaMode?18:32))return
  locked=true;lastStep=now
  step(sign)
},{passive:false})
function point(e){
  lastInput=performance.now()
  mouse.x=e.clientX;mouse.y=e.clientY;mouse.inside=true
  wake()
}
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return
  point(e)
  drag={x:e.clientX,y:e.clientY,base:galleryGoal?destination:-1,id:e.pointerId}
  moved=false
  stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove',e=>{
  if(!e.isPrimary)return
  point(e)
  if(!drag)return
  const dx=drag.x-e.clientX,dy=drag.y-e.clientY
  if(Math.hypot(dx,dy)>14)moved=true
  const distance=Math.abs(dx)>Math.abs(dy)?dx:dy
  if(!drag.used&&drag.base>=0&&Math.abs(distance)>Math.min(80,W*.16)){
    drag.used=true
    if(Math.abs(dx)>Math.abs(dy))step(Math.sign(dx))
    else go(-1)
  }
})
stage.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return
  drag=null
  if(e.pointerType!=='mouse')mouse.inside=false
  if(!moved){
    const i=hit(e.clientX,e.clientY)
    if(i>=0)showProject(i)
    else if(galleryGoal)go(-1)
    else if(onPortrait(e.clientX,e.clientY)||Math.abs(e.clientX-W/2)<Math.min(W*.16,H*.19)&&e.clientY>H*.27&&e.clientY<H*.93)openFeed(e)
  }
  wake()
})
function leave(){
  mouse.inside=false;setHover(-1);wake()
}
stage.onpointerleave=leave
stage.onpointercancel=()=>{drag=null;leave()}
window.addEventListener('blur',()=>{drag=null;leave()})
window.addEventListener('resize',resize)
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(tickId);tickId=0;draw=null})
stage.addEventListener('webglcontextrestored',()=>{draw=renderer(stage,images);wake()})
async function start(){
  resize()
  await Promise.all(Object.entries(textures).map(async([id,src])=>{
    const pic=new Image()
    pic.src=src
    await pic.decode()
    images[id]=id==='portrait'?portrait(pic):pic
  }))
  portraitMask=images.portrait.getContext("2d").getImageData(0,0,704,640).data
  draw=renderer(stage,images)
  started=performance.now()
  document.body.classList.add('ready')
  enter(header.children,10,80)
  heroText(420)
  if(location.hash==='#sites')go(0)
  wake()
}
let frameTimer
function fitFrame(){
  const frame=$('#preview iframe')
  if(!frame)return
  const {w,h}=state.preview
  const width=tall?820:1200
  frame.style.cssText='width:'+width+'px;height:'+Math.round(width*h/w)+'px;transform:scale('+w/width+')'
}
function unmount(){
  clearTimeout(frameTimer)
  $('#preview').style.opacity=0
  $('#preview').replaceChildren()
}
function mount(project){
  unmount()
  frameTimer=setTimeout(()=>{
    const frame=document.createElement('iframe')
    frame.title=project.title
    frame.onload=()=>{
      if(!frame.isConnected)return
      $('#preview').style.opacity=1
      try{frame.contentWindow.addEventListener('keydown',e=>{if(e.key==='Escape')hideProject()})}catch{}
    }
    frame.src=project.url
    $('#preview').append(frame)
    fitFrame()
  },reduced?0:460)
}

// Reuse one decoder. The gallery video is composited directly by the browser.
const player=document.createElement('video')
player.muted=true
player.loop=true
player.playsInline=true
player.id='film'
player.setAttribute('aria-hidden','true')
stage.before(player)
let activeId='',poster,stampTime=-1,painted=0,filmMode=false
function chooseClip(now){
  if(reduced||location.protocol==='file:')return
  const centered=galleryGoal&&progress===1&&Math.abs(position-destination)<.025
  const index=selected>=0||bio.open||document.hidden||drag?-1:
    centered?destination:!galleryGoal&&progress===0?(tall?Math.floor(Math.max(0,now-started)/5200)%6:hover):-1
  const id=projects[index]?.id||''
  if(id!==activeId||centered!==filmMode){
    if(activeId){images[activeId]=poster;player.pause()}
    player.style.transition='none'
    player.style.opacity=0
    activeId=id;filmMode=centered
    if(!id)return
    poster=images[id]
    stampTime=-1
    player.src='clips/'+id+'.mp4'
    player.play().catch(()=>{})
  }
  if(!id)return
  if(centered){
    const card=cards.find(c=>c.index===index)
    if(!card)return
    const {x,y,w,h}=card
    card.live=player.readyState>=2
    Object.assign(player.style,{left:x-w/2+'px',top:y-h/2+'px',width:w+'px',height:h+'px',transition:"none",opacity:player.readyState>=2?1:0})
  }else if(player.readyState>=2&&now-painted>=65&&stampTime!==player.currentTime){
    painted=now;stampTime=player.currentTime
    images[id]=player
    player.dirty=true
  }
}
player.onplaying=wake
document.addEventListener('visibilitychange',()=>{if(document.hidden){player.pause();chooseClip(performance.now())}else wake()})
const plasma=$('#plasma'),ink=plasma.getContext('2d')
let lastGlow=-100
function paintButton(now){
  if(now-lastGlow<32||!plasma.offsetWidth)return
  lastGlow=now
  const w=plasma.offsetWidth,h=plasma.offsetHeight
  if(plasma.width!==2*w||plasma.height!==2*h){plasma.width=2*w;plasma.height=2*h}
  ink.setTransform(2,0,0,2,w,h)
  ink.clearRect(-w/2,-h/2,w,h)
  const t=reduced?0:now*.001,r=h/2-22,a=(w-h)/2,L=4*a+2*Math.PI*r
  function ring(k){
    const line=new Path2D()
    for(let j=0;j<=240;j++){
      const u=j/240,s=u*L,b=s-2*a,c=b-Math.PI*r,d=c-2*a
      const angle=b<0?-Math.PI/2:c<0?b/r-Math.PI/2:d<0?Math.PI/2:d/r+Math.PI/2
      const x=b<0?s-a:c<0?a:d<0?a-c:-a
      const q=u*2*Math.PI
      const pulse=Math.sin(q*4-4*t)+.7*Math.sin(11*q+6*t)
      const ripple=1.5*pulse+(.85+.5*Math.sin(q*5-6*t))*(Math.sin(31*q+9*t+k)+.7*Math.sin(67*q-14*t+k))
      const radius=r+ripple+k*(1+1.7*Math.sin(q*7+5*t))
      line.lineTo(x+radius*Math.cos(angle),radius*Math.sin(angle))
    }
    line.closePath()
    return line
  }
  const rim=ring(0)
  ink.fillStyle=state.light?'#779bff22':'#82aaff1c'
  ink.fill(rim)
  const g=ink.createLinearGradient(-w/2,0,w/2,0)
  for(let i=0;i<=12;i++){
    const v=Math.sin(i*1.3-t*4)
    g.addColorStop(i/12,v>.45?'#ffffff':v>-.35?'#97ecff':'#7492ff')
  }
  ink.strokeStyle=g
  ink.shadowColor='#689cff'
  for(const [line,width,blur,alpha] of [[ring(1),3,10,.35],[ring(-1),1,4,.55],[rim,2,8,.9],[rim,.95,2,1]]){
    ink.shadowBlur=blur;ink.lineWidth=width;ink.globalAlpha=alpha;ink.stroke(line)
  }
  ink.shadowBlur=0;ink.globalAlpha=1
}
start()
