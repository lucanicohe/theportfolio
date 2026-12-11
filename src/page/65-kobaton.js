

// ---- ACCURATE LOW-POLY KOBATON (Lathe silhouette + painted back/wings/tail) ----
const kobaton = new T.Group();
const kPivot = new T.Group();kPivot.rotation.order='YXZ';
kobaton.add(kPivot);

const kLav = new T.MeshStandardMaterial({ color: 0xcdc6df, roughness: .85 });
const kOrg = new T.MeshStandardMaterial({ color: 0xe07f28, roughness: .8 });
const kYel = new T.MeshStandardMaterial({ color: 0xf7c500, roughness: .7 });

const kAdd = (g, m, x=0, y=0, z=0, rx=0, ry=0, rz=0, p=kPivot) => {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = false; o.receiveShadow = false;   // no shadow-map shadows on him: nothing flickers while he walks, the soft blob below is his shadow
  p.add(o); return o;
};

// SM64 blob shadow: soft round gradient (smooth edge, no polygon outline)
const kShT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(0,0,0,.52)');r.addColorStop(.55,'rgba(0,0,0,.42)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;})();
const kShadow = new T.Mesh(
  new T.PlaneGeometry(1.1, 1.1),
  new T.MeshBasicMaterial({ map: kShT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
);
kShadow.rotation.x = -PI2; kShadow.position.y = .02;
kobaton.add(kShadow);

// Seamless head + neck + bell body via LatheGeometry + collar texture
const bodyT = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#cdc6df'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e07f28';
  g.fillRect(0, h*.41, w*.4, h*.055);
  g.fillRect(w*.6, h*.41, w*.4, h*.055);
});
const prof = [
  [0, .20], [.34, .21], [.42, .27], [.40, .42], [.33, .60], [.22, .75],
  [.20, .80], [.29, .92], [.32, 1.07], [.26, 1.22], [.14, 1.32], [0, 1.35]
].map(([r, y]) => new T.Vector2(r, y));
const bodyM = new T.MeshStandardMaterial({ map: bodyT, roughness: .85 });
const lg = new T.LatheGeometry(prof, 14), lIdx = lg.index.array, lNp = prof.length;
const lPart = f => { const g = new T.BufferGeometry(); ['position','normal','uv'].forEach(n => g.setAttribute(n, lg.attributes[n]));
  const a = []; for (let k = 0; k < lIdx.length; k += 3) { const j = Math.min(lIdx[k]%lNp, lIdx[k+1]%lNp, lIdx[k+2]%lNp); if (f(j)) a.push(lIdx[k], lIdx[k+1], lIdx[k+2]); }
  g.setIndex(a); return g; };
kAdd(lPart(j => j < 6), bodyM, 0, 0, 0, 0, -PI2, 0);
kAdd(new T.SphereGeometry(.2, 10, 8), kLav, 0, .84, 0);
const headG = new T.Group(); headG.position.set(0, .8, 0); kPivot.add(headG);
kAdd(lPart(j => j >= 6), bodyM, 0, -.8, 0, 0, -PI2, 0, headG);

// Eyes + beak on front of head (+Z) — pure 3D white spheres + 3D ^ arcs + rounded yellow beak (no UV glitches)
const eyeW = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .4 });
const eyeArc = new T.MeshBasicMaterial({ color: 0x181818 });
[-1, 1].forEach(s => {
  const eg = new T.Group(); eg.position.set(s*.082, .32, .275); eg.rotation.y = s*.18;
  const ball = new T.Mesh(new T.SphereGeometry(.086, 12, 10), eyeW);
  ball.scale.set(1, 1, .45); eg.add(ball);
  const arc = new T.Mesh(new T.TorusGeometry(.036, .01, 6, 10, PI), eyeArc);
  arc.position.set(0, -.005, .04); eg.add(arc);
  headG.add(eg);
});
const beak = kAdd(new T.SphereGeometry(.12, 10, 8), kYel, 0, .2, .31, 0, 0, 0, headG);
beak.scale.set(1.25, .72, 1.3);

// Curved wings hugging sides with 3 orange stripes (matching back-view photo)
const wingT = ctex(128, 128, (g, w, h) => {
  g.fillStyle = '#cdc6df'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e07f28'; g.lineWidth = 10; g.lineCap = 'round';
  [36, 62, 88].forEach(x => { g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 102); g.stroke(); });
});
const wingM = new T.MeshStandardMaterial({ map: wingT, roughness: .85 });
const kWings = [-1, 1].map(s => {
  const wG = new T.Group(); wG.position.set(s*.26, .74, 0); kPivot.add(wG);
  const w = kAdd(new T.SphereGeometry(.17, 10, 7), wingM, s*.12, -.19, -.02, 0, 0, s*.32, wG);
  w.scale.set(.52, 1.45, .75);
  return wG;
});

