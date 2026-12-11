const CL='assets/clips/';   // clips live in assets/clips/<folder>/: goliath9000, mika_exe, guilty_lane, squid_simulator
const CLIP_FOLDERS={squid:'squid_simulator',goliath:'goliath9000',mika:'mika_exe',guilty:'guilty_lane'};   // new game: add  prefix:'folder'  here (clip file names start with the prefix), e.g. newgame:'newgame_folder'
const CLIP_DIR=f=>{const k=Object.keys(CLIP_FOLDERS).find(p=>f.toLowerCase().startsWith(p));return k?CLIP_FOLDERS[k]+'/':'';};
const clipUrls=f=>[CL+CLIP_DIR(f)+f,CL+f,f];   // tried in this order if a clip is not found
const clip=f=>clipUrls(f)[0];
const vFall=v=>v.addEventListener('error',()=>{const f=decodeURIComponent(v.src.split('/').pop()),u=clipUrls(f).map(x=>new URL(x,location.href).href),i=u.findIndex(x=>decodeURI(x)===decodeURI(v.src));if(i>=0&&i<u.length-1){v.src=u[i+1];v.load();if(typeof playIf==='function')playIf(v);}});
const T = THREE, PI = Math.PI, PI2 = PI / 2, F = 1.2;
const scene = new T.Scene();
scene.fog = new T.FogExp2(0xe4eef8, 0.014);

