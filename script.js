import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
gsap.registerPlugin(ScrollTrigger);ScrollTrigger.config({ignoreMobileResize:true});
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const MOB=matchMedia('(pointer:coarse)').matches||innerWidth<800;
const E='power3.inOut',TILT=1.05,TAU=Math.PI*2;
/* stable viewport height (100lvh): the mobile URL bar must not resize the canvas while scrolling */
const pr=document.body.appendChild(Object.assign(document.createElement('div'),{style:'position:fixed;top:0;width:0;height:100lvh;pointer-events:none'}));
const ps=document.body.appendChild(Object.assign(document.createElement('div'),{style:'position:fixed;top:0;width:0;height:100svh;pointer-events:none'}));
const H=()=>pr.offsetHeight||innerHeight;

/* ---------- renderer / scene ---------- */
const R=new THREE.WebGLRenderer({canvas:$('#gl'),antialias:!MOB,alpha:true});
R.setPixelRatio(Math.min(devicePixelRatio,MOB?1.5:2));
R.outputColorSpace=THREE.SRGBColorSpace;
R.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(35,1,.1,50);
const hemi=new THREE.HemisphereLight(0xffe6c8,0x40200f,1.1),
      key=new THREE.DirectionalLight(0xffd9a8,2.6),
      rim=new THREE.PointLight(0xe8742a,14,12);
key.position.set(2,4,4);rim.position.set(-3,1,-2);
scene.add(hemi,key,rim);
const C={z:4.6,ang:0,lx:0,ly:0},B={v:0},M={x:0,y:0,tx:0,ty:0};
let LY={S:1,X:1.2,Y:0},cur=0;

/* ---------- rigs: slot(position/scale/tilt) > spin(timeline) > auto(idle) > model ---------- */
const rig=()=>{const a=new THREE.Group(),sp=new THREE.Group(),sl=new THREE.Group();
  sp.add(a);sl.add(sp);sl.rotation.x=TILT;return{sl,sp,a}};
const story=[0,1,2,3].map(rig),menu=[0,1,2,3].map(rig);
const menuG=new THREE.Group();menuG.visible=false;
story.forEach(r=>scene.add(r.sl));
menu.forEach(r=>{r.sl.scale.setScalar(.001);menuG.add(r.sl)});
scene.add(menuG);

/* normalize: lay flat on Y, center via Box3, diameter = 2 units */
function wrap(obj){
  const w=new THREE.Group();w.add(obj);w.updateMatrixWorld(true);
  let s=new THREE.Box3().setFromObject(w).getSize(new THREE.Vector3());
  if(s.z<s.x&&s.z<s.y)w.rotation.x=-Math.PI/2;
  else if(s.x<s.y&&s.x<s.z)w.rotation.z=Math.PI/2;
  w.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(w);s=b.getSize(new THREE.Vector3());
  w.position.sub(b.getCenter(new THREE.Vector3()));
  const o=new THREE.Group();o.add(w);o.scale.setScalar(2/Math.max(s.x,s.z));
  return o;
}
/* downscale scan textures (9 MB GLBs) so phones don't run out of GPU memory */
function shrink(t,max){const i=t.image,s=Math.min(1,max/Math.max(i.width,i.height));if(s>=1)return;
  const c=document.createElement('canvas');c.width=i.width*s|0;c.height=i.height*s|0;
  c.getContext('2d').drawImage(i,0,0,c.width,c.height);i.close&&i.close();t.image=c;t.needsUpdate=true}
function addModel(i,g){
  g.scene.traverse(o=>{if(o.isMesh){const m=o.material;m.metalness=0;m.roughness=.9;
    if(MOB)m.normalMap=m.roughnessMap=m.metalnessMap=m.aoMap=null;
    if(m.map){shrink(m.map,MOB?1024:2048);m.map.anisotropy=MOB?2:4;m.emissiveMap=m.map;m.emissive.set(0xffffff);m.emissiveIntensity=.3;R.initTexture(m.map)}
    m.needsUpdate=true}});
  const copy=g.scene.clone(true);
  story[i].a.add(wrap(g.scene));menu[i].a.add(wrap(copy));
}

/* ---------- particles (ash + sparks) ---------- */
const N=RM?0:MOB?150:500;let pts,base;
if(N){
  const g=new THREE.BufferGeometry(),col=new Float32Array(N*3),c1=new THREE.Color(0xe8742a),c2=new THREE.Color(0x2a2623);
  base=new Float32Array(N*4);
  for(let i=0;i<N;i++){base.set([(Math.random()-.5)*9,Math.random()*7-3.5,(Math.random()-.5)*4,.15+Math.random()*.4],i*4);
    (Math.random()<.45?c1:c2).toArray(col,i*3)}
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  pts=new THREE.Points(g,new THREE.PointsMaterial({size:MOB?.05:.04,vertexColors:true,transparent:true,opacity:.75,depthWrite:false}));
  pts.frustumCulled=false;scene.add(pts);
}

