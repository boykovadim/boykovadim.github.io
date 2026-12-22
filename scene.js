// The scene uses top-left CSS pixels. A low-resolution distance field is shared
// by every surface, so the moving boundary stays continuous across the layers.
const clamp = (x, a=0, b=1) => Math.max(a,Math.min(b,x))
const mix = (a,b,f) => a+(b-a)*f
function surface(w,h) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')
}
function lettering() {
  const c=surface(3000,480)
  c.scale(3,3)
  c.fillStyle='#eef1ff'
  const letters=[
    'M0 0H51L115 123L179 0H230L149 144Q140 160 125 160H105Q90 160 81 144Z',
    'M183 160L266 16Q275 0 290 0H310Q325 0 334 16L417 160H366L350 129H250L234 160ZM268 95H332L300 35Z',
    'M431 0H553Q660 0 660 80Q660 160 553 160H431ZM476 35V125H553Q614 125 614 80Q614 35 553 35Z',
    'M678 0H724V160H678Z',
    'M746 160V0H798L873 94L948 0H1000V160H957V52L888 139H858L789 52V160Z'
  ]
  letters.forEach(d=>c.fill(new Path2D(d),'evenodd'))
  return c.canvas
}
function portrait(source){
  // The Bézier contour is in the coordinates of Vadim's original portrait.
  const c=surface(704,640)
  c.drawImage(source,0,0)
  const picture=c.getImageData(0,0,704,640)
  const contour=new Path2D(`M215 729 Q222 683 243 633 Q258 594 305 573
    C348 555 384 542 421 515 Q431 481 445 469 L446 461
    C437 438 404 411 397 382 L379 343 L341 265 L355 175 L469 106
    L592 114 L655 201 L618 278 L611 304 L611 313 Q610 318 614 333
    Q619 354 610 391 Q605 417 579 461 L579 469 Q592 474 606 517
    C639 538 673 551 716 568 Q758 585 774 624 Q793 685 803 729Z`)
  const alpha=surface(704,640)
  alpha.translate(-160,-80)
  alpha.fill(contour)
  const mask=alpha.getImageData(0,0,704,640).data
  const pixels=picture.data
  for(let i=0;i<pixels.length;i+=4){
    const x=(i/4)%704+160,y=Math.floor(i/2816)+80
    // Keep the fine strands against the grey studio backdrop.
    const hair=y<188 || (x<405 && y<330) || (x>608 && y<258) ||
      (x<387 && y<353) || (x>611 && y<301) || (y<220 && (x<430||x>591))
    const background=115+(x-160)*.009+(y-110)*.026
    const edge=clamp((background-5-pixels[i+1])/38)
    pixels[i+3]=hair?255*edge:mask[i+3]
  }
  c.putImageData(picture,0,0)
  return c.canvas
}
function orbit(w,h,light) {
  const ctx=surface(w,h)
  ctx.translate(w*.51,h*.592)
  ctx.rotate(-.136)
  ctx.strokeStyle=light?'#292f5044':'#b3cbff33'
  ctx.fillStyle=light?'#292f5077':'#bfd2ff77'
  ctx.lineWidth=Math.max(.85,w/1700)
  ctx.beginPath()
  ctx.ellipse(0,0,w*.437,h*.152,0,0,Math.PI*2)
  ctx.stroke()
  for(const a of [.16,1.18,Math.PI-.26,3.93,5.28]){
    ctx.beginPath()
    ctx.arc(Math.cos(a)*w*.437,Math.sin(a)*h*.152,w*.0026,0,7)
    ctx.fill()
  }
  return ctx.canvas
}

const vertexSource=`#version 300 es
in vec2 uv;
uniform vec2 screen, center, size, tilt;
uniform float angle, warp, velocity, rise;
out vec2 v;
out vec2 point;
void main(){
  v=uv;
  vec2 p=(uv-.5)*size;
  float z=dot(uv-.5,tilt);
  p/=1.+z;
  p.y+=rise*size.y*(.25+uv.x*.85+sin(uv.x*6.28)*.13);
  p.x+=velocity*size.x*(.23-(uv.y-.5)*(uv.y-.5));
  p.y+=velocity*size.y*(uv.x-.5)*.27;
  p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
  vec2 q=(center+p)/screen;
  vec2 r=(q-.5)*2.;
  q+=warp*vec2(.016*r.x*r.y*r.y,.045*r.y*r.x*r.x);
  point=q;
  gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);
}`