const cam = new T.PerspectiveCamera(65, 1, 0.1, 260);
cam.rotation.order = 'YXZ';
// ---- quality settings (URL: ?pr=1.5 forces a pixel ratio, ?aa=1 / ?aa=0 forces MSAA, ?debug shows the overlay) ----
const QS=new URLSearchParams(location.search),DPR=window.devicePixelRatio||1;
const LANG=localStorage.getItem('gallery-lang')||'both';   // 'jp' | 'en' | 'both' (both = not chosen yet, the old bilingual look)
// ---- layout.json: small position overrides (repo root), read before anything is built. Missing file/targets = the code defaults. ----
const LAYOUT=(()=>{try{const x=new XMLHttpRequest();x.open('GET','layout.json',false);x.send();return x.status===200?JSON.parse(x.responseText):{};}catch(e){return{};}})();
const EDIT=QS.has('edit'),EDIT_TARGETS=[];   // ?edit = the visual layout editor (Edit_Gallery.command)
const layoutEntry=n=>(LAYOUT.targets||{})[n]||null;
const objTransform=o=>({position:o.position.toArray(),rotation:[o.rotation.x,o.rotation.y,o.rotation.z],scale:o.scale.toArray()});
function editTarget(name,obj,opts){   // registers something the ?edit gizmo can move; its layout.json override is applied right away
  const t=Object.assign({name,obj},opts||{});
  t.def=(opts&&opts.def)||(t.read?t.read():objTransform(obj));
  EDIT_TARGETS.push(t);
  if(!t.noLayout){const v=layoutEntry(name);if(v){if(t.apply)t.apply(v);else{if(v.position)obj.position.fromArray(v.position);if(v.rotation)obj.rotation.fromArray(v.rotation);if(v.scale)obj.scale.fromArray(v.scale);}}}
  return t;
}
const PERF_T0=performance.now();
// Weak-GPU detection must happen before WebGLRenderer creation because antialias (MSAA) cannot be changed afterwards.
function detectWeakGPU(){
  try{
    const c=document.createElement('canvas');
    const gl=c.getContext('webgl')||c.getContext('experimental-webgl');
    if(!gl)return true;
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const r=String(dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)||'');
    return /Intel.*UHD|Mali|Adreno/i.test(r);
  }catch(e){return false;}
}
const WEAK_GPU=detectWeakGPU();
let batteryInfo=null;
function updateBattery(b){batteryInfo={charging:b.charging,level:b.level,charging_time:b.chargingTime,discharging_time:b.dischargingTime};}
if(navigator.getBattery){try{navigator.getBattery().then(b=>{updateBattery(b);['chargingchange','levelchange','dischargingtimechange','chargingtimechange'].forEach(ev=>b.addEventListener(ev,()=>updateBattery(b)));}).catch(()=>{});}catch(e){}}
function gpuClass(g){if(!g||g==='unknown')return 'unknown';if(/SwiftShader|llvmpipe|software/i.test(g))return 'software';if(/RTX|GeForce|GTX|Radeon RX|RX \d|Quadro|Radeon Pro|Arc|discrete/i.test(g))return 'discrete';if(/Intel|UHD|Iris|HD Graphics|Mali|Adreno|Apple|Radeon.*Graphics|Vega|GFX|integrated/i.test(g))return 'integrated';return 'unknown';}
const PR_CAP=Math.min(DPR,2),MAX_PIX=WEAK_GPU?2.5e6:4.6e6;   // up to native (max 2); weak GPUs cap ~2.5 MP, strong ~4.6 MP
const AA=QS.has('aa')?QS.get('aa')==='1':(!WEAK_GPU&&DPR<1.5); // MSAA can't change after context creation; weak GPUs start with it off
const ren = new T.WebGLRenderer({ antialias: AA, powerPreference: 'high-performance' });
const ANISO=()=>{const m=ren.capabilities.getMaxAnisotropy();return WEAK_GPU?Math.min(m,4):m;};   // weak devices cap anisotropy at 4x
let PR=QS.has('pr')?+QS.get('pr'):PR_CAP,DT=1,pA=16.7,pT=0,pC=0;
let PR_MAX=QS.has('pr')?PR:PR_CAP;                 // adaptive resolution never exceeds this; ?pr= pins it and disables adaptation
const PR_MIN=0.75,PR_STEP=0.25,ADAPT_MS=22,GOOD_MS=18,ADAPT_CHECK_MS=1000,ADAPT_UP_MS=20000;
let slowFrame=false,goodSince=0,lastPRChange=0;
const PR_LOG=[];let lastRatio=null;
let firstRenderAt=null,renderCount=0,museumReadyAt=null,lightmapsReadyAt=null;
let measuredRefreshRate=null;const refreshRateSamples=[];let lastMemSample=0;const memSamples=[];
const PRE=[];   // ONE render wrapper (below) runs every per-frame update hook in this list; no stacked ren.render wrappers
let POST=null;   // post-processing (11-post.js): null / POST.on=false = plain render
{const _r=ren.render.bind(ren);ren.rawRender=_r;ren.render=(a,b)=>{for(let i=0;i<PRE.length;i++)PRE[i]();if(POST&&POST.on&&a===scene&&b===cam)POST.run();else _r(a,b);if(firstRenderAt===null)firstRenderAt=performance.now();renderCount++;};}
ren.setPixelRatio(PR);
ren.setClearColor(0xe4eef8);
ren.shadowMap.enabled = true;
ren.shadowMap.type = T.PCFShadowMap;
ren.shadowMap.autoUpdate = false;   // everything that casts a shadow is static (Kobaton and the doors cast none), so the shadow maps are drawn once, not every few frames
// black cover on start: it fades out once the museum and the real Kobaton are both loaded and drawn (or after 5 s at most)
const GATE={m:0,k:0,l:1};   // l = lightmaps (only waited for when the museum has baked lighting)
let revealed=false;
function reveal(){if(revealed)return;revealed=true;const cv=document.getElementById('cv');if(!cv)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{cv.style.opacity=0;setTimeout(()=>cv.remove(),800);}));}
function markReady(k){GATE[k]=1;if(k==='m'&&museumReadyAt===null)museumReadyAt=performance.now();if(k==='l'&&lightmapsReadyAt===null)lightmapsReadyAt=performance.now();if(GATE.m&&GATE.k&&GATE.l){try{ren.compile(scene,cam);}catch(e){}reveal();}}   // compile all materials now, so nothing hitches when the interior comes into view
setTimeout(reveal,5000);
let shDirty=3,museumReady=false;   // shDirty = frames that still redraw the shadow maps; museumReady = museum.glb is in, videos may start
PRE.push(()=>{if(shDirty>0){shDirty--;ren.shadowMap.needsUpdate=true;}});
function median(a){if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)];}
const LIGHT_LADDER=[[6,4],[3,2],[2,1]];let LIGHT_LEVEL=0;let pickLights=()=>{};   // spots/points quality ladder; precompiled per level
const KS_OVERRIDE=QS.has('ks')?+QS.get('ks'):null,KP_OVERRIDE=QS.has('kp')?+QS.get('kp'):null;   // ?ks=2&kp=2 pins a fixed budget
function ksNow(){return KS_OVERRIDE!==null?KS_OVERRIDE:LIGHT_LADDER[LIGHT_LEVEL][0];}
function kpNow(){return KP_OVERRIDE!==null?KP_OVERRIDE:LIGHT_LADDER[LIGHT_LEVEL][1];}
function applyLightLevel(level){LIGHT_LEVEL=Math.max(0,Math.min(LIGHT_LADDER.length-1,level|0));pickLights();}
function setLightLevel(level){if(KS_OVERRIDE!==null||KP_OVERRIDE!==null)return;applyLightLevel(level);try{ren.compile(scene,cam);}catch(e){}}
function precompileLightLevels(){   // no hitch when stepping lights: compile every ladder level up front
  if(KS_OVERRIDE!==null||KP_OVERRIDE!==null){try{ren.compile(scene,cam);}catch(e){}return;}
  const saved=LIGHT_LEVEL;
  for(let i=0;i<LIGHT_LADDER.length;i++){applyLightLevel(i);try{ren.compile(scene,cam);}catch(e){}}
  applyLightLevel(saved);try{ren.compile(scene,cam);}catch(e){}
}
function sampleMemory(now){
  if(now-lastMemSample<1000)return;lastMemSample=now;
  const m=ren.info.memory||{},mem=performance.memory||null;
  memSamples.push({t_s:+((now-PERF_T0)/1000).toFixed(2),geometries:m.geometries||0,textures:m.textures||0,js_heap_mb:mem?+(mem.usedJSHeapSize/1048576).toFixed(1):null,js_heap_limit_mb:mem?+(mem.jsHeapSizeLimit/1048576).toFixed(1):null});
  if(memSamples.length>4000)memSamples.shift();
}
function perf(now){   // frame-time tracking. DT = frame length in 60fps units. Adaptive resolution checks every ~1 s, drops at ~22 ms, steps 0.25 down to 0.75, restores after ~20 s of good frames.
  const d=now-pT;pT=now;
  slowFrame=d>ADAPT_MS;   // skip a video upload after a slow frame
  if(d>0&&d<200){
    DT=Math.min(d/16.667,3);pA+=(d-pA)*.05;
    if(d<100){refreshRateSamples.push(d);if(refreshRateSamples.length>120)refreshRateSamples.shift();const med=median(refreshRateSamples);if(med)measuredRefreshRate=+(1000/med).toFixed(1);}
  }
  sampleMemory(now);
  if(now-pC>ADAPT_CHECK_MS){
    pC=now;
    if(!QS.has('pr')&&!document.hidden){
      if(pA>ADAPT_MS){
        goodSince=0;
        if(PR>PR_MIN&&!mv){PR=Math.max(PR_MIN,PR-PR_STEP);lastPRChange=now;size('adaptive-down');setLightLevel(LIGHT_LEVEL+1);}
      }else if(pA<=GOOD_MS){
        if(!goodSince)goodSince=now;
        if(PR<PR_MAX&&now-goodSince>=ADAPT_UP_MS&&!mv){PR=Math.min(PR_MAX,PR+PR_STEP);goodSince=now;lastPRChange=now;size('adaptive-up');setLightLevel(LIGHT_LEVEL-1);}
      }else{goodSince=0;}
    }
  }
}
function vtFix(t,v){let lt=-1,lu=0;t.update=function(){const n=performance.now();if(slowFrame)return;if(v.readyState>=v.HAVE_CURRENT_DATA&&v.currentTime!==lt&&n-lu>(videoSlow()?50:30)){lt=v.currentTime;lu=n;this.needsUpdate=true;if(v._awaitingFirstFrame){v._awaitingFirstFrame=false;v._playToFirstFrameMs=+(n-(v._playRequestedAt||n)).toFixed(1);}}};}  // upload a video frame only when it changed; 30/s, 20/s when slow; skip after a slow frame
function videoSlow(){return slowFrame||pA>ADAPT_MS;}
ren.toneMapping = T.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.1;
ren.outputEncoding = T.sRGBEncoding;
document.body.appendChild(ren.domElement);