/* ---------- scroll timeline: 4 units, one per pizza ---------- */
let tl;
function build(){
  tl&&(tl.scrollTrigger.kill(),tl.kill());
  const a=innerWidth/H(),W=a>1.1,X=W?1.2:0,xs=[X,-X,0,X];let S=1,Y=0;
  if(!W){ /* phone: pizza sits right under the header and ends above the tallest text card */
    const u=H()/2.9,nav=$('.nav').offsetHeight,tx=Math.max(...$$('.tx').map(t=>t.offsetHeight)),
      sv=ps.offsetHeight||innerHeight,pb=parseFloat(getComputedStyle($('.in')).paddingBottom)||0,
      top=nav+18,bot=sv-pb-tx-14;
    S=Math.max(.3,Math.min(1,innerWidth*.9/(2*u),(bot-top)/(1.8*u)));
    Y=(H()/2-(top+.87*S*u))/u;
  }
  LY={S,X,Y};
  const c=h=>{const k=new THREE.Color(h);return{r:k.r,g:k.g,b:k.b}},root=document.documentElement,sl=story.map(r=>r.sl),sp=story.map(r=>r.sp);
  tl=gsap.timeline({defaults:{ease:E},scrollTrigger:{trigger:'#story',start:'top top',end:'bottom bottom',scrub:RM?true:1}});
  sl.forEach((s,i)=>{
    const k=i==3?.001:S;
    tl.set(s.position,{x:xs[i],y:i?-4:Y,z:0},0).set(s.scale,{x:k,y:k,z:k},0)
      .set(s.rotation,{x:TILT,y:0,z:0},0).set(sp[i].rotation,{y:i?-3:0},0);
  });
  tl.set(C,{z:4.6,ang:0,lx:0,ly:0},0);
  const z=.001;
  /* 1→2: pizza 1 tilts and flies up, pizza 2 rises from below, camera dolly */
  tl.to(sl[0].position,{y:4.2,duration:.6},.7).to(sl[0].rotation,{x:TILT+1,z:.7,duration:.6},.7)
    .to(sp[0].rotation,{y:TAU,duration:.6},.7)
    .to(sl[1].position,{y:Y,duration:.6},.7).to(sp[1].rotation,{y:0,duration:.6},.7)
    .to(C,{z:3.8,duration:.3},.7).to(C,{z:4.6,duration:.3},1)
    .to(key.color,{...c(0xff6a45),duration:.6},.7).to(rim.color,{...c(0xff3b2a),duration:.6},.7)
    .to(root,{'--glow':'rgba(214,52,34,.22)',duration:.6},.7);
  /* 2→3: zoom into pizza 2 until it fills the frame, then pizza 3 opens */
  tl.to(C,{z:2.1,lx:xs[1],ly:Y,duration:.3},1.7).to(C,{z:4.6,lx:0,ly:0,duration:.3},2)
    .to(sl[1].scale,{x:z,y:z,z,duration:.3},2)
    .to(sl[2].position,{y:Y,duration:.3},2).to(sp[2].rotation,{y:0,duration:.3},2)
    .to(key.color,{...c(0xffd27a),duration:.6},1.7).to(rim.color,{...c(0xffa000),duration:.6},1.7)
    .to(root,{'--glow':'rgba(240,180,50,.28)',duration:.6},1.7);
  /* pizza 3: camera orbit + 360° on scroll */
  tl.to(C,{ang:Math.PI*.6,duration:.4},2.3).to(sp[2].rotation,{y:TAU,duration:.4},2.3)
    .to(C,{ang:0,duration:.6},2.7);
  /* 3→4: pizza 3 bursts into particles, pizza 4 assembles */
  tl.to(B,{v:1,duration:.3},2.7).to(B,{v:0,duration:.3},3)
    .to(sl[2].scale,{x:z,y:z,z,duration:.3},2.7).to(sp[2].rotation,{y:TAU+3,duration:.3},2.7)
    .set(sl[3].position,{y:Y},3)
    .to(sl[3].scale,{x:S,y:S,z:S,duration:.3},3).to(sp[3].rotation,{y:0,duration:.3},3)
    .to(key.color,{...c(0xffb454),duration:.6},2.7).to(rim.color,{...c(0xe8742a),duration:.6},2.7)
    .to(root,{'--glow':'rgba(232,116,42,.3)',duration:.6},2.7)
    .to({},{duration:.7},3.3);
}

