
// ---- crisp canvas texture helper ----
const rnd = (a,b)=>a+Math.random()*(b-a);
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = ANISO();
  return t;
}
// Sky — golden hour warm
const skyT = ctex(256,128,(g,w,h)=>{
  const s=g.createLinearGradient(0,0,0,h);
  s.addColorStop(0,'#6ea8e8');s.addColorStop(.55,'#c8dff4');s.addColorStop(1,'#e4eef8');
  g.fillStyle=s;g.fillRect(0,0,w,h);
  g.fillStyle='#fff';g.globalAlpha=.8;
  for(let i=0;i<10;i++){const x=rnd(0,w),y=rnd(8,30),r=rnd(4,9);[0,1,2].forEach(k=>{g.beginPath();g.arc(x+k*r*.8,y+(k%2),r*(k===1?1.3:.9),0,7);g.fill();});}
  g.globalAlpha=1;
});

// ---- material helpers ----
function std(opts){
  return new T.MeshStandardMaterial(opts);
}
function stdm(map,rough=0.85,metal=0){
  return std({map,roughness:rough,metalness:metal});
}
const add  = o => (scene.add(o),o);
const box  = (w,h,d,x,y,z,m)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);
  o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;return add(o);
};
const plane = (w,h,x,y,z,rx,ry,m)=>{
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m);
  o.position.set(x,y,z);o.rotation.set(rx,ry,0);o.receiveShadow=true;return add(o);
};


// ---- LIGHTING ----
// Warm ambient
const amb = new T.AmbientLight(0xffe0bc, 0.44); add(amb);

// Warm sun — angled, creates shadows
const sun = new T.DirectionalLight(0xffb866, 2.2);
sun.position.set(-20, 35, 20);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048; sun.shadow.mapSize.height = 2048;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
sun.shadow.bias = -0.0005;
add(sun);

// Cool fill from opposite side
const fill = new T.DirectionalLight(0xc0d0ff, 0.3);
fill.position.set(20,-10,-10); add(fill);

// Gallery ceiling spotlights — warm, pointing directly at each exhibit plaque
const spotTargets = [[-9.7,F+2.75,-5.94],[12.0,F+2.6,-5.94],[-25.7,F+2.75,-5.94],[-41.7,F+2.75,-5.94],[-57.7,F+2.75,-5.94],[2.25,F+1.50,-5.85]];   // the plaque spots stay on the plaques
const spotPositions = spotTargets.map(t=>[t[0],F+5.5,t[2]+2.7]);
const LAMP_GLOBES=[];   // ?edit hides them: the editor shows editable light markers instead
spotPositions.forEach((pos,i)=>{
  const sp = new T.SpotLight(0xffd7a3, 2.2, 14, PI/5.3, 1.0, 1.5);   // wide cone + penumbra 1.0 = no visible edge on the frames (matches the baked spots in tools/lights.json)
  sp.position.set(...pos);
  const tObj = new T.Object3D(); tObj.position.set(...spotTargets[i]); scene.add(tObj);
  sp.target = tObj;
  if(i<2){sp.castShadow = true;sp.shadow.mapSize.width = 512; sp.shadow.mapSize.height = 512;}
  add(sp);
  // Visible fixture: small black track-light can aimed at its target, warm lens (not a glowing ball)
  const can=new T.Group();can.position.set(...pos);
  const body=new T.Mesh(new T.CylinderGeometry(.085,.1,.26,14),new T.MeshStandardMaterial({color:0x1a1a1c,roughness:.45,metalness:.6}));
  const lens=new T.Mesh(new T.CircleGeometry(.07,14),new T.MeshBasicMaterial({color:new T.Color(0xfff0d0).multiplyScalar(7),toneMapped:false}));
  body.position.y=-.02;lens.rotation.x=PI/2;lens.position.y=-.151;   // lens faces down the can's axis
  can.add(body,lens);
  can.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),new T.Vector3(...spotTargets[i]).sub(new T.Vector3(...pos)).normalize());   // the can points at the plaque
  const stem=new T.Mesh(new T.CylinderGeometry(.02,.02,.5,6),new T.MeshStandardMaterial({color:0x1a1a1c,roughness:.5,metalness:.5}));stem.position.set(pos[0],pos[1]+.38,pos[2]);add(stem);LAMP_GLOBES.push(stem);
  add(can);LAMP_GLOBES.push(can);
});
// Painting accent lights removed for static frames: additive light-pool decals cost no extra live lights.
// Light pools on the floor and the wall washes are baked (pool_* / wash_* in tools/lights.json); the old additive decals looked flat and were removed.

// ---- SKY ----
const sky=new T.Mesh(new T.SphereGeometry(195,16,10),new T.MeshBasicMaterial({map:skyT,side:T.BackSide,fog:false,depthWrite:false}));
sky.renderOrder=-1;add(sky);