const fragmentSource=`#version 300 es
precision highp float;
uniform sampler2D photo,field;
uniform vec2 size,screen;
uniform float opacity,focus,time,enabled,colorMode,light,shine;
uniform int kind;
in vec2 v;
in vec2 point;
out vec4 color;
float luminance(vec3 rgb){return dot(rgb,vec3(.25,.64,.11));}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
float distanceField(vec2 p){return texture(field,p).r;}
void main(){
  if(kind==3){
    vec4 line=texture(photo,v);
    color=vec4(line.rgb,line.a*opacity);
    return;
  }
  vec2 px=point*screen;
  float t=time;
  float d=distanceField(point);
  if(kind==4&&d<.01)discard;
  float waves=sin(px.x*.063+t*4.+sin(px.y*.14))+sin(px.y*.054-t*3.+sin(px.x*.083));
  d+=waves*.009*smoothstep(.1,.5,d);
  float delta=abs(d-.50);
  float rim=exp(-delta*19.)*enabled;
  float edge=exp(-delta*75.)*enabled;
  vec2 grad=vec2(d-distanceField(point-vec2(4./screen.x,0.)),d-distanceField(point-vec2(0.,4./screen.y)));
  vec2 normal=grad/max(.015,length(grad));
  vec2 shift=normal*(rim*7.+enabled*d*(1.-d)*5.)/size;
  float bend=kind==1?.045:(kind==2?1.-.965*focus:.76); shift*=bend;
  float portal=smoothstep(.47,.53,d)*enabled;
  float noise=grain(gl_FragCoord.xy);
  if(kind==4){
    float side=.5+.5*sin(px.x*.013+px.y*.008+t*2.2);
    vec3 tint=mix(vec3(.22,.44,1.),vec3(.69,.96,1.),side);
    float halo=exp(-delta*8.)*enabled;
    float wave=.72+.28*sin(12.*d+t+px.x*.045+px.y*.04);
    float power=halo*.14+rim*.23+edge*.62;
    color=vec4(mix(tint,vec3(1.),.57*wave+edge*.39),power*opacity*(.62+.38*wave));
    return;
  }
  vec2 uv=clamp(v+shift,0.,1.);
  vec4 src=texture(photo,uv);
  // Keep texture derivatives continuous even where refraction fades out.
  if(enabled>.5&&kind==2&&focus<.9){
    vec2 separation=normal*(1.25*rim*bend)/size;
    vec2 du=dFdx(v),dv=dFdy(v);
    src.r=textureGrad(photo,uv-separation,du,dv).r;
    src.b=textureGrad(photo,uv+separation,du,dv).b;
  }
  if(kind==0){
    color=vec4(mix(src.rgb,vec3(.075,.088,.14),light),src.a*opacity);
  }else if(kind==1){
    float g=luminance(src.rgb);
    float y=smoothstep(.63,.975,v.y);
    vec3 mono=mix(vec3(.038,.043,.071),vec3(.93,.949,1.),clamp((g-.063)*1.29,0.,1.));
    mono*=vec3(.95,.965,1.)*(1.-.68*y*(1.-light));
    float line=src.a-texture(photo,uv+vec2(.004,-.003)).a;
    mono+=max(0.,line)*vec3(.14,.17,.25);
    vec3 real=src.rgb*1.095;
    color=vec4(mix(mono,real,max(colorMode,portal))+noise*.016,src.a*opacity*(1.-smoothstep(.84,1.,v.y)*step(screen.x,screen.y)));
  }else if(kind==2){
    float rad=min(size.y*.065,16.);
    vec2 q=abs((v-.5)*size)-size*.5+rad;
    float sd=min(max(q.x,q.y),0.)+length(max(q,0.))-rad;
    float aa=max(.5,fwidth(sd)*.62);
    float alpha=1.-smoothstep(-aa,aa,sd);
    float g=luminance(src.rgb);
    vec2 stepUV=1.7/size;
    float dx=g-luminance(texture(photo,uv+vec2(stepUV.x,0.)).rgb);
    float dy=g-luminance(texture(photo,uv+vec2(0.,stepUV.y)).rgb);
    float lines=min(.36,length(vec2(dx,dy))*.47);
    vec2 grid=abs(fract(uv*vec2(22.,14.)+.5)-.5)*size/vec2(22.,14.);
    float wire=1.-smoothstep(.0,.8,min(grid.x,grid.y));
    vec3 dark=mix(vec3(.064,.082,.124),vec3(.274,.333,.445),pow(g,2.35));
    dark+=vec3(.73,.85,1.)*(lines+wire*.032+noise*.026);
    dark*=.92+.12*(1.-uv.y);
    dark=mix(dark,vec3(.22,.27,.35)+dark*.69,light);
    float radius=length((v-.5)*vec2(1.1,.88));
    float reveal=smoothstep(radius-.01,radius+.29,focus*1.13);
    float amount=max(max(reveal,portal),colorMode);
    vec3 full=src.rgb*(1.+.04*portal*(1.-focus));
    vec3 rgb=mix(dark,full,amount);
    float border=smoothstep(-aa*3.,-aa*.1,sd);
    rgb=mix(rgb,vec3(.84,.9,1.),border*(.44-.29*amount));
    float reflection=exp(-pow(abs(v.x+v.y*.39-shine)*6.,2.));
    rgb+=reflection*.14;
    rgb=mix(rgb,vec3(.13,.18,.3),light*.63*smoothstep(-3.5,-.7,sd));
    color=vec4(rgb,alpha*opacity);
  }else{ color=vec4(src.rgb,src.a*opacity); }
}`