/* ---------- menu: hover swaps the pizza ---------- */
function pick(i){
  cur=i;
  menu.forEach((m,j)=>{
    m.sl.position.set(LY.X,LY.Y,0);
    gsap.to(m.sl.scale,{x:j==i?LY.S:.001,y:j==i?LY.S:.001,z:j==i?LY.S:.001,duration:.8,ease:E,overwrite:true});
    if(j==i)gsap.fromTo(m.sp.rotation,{y:-2},{y:0,duration:1,ease:E,overwrite:true});
  });
}
function menuMode(on){menuG.visible=on;story.forEach(r=>r.sl.visible=!on);on&&pick(cur)}
$$('.card').forEach((c,i)=>{c.dataset.i=i;c.addEventListener('pointerenter',()=>pick(i));c.addEventListener('click',()=>pick(i))});
/* mobile: swiping the menu carousel switches the pizza */
if(matchMedia('(max-width:900px)').matches){
  const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&pick(+e.target.dataset.i)),{root:$('.grid'),threshold:.6});
  $$('.card').forEach(c=>io.observe(c));
}

/* ---------- interaction ---------- */
addEventListener('pointermove',e=>{if(RM)return;M.tx=e.clientX/innerWidth*2-1;M.ty=e.clientY/innerHeight*2-1});
if(!MOB&&!RM){
  const c=$('#cur'),qx=gsap.quickTo(c,'x',{duration:.3,ease:'power3'}),qy=gsap.quickTo(c,'y',{duration:.3,ease:'power3'});
  addEventListener('pointermove',e=>{qx(e.clientX);qy(e.clientY)});
  $$('a,.card').forEach(e=>{e.addEventListener('pointerenter',()=>c.classList.add('big'));e.addEventListener('pointerleave',()=>c.classList.remove('big'))});
  document.body.classList.add('cc');
}
let lenis;
if(!RM){
  lenis=new Lenis({lerp:.1});
  lenis.on('scroll',ScrollTrigger.update);
  gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();const t=a.getAttribute('href');
  lenis?lenis.scrollTo(t):$(t).scrollIntoView();
}));
$$('.slide').forEach(s=>ScrollTrigger.create({trigger:s,start:'top 60%',end:'bottom 40%',toggleClass:{targets:s,className:'on'}}));
ScrollTrigger.create({trigger:'#menu',start:'top 75%',end:'bottom 35%',onToggle:s=>menuMode(s.isActive)});
if(!RM)$$('.bg').forEach((el,i)=>gsap.to(el,{xPercent:i%2?14:-14,ease:'none',scrollTrigger:{trigger:el.closest('section'),scrub:true}}));

/* ---------- loop (paused in hidden tab) ---------- */
const clock=new THREE.Clock();
gsap.ticker.add(()=>{
  if(document.hidden)return;
  const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
  M.x+=(M.tx-M.x)*.05;M.y+=(M.ty-M.y)*.05;
  cam.position.set(C.lx+Math.sin(C.ang)*C.z+M.x*.35,C.ly+.25-M.y*.2,Math.cos(C.ang)*C.z);
  cam.lookAt(C.lx,C.ly,0);
  if(!RM){story.concat(menu).forEach(r=>r.a.rotation.y+=dt*.25)}
  if(pts){
    const p=pts.geometry.attributes.position.array,k=1+B.v*.9;
    for(let i=0;i<N;i++){const j=i*4;
      p[i*3]=base[j]*k+Math.sin(t*.5+i)*.05;
      p[i*3+1]=((base[j+1]+t*base[j+3]+3.5)%7)-3.5;
      p[i*3+2]=base[j+2]*k;}
    pts.geometry.attributes.position.needsUpdate=true;
  }
  R.render(scene,cam);
});

/* ---------- resize ---------- */
let lw=innerWidth,rt;
let sw=0,sh=0;
const size=()=>{const w=innerWidth,h=H();if(w==sw&&h==sh)return;sw=w;sh=h;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
size();build();document.fonts.ready.then(()=>{build();ScrollTrigger.refresh()});
addEventListener('resize',()=>{size();clearTimeout(rt);rt=setTimeout(()=>{if(innerWidth!==lw){lw=innerWidth;build();ScrollTrigger.refresh()}},200)});

/* ---------- loading: pizza 1 first, 2–4 in background ---------- */
const gl=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/'));
const load=(i,onP)=>new Promise(res=>gl.load(`models/pizza-${i+1}.glb`,g=>{addModel(i,g);res()},onP,e=>{console.warn('GLB error',i+1,e);res()}));
function intro(){
  if(!RM){const h=$('#h1');h.innerHTML=[...h.textContent].map(c=>`<span>${c==' '?'&nbsp;':c}</span>`).join('');
    gsap.from('#h1 span',{yPercent:110,rotate:6,opacity:0,stagger:.05,duration:1,ease:E,delay:.4});}
  gsap.to('#pre',{opacity:0,duration:.8,ease:E,onComplete:()=>$('#pre').remove()});
}
await load(0,e=>{if(e.total)$('#pct').textContent=Math.round(e.loaded/e.total*100)+'%'});
$('#pct').textContent='100%';
intro();
await new Promise(r=>setTimeout(r,MOB?1200:0)); /* let the first frames settle before the heavy downloads */
for(let i=1;i<4;i++)await load(i);
