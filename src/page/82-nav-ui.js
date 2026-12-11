const navEl={l:document.getElementById('nav-l'),r:document.getElementById('nav-r'),f:document.getElementById('nav-f'),z:document.getElementById('nav-z'),play:document.getElementById('nav-play'),btns:document.getElementById('nav-btns'),b:document.getElementById('nav-b')};
const NAV_MAP={
  o:{f:'c'},
  c:{l:'l',r:'r',z:'cp',b:'o'},
  l:{l:'s',r:'c',z:'lp'},
  s:{l:'m',r:'l',z:'sp'},
  m:{l:'d',r:'s',z:'mp'},
  d:{l:'g',r:'m',z:'dp'},
  g:{l:'e',r:'d',z:'gp'},
  e:{l:'q',r:'g',z:'ep'},
  q:{r:'e',z:'qp'},
  r:{l:'c',z:'rp'},
  cp:{b:'c'},lp:{b:'l'},sp:{b:'s'},mp:{b:'m'},gp:{b:'g'},qp:{b:'q'},rp:{b:'r'},dp:{b:'d'},ep:{b:'e'}
};
const _pv3=new T.Vector3();
function placeArr(el,wx,wy,wz){
  if(!el)return;
  cam.updateMatrixWorld();
  _pv3.set(wx,wy,wz).project(cam);
  el.style.left=Math.round((_pv3.x*0.5+0.5)*innerWidth)+'px';
  el.style.top=Math.round((-_pv3.y*0.5+0.5)*innerHeight)+'px';
}
const ZOOM_PT={
  c:[0.62,F+1.80,-5.50],
  l:[ZPLAQUE.l-0.35,F+1.3,-5.85],
  s:[ZPLAQUE.s,F-0.15,-4.5],
  m:[ZPLAQUE.m-0.35,F+1.3,-5.85],
  d:[ZPLAQUE.d,F-0.15,-4.5],
  g:[ZPLAQUE.g-0.35,F+1.3,-5.85],
  e:[ZPLAQUE.e,F-0.15,-4.5],
  q:[ZPLAQUE.q-0.35,F+1.3,-5.85],
  r:[ZPLAQUE.r-0.35,F+1.3,-5.85]
};
// Sharp museum-signage arrow: flat shaft + angular head, no rounded caps (H = length, t = shaft thickness, tilt = slight human angle in degrees).
const ARR_CFG={   // sizes are for a 168 px button; fitNav() scales everything to the real button size
  'nav-l':   {H:100,t:27,tilt:0},    // sideways move: straight
  'nav-r':   {H:100,t:27,tilt:0},
  'nav-f':   {H:118,t:30,tilt:0},    // into the museum: straight, biggest
  'nav-z':   {H:90,t:27,tilt:8,tiltDown:-9,tiltUp:9},  // zoom: slight tilt; pointing up at the plaque it leans a little from left to right
  'nav-play':{H:90,t:27,tilt:-9},
  'nav-btns':{H:78,t:23,tilt:8},
  'nav-tiny':{H:84,t:26,tilt:0},
  'nav-b':   {H:90,t:27,tilt:0}      // back / zoom out: same size as the zoom arrow
};
const ARR_BASE={up:0,right:90,down:180,left:270};
let NB=168;   // arrow button size in px, follows the window height (see fitNav)
function arrowGeo(id,dir,down,ox,oy,size){   // the key points of an arrow, rotated around (ox,oy)
  const c=ARR_CFG[id]||{H:90,t:14,tilt:0},k=(size||NB)/168,H=c.H*k,w=H*.37,hh=c.t*k/2,hb=-H/2+w;
  const tilt=(down&&c.tiltDown!==undefined)?c.tiltDown:(id==='nav-z'&&dir==='up'&&c.tiltUp!==undefined)?c.tiltUp:c.tilt;
  const a=((ARR_BASE[dir]||0)+tilt)*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  const R=q=>[ox+q[0]*co-q[1]*si,oy+q[0]*si+q[1]*co];
  return {tip:R([0,-H/2]),neckL:R([-hh,hb]),neckR:R([hh,hb]),wl:R([-w,hb]),wr:R([w,hb]),tailL:R([-hh,H/2]),tailR:R([hh,H/2])};
}
function arrowPathFromGeo(g){   // one flat polygon: shaft, then the pointed head
  const f=q=>q[0].toFixed(2)+' '+q[1].toFixed(2);
  return 'M'+f(g.tailL)+'L'+f(g.neckL)+'L'+f(g.wl)+'L'+f(g.tip)+'L'+f(g.wr)+'L'+f(g.neckR)+'L'+f(g.tailR)+'Z';
}
function arrowPath(id,dir,down){return arrowPathFromGeo(arrowGeo(id,dir,down,NB/2,NB/2));}
function arrowExt(id,dir){   // real outline of the arrow relative to the middle of its button
  const g=arrowGeo(id,dir,id==='nav-z'&&dir==='down',0,0),p=[g.tip,g.neckL,g.neckR,g.wl,g.wr,g.tailL,g.tailR],xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
  return {minx:Math.min(...xs),maxx:Math.max(...xs),miny:Math.min(...ys),maxy:Math.max(...ys)};
}
function setArrDir(el,dir){const down=(el.id==='nav-z'&&dir==='down'),key=dir+'|'+(down?1:0);if(el._d===key)return;el._d=key;el.dataset.dir=dir;const d=arrowPath(el.id,dir,down);el.querySelectorAll("path").forEach(p=>p.setAttribute("d",d));el.querySelector(".g").style.clipPath="path('"+d+"')";}
const ARR_RIGHT='M3 10h11V5l7 7-7 7v-5H3z',ARR_DOWN='M10 3v11H5l7 7 7-7h-5V3z';
const PLAY_PT={lp:[-12.91,F+4.75,-5.85],mp:[-28.91,F+4.75,-5.85],gp:[-44.91,F+4.75,-5.85]};
const BTN_PT={lp:[-12.91,F+0.78,-5.85],mp:[-28.91,F+0.78,-5.85],gp:[-44.91,F+0.78,-5.85],qp:[-60.91,F+0.78,-5.85]};
function fitNav(){   // button size follows the window height (bigger arrows on big screens, still fine on phones)
  NB=Math.max(140,Math.min(230,Math.round(innerHeight*.2)));
  document.documentElement.style.setProperty('--nb',NB+'px');
  Object.values(navEl).forEach(el=>{if(el){el._d=null;setArrDir(el,el.dataset.dir||'right');}});
}
fitNav();
// starting plaque: the zoom arrow comes from below the plaque and points up at it (clear of the hologram)
function bioRect(){   // the plaque's frame on screen, in px
  bioPlaqueMesh.updateWorldMatrix(true,false);cam.updateMatrixWorld();
  const h=bioPlaqueMesh.geometry.parameters.height+.1,w=BIO.W+.1;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const sx of[-1,1])for(const sy of[-1,1]){const v=bioPlaqueMesh.localToWorld(new T.Vector3(sx*w/2,sy*h/2,0)).project(cam),x=(v.x*.5+.5)*innerWidth,y=(-v.y*.5+.5)*innerHeight;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  return {x0,x1,y0,y1};
}
function placeBioArrow(el){
  const r=bioRect(),g=arrowGeo('nav-z','up',false,0,0),e=arrowExt('nav-z','up'),M=10;
  const c=bioPlaqueMesh.localToWorld(new T.Vector3(0,-bioPlaqueMesh.geometry.parameters.height/2,0)).project(cam);   // bottom middle of the plaque = where the pole is
  let x=(c.x*.5+.5)*innerWidth-(g.tip[0]+(g.tailL[0]+g.tailR[0])/2)/2,y=r.y1+16-e.miny;   // middle of the (slightly leaning) arrow on the plaque's centre line, 16 px below the frame
  x=Math.max(NB/2+M,Math.min(innerWidth-NB/2-M,x));y=Math.min(innerHeight-NB/2-M,y);
  el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
}
function bioNear(cx,cy){const r=bioRect(),mx=innerHeight*.2,my=innerHeight*.12;return cx>r.x0-mx&&cx<r.x1+mx&&cy>r.y0-my&&cy<r.y1+my;}   // a click close to the plaque counts too
const TINY_SETS={l:()=>btnHits,lp:()=>btnHits,m:()=>G.btnHits,mp:()=>G.btnHits,g:()=>M.btnHits,gp:()=>M.btnHits,q:()=>Q.btnHits,qp:()=>Q.btnHits};
const TINY_COLORS={l:()=>BTN.map(q=>q.c),lp:()=>BTN.map(q=>q.c),m:()=>G.colors(),mp:()=>G.colors(),g:()=>M.colors(),gp:()=>M.colors(),q:()=>Q.colors(),qp:()=>Q.colors()};   // each tiny arrow is the colour of its button
function pressSt(i){_seenNav.add(st+':tiny:'+i);const r=st[0];if(r==='l')pressBtn(i);else if(r==='m')G.press(i);else if(r==='g')M.press(i);else if(r==='q')Q.press(i);}   // a pressed topic button never shows its arrow again
const TINY_ACT={l:()=>seqB?BTN.indexOf(seqB):0,lp:()=>seqB?BTN.indexOf(seqB):0,m:()=>G.active(),mp:()=>G.active(),g:()=>M.active(),gp:()=>M.active(),q:()=>Q.active(),qp:()=>Q.active()};   // index of the button that is already pressed: it gets no arrow
const _seenNav=new Set();
const tinyEls=[];
function updateTiny(){   // a tiny arrow above each button you can press (button centre = left edge of its hit area + .225 for the first, + .155 for the others)
  const hs=(!mv&&TINY_SETS[st])?TINY_SETS[st]():[],sz=Math.round(NB*.48),act=TINY_ACT[st]?TINY_ACT[st]():-1;
  while(tinyEls.length<hs.length){const b=document.createElement('button');b.className='nav-arr nav-tiny';b.type='button';b.setAttribute('aria-label','Show this topic');b.innerHTML='<svg class="sh"><path/></svg><div class="g"></div>';
    b.addEventListener('click',e=>{e.stopPropagation();pressSt(b._i);updateTiny();});document.getElementById('nav-ui').appendChild(b);tinyEls.push(b);}
  document.documentElement.style.setProperty('--tb',sz+'px');
  const g=arrowGeo('nav-tiny','down',false,sz/2,sz/2,sz),d=arrowPathFromGeo(g);
  cam.updateMatrixWorld();
  tinyEls.forEach((b,i)=>{const h=hs[i];if(!h||h.userData.i===act||h.userData.i===0||_seenNav.has(st+':tiny:'+h.userData.i)){b.style.display='none';return;}   // the Game button starts selected: it never needs an arrow
    const p=h.getWorldPosition(new T.Vector3()),w=(h.geometry.parameters||{width:1}).width,i0=h.userData.i;b._i=i0;
    const col=(TINY_COLORS[st]?TINY_COLORS[st]():[])[i0];
    _pv3.set(p.x-w/2+(i0?.155:.225),p.y+.34,p.z-.06).project(cam);
    b.style.left=Math.round((_pv3.x*.5+.5)*innerWidth)+'px';b.style.top=Math.round((-_pv3.y*.5+.5)*innerHeight)+'px';b.style.display='flex';
    const gg=b.querySelector('.g');gg.style.clipPath="path('"+d+"')";if(col!==undefined)gg.style.background='#'+col.toString(16).padStart(6,'0');
    b.querySelectorAll('path').forEach(q=>q.setAttribute('d',d));});
}
function updateNav(){
  const m=(!mv&&NAV_MAP[st])||{};
  ['l','r','f','z','b'].forEach(k=>{const el=navEl[k];if(!el)return;if(m[k]){el.style.display='flex';el.dataset.to=m[k];}else el.style.display='none';});   // main arrows never disappear: only the topic-button arrows do that
  if(!mv&&ZOOM_PT[st]){
    if(st==='c'){setArrDir(navEl.z,'up');placeBioArrow(navEl.z);}
    else{setArrDir(navEl.z,'up');placeArr(navEl.z,...ZOOM_PT[st]);}   // from below, pointing up at the plaque
  }
  if(navEl.play)navEl.play.style.display='none';   // no jump-in arrow (click the painting itself)
  if(navEl.btns)navEl.btns.style.display='none';   // the one big arrow over the buttons is gone: every button gets its own tiny arrow
  updateTiny();
  {const nb=navEl.b;if(nb){if(!mv&&TINY_SETS[st]){nb.style.left='auto';nb.style.right='210px';nb.style.bottom='24px';nb.style.top='auto';}else{nb.style.left='';nb.style.right='';nb.style.bottom='';nb.style.top='';}}}   // return button next to the buttons on the right
}
function goTo(to){
  if(mv||!to||!paths[st]||!paths[st][to])return;
  vgT=0;vidGate(performance.now());
  const zm=(st.length===2&&st[1]==='p')||(to.length===2&&to[1]==='p');   // zoom into / out of a plaque
  if(!zm)kLeanT=0;
  {const kk=paths[st][to];if((st==='s'||st==='sp')&&kk&&kk.kp)kk.kp[0]=[0,kobaton.position.x,kobaton.position.z,kPivot.rotation.y];}
  if(zm){const kk=paths[st][to],kx=kobaton.position.x,kz=kobaton.position.z;if(kk){kk.kp=[[0,kx,kz,kTargetYaw],[1,kx,kz,kTargetYaw]];kk.still=1;}}   // Kobaton does not move or walk while the camera zooms
  mv={k:paths[st][to],to,t:performance.now()};
  updateNav();
  requestAnimationFrame(tick);
}
['l','r','f','z','b'].forEach(k=>{const el=navEl[k];if(el)el.addEventListener('click',e=>{e.stopPropagation();goTo(el.dataset.to);});});
if(navEl.play)navEl.play.addEventListener('click',e=>{e.stopPropagation();if(st==='lp')jumpIn(JG);else if(st==='mp'&&JM.url)jumpIn(JM);else if(st==='gp')jumpIn(JGL);});
let _bIdx=0;
if(navEl.btns)navEl.btns.addEventListener('click',e=>{e.stopPropagation();_bIdx=(_bIdx+1)%6;if(TINY_SETS[st])pressSt(_bIdx%TINY_SETS[st]().length);});

// optional hand-placed arrow offsets (the ?edit editor lets you drag the arrows; saved in layout.json under "ui")
const UI_OFF=(LAYOUT&&LAYOUT.ui)||{};
const _updateNav=updateNav;
updateNav=function(){_updateNav();const o=UI_OFF[st];if(o)Object.keys(o).forEach(id=>{const el=document.getElementById(id);if(el&&el.style.display!=='none'){el.style.left=(parseFloat(el.style.left||'0')+o[id][0])+'px';el.style.top=(parseFloat(el.style.top||'0')+o[id][1])+'px';}});};