// Orange tail on back center (-Z) with lavender zigzag stripe (matching back-view photo)
const tailT = ctex(128, 128, (g, w, h) => {
  g.fillStyle = '#e07f28'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#cdc6df'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(w*.58, 28); g.lineTo(w*.38, 62); g.lineTo(w*.62, 66); g.lineTo(w*.42, 102); g.stroke();
});
const kTail = new T.Group(); kTail.position.set(0, .38, -.37); kPivot.add(kTail);
const tSh = new T.Shape();
tSh.moveTo(-.07, 0); tSh.lineTo(.07, 0); tSh.lineTo(.14, .34); tSh.lineTo(.07, .29);
tSh.lineTo(0, .37); tSh.lineTo(-.07, .29); tSh.lineTo(-.14, .34); tSh.closePath();
kAdd(new T.ExtrudeGeometry(tSh, { depth: .04, bevelEnabled: false }), new T.MeshStandardMaterial({ map: tailT, roughness: .8 }), 0, 0, 0, -.32, 0, 0, kTail);

// Yellow legs & big rounded orange shoes
const kLegs = [-1, 1].map(s => {
  const lG = new T.Group(); lG.position.set(s*.15, .21, 0); kPivot.add(lG);
  kAdd(new T.CylinderGeometry(.032, .032, .16, 6), kYel, 0, -.07, 0, 0, 0, 0, lG);
  const shoe = kAdd(new T.SphereGeometry(.15, 10, 6), kOrg, 0, -.15, .06, 0, 0, 0, lG);
  shoe.scale.set(.85, .42, 1.35);
  return lG;
});

add(kobaton);
// ---- rigged Kobaton: assets/kobaton.gltf + kobaton.bin + kobaton.webp are loaded as separate files (edit/re-export them any time). The old procedural parts stay as a fallback and as invisible "drivers": their rotations are copied onto the real bones every frame ----
(function(){
const old=[];kobaton.traverse(o=>{if(o.isMesh&&o!==kShadow)old.push(o);});
old.forEach(o=>o.visible=false);   // the old procedural bird stays hidden from the start; it only drives the animation (and shows again only if assets/kobaton.gltf fails)
new T.GLTFLoader().load('assets/kobaton.gltf',g=>{
  const mdl=g.scene;mdl.scale.setScalar(1.2);kPivot.add(mdl);
  mdl.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.frustumCulled=false;}});
  old.forEach(o=>o.visible=false);
  const B={},AX=new T.Vector3(1,0,0),AY=new T.Vector3(0,1,0),AZ=new T.Vector3(0,0,1),q=new T.Quaternion(),pi=new T.Quaternion();
  ['neck','upper','wing_R','wing_L','leg_R','leg_L','foot_R','foot_L','rump'].forEach(n=>{const b=mdl.getObjectByName(n);if(!b)return;const pq=new T.Quaternion();for(let p=b.parent;p&&p!==mdl;p=p.parent)pq.premultiply(p.quaternion);B[n]={b,r:b.quaternion.clone(),pq};});
  function rot(n,ax,a){const o=B[n];if(!o)return;pi.copy(o.pq).invert();q.setFromAxisAngle(ax,a).premultiply(pi).multiply(o.pq);o.b.quaternion.copy(q).multiply(o.r);}
  function sync(){
    const fl=(kWings[0].rotation.z-.15)*2;
    rot('wing_R',AZ,-fl);rot('wing_L',AZ,fl);
    rot('leg_R',AX,kLegs[0].rotation.x);rot('leg_L',AX,kLegs[1].rotation.x);
    rot('foot_R',AX,-.6*kLegs[0].rotation.x);rot('foot_L',AX,-.6*kLegs[1].rotation.x);
    const tt=performance.now()/650;rot('neck',AX,headG.rotation.x+Math.sin(tt*.7)*.025);rot('upper',AZ,Math.sin(tt)*.02);rot('rump',AY,kTail.rotation.y*1.5);
  }
  PRE.push(sync);
  console.log('Kobaton v4 model loaded');sync();markReady('k');
},undefined,e=>{console.warn('assets/kobaton.gltf failed to load (open the page through a local web server, not file://). Using the old model.',e);old.forEach(o=>o.visible=true);markReady('k');});
})();