function renderer(canvas,images){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false})
  if(!gl) return basicRenderer(canvas,images)
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc={}
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(program,i).name
    loc[name]=gl.getUniformLocation(program,name)
  }
  const f=(key,value)=>gl.uniform1f(loc[key],value)
  const pair=(key,x,y)=>gl.uniform2f(loc[key],x,y)
  const points=[]
  const n=26
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x/n,b=y/n,c=(x+1)/n,d=(y+1)/n
    points.push(a,b,c,b,a,d,c,b,c,d,a,d)
  }
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
  const attribute=gl.getAttribLocation(program,'uv')
  gl.enableVertexAttribArray(attribute)
  gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const cache={}
  function upload(key,img,unit=0){
    const tex=cache[key]??=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,unit||img.tagName==="VIDEO"?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
    if(!unit&&img.tagName!=="VIDEO")gl.generateMipmap(gl.TEXTURE_2D)
  }
  gl.uniform1i(loc.field,1)
  gl.uniform1i(loc.photo,0)
  let hadTrail=false
  return function draw(items,state){
    const {w,h,trail,active,now,light}=state
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if(active||hadTrail||!cache.field)upload('field',trail,1)
    hadTrail=active
    gl.activeTexture(gl.TEXTURE0)
    pair('screen',w,h)
    f('time',now*.001); f('light',+light); f('enabled',+active)
    if(active&&state.dots.length){
      let left=w,right=0,top=h,bottom=0
      for(const {x,y,r} of state.dots){
        left=Math.min(left,x-2*r);right=Math.max(right,x+2*r)
        top=Math.min(top,y-2*r);bottom=Math.max(bottom,y+2*r)
      }
      items.push({id:'type',kind:4,x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top})
    }
    for(const item of items){
      const {id,kind=2,opacity=1,angle=0,tilt=0,roll=0,warp=0,velocity=0,focus=0,shine=-2}=item
      if(opacity<=.001)continue
      if(!cache[id]||cache[id].source!==images[id]||images[id].dirty){
        upload(id,images[id]);images[id].dirty=false;cache[id].source=images[id]
      }else gl.bindTexture(gl.TEXTURE_2D,cache[id])
      gl.uniform1i(loc.kind,kind)
      pair('center',item.x,item.y);pair('size',item.w,item.h);pair('tilt',tilt,roll)
      f('rise',item.rise||0); f('opacity',opacity); f('angle',angle);f('warp',warp);f('velocity',velocity)
      f('shine',shine);f('focus',focus);f('colorMode',state.color)
      gl.drawArrays(gl.TRIANGLES,0,points.length/2)
    }
  }
}

// Browsers with hardware acceleration disabled retain the entire navigation.
function basicRenderer(canvas,images){
  const ctx=canvas.getContext('2d')
  return (items,state)=>{
    const scale=canvas.width/state.w
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,state.w,state.h)
    for(const {id,x,y,w,h,kind=2,angle=0,opacity=1,focus=0} of items){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=clamp(opacity)
      if(kind===2){ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,8);ctx.clip()}
      const mono=1-Math.max(state.color,focus)
      if(kind===1||kind===2) ctx.filter='grayscale('+mono+') brightness('+(1-mono*(kind===1?.16:.61))+')'
      if(kind===0 && state.light)ctx.filter='invert(1)'
      ctx.drawImage(images[id],-w/2,-h/2,w,h)
      if(state.active && (kind===1||kind===2)){
        const circle=new Path2D()
        for(const p of state.dots){
          const a=p.x-x,b=p.y-y
          const u=a*Math.cos(angle)+b*Math.sin(angle),v=b*Math.cos(angle)-a*Math.sin(angle)
          circle.moveTo(u+p.r,v);circle.arc(u,v,p.r,0,Math.PI*2)
        }
        ctx.clip(circle);ctx.filter='none';ctx.drawImage(images[id],-w/2,-h/2,w,h)
      }
      ctx.restore()
    }
    if(state.active && state.dots.length){
      const {x,y,r}=state.dots.at(-1)
      ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle="#b9d7ffad";ctx.shadowColor="#9ec2ff";ctx.shadowBlur=16;ctx.lineWidth=2;ctx.stroke();ctx.restore()
    }
  }
}
