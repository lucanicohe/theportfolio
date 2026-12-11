

// Low-poly skeleton slumped against right wall (replaces right painting)
(function(){
  const sk=new T.Group();
  sk.position.set(12,F+.02,-5.62);
  const bone=new T.MeshStandardMaterial({color:0xe5d7bc,roughness:.78,metalness:.02,flatShading:true});
  const dark=new T.MeshStandardMaterial({color:0x241c16,roughness:.9,flatShading:true});
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const part=(g,x,y,z,rx=0,ry=0,rz=0,m=bone,p=sk)=>{
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);
    o.castShadow=true;o.receiveShadow=true;p.add(o);return o;
  };
  const limb=(a,b,r1,r2,p=sk)=>{
    const d=b.clone().sub(a),len=d.length();
    const o=new T.Mesh(new T.CylinderGeometry(r2,r1,len,5),bone);
    o.position.copy(a).add(b).multiplyScalar(.5);
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    o.castShadow=true;o.receiveShadow=true;p.add(o);return o;
  };
  const joint=(a,r,p=sk)=>part(new T.DodecahedronGeometry(r,0),a.x,a.y,a.z,0,0,0,bone,p);

  // Pelvis sitting on floor
  part(new T.CylinderGeometry(.25,.19,.22,6),0,.11,.02,-.18,0,0);

  // Upper body leaning back against wall
  const torso=new T.Group();torso.position.set(0,.18,0);torso.rotation.x=-.32;sk.add(torso);
  for(let i=0;i<7;i++) part(new T.CylinderGeometry(.06,.07,.12,5),0,.06+i*.13,0,0,0,0,bone,torso);
  part(new T.BoxGeometry(.07,.44,.05),0,.62,.17,-.08,0,0,bone,torso); // sternum
  for(let i=0;i<5;i++){ // ribs connected from spine to sternum
    const y=.44+i*.09,w=.22-(i===0||i===4?.035:0);
    [-1,1].forEach(s=>{
      limb(V(0,y,0),V(s*w,y,.08),.022,.02,torso);
      limb(V(s*w,y,.08),V(s*.03,y,.17),.02,.018,torso);
    });
  }
  [-1,1].forEach(s=>{ // clavicles + shoulders
    const sh=V(s*.36,.84,.04);
    limb(V(0,.85,.02),sh,.03,.032,torso);
    joint(sh,.055,torso);
  });

  // Skull connected on top of neck
  const head=new T.Group();head.position.set(0,.98,.02);head.rotation.set(.2,.16,-.22);torso.add(head);
  part(new T.IcosahedronGeometry(.21,1),0,.09,0,0,0,0,bone,head);
  part(new T.BoxGeometry(.19,.11,.17),0,-.06,.06,0,0,0,bone,head);
  part(new T.BoxGeometry(.17,.065,.15),0,-.14,.05,.15,0,0,bone,head);
  [-1,1].forEach(s=>part(new T.BoxGeometry(.065,.055,.04),s*.065,.05,.18,0,0,0,dark,head));
  part(new T.ConeGeometry(.025,.05,3),0,-.01,.19,0,0,0,dark,head);

  // Arms: shoulder (in sk space) -> elbow -> wrist on floor -> hand/fingers on floor
  torso.updateMatrixWorld(true);
  [-1,1].forEach(s=>{
    const sh=V(s*.36,.84,.04).applyMatrix4(torso.matrixWorld);
    const el=V(s*.44,.42,.24);
    const wr=V(s*.46,.04,.46);
    limb(sh,el,.042,.034); joint(el,.05);
    limb(el,wr,.034,.026); joint(wr,.038);
    const hx=wr.x,hz=wr.z+.08;
    part(new T.BoxGeometry(.1,.035,.13),hx,.02,hz,0,-s*.18,0);
    for(let f=-1;f<=1;f++) limb(V(hx+f*.03,.02,hz+.05),V(hx+f*.04,.015,hz+.15),.01,.007);
  });

  // Legs: hip -> knee -> ankle -> foot on floor
  [-1,1].forEach(s=>{
    const hip=V(s*.18,.12,.04),kn=V(s*.28,.08,.76),an=V(s*.33,.06,1.44);
    joint(hip,.065); limb(hip,kn,.052,.042);
    joint(kn,.058);  limb(kn,an,.042,.032);
    joint(an,.042);  part(new T.BoxGeometry(.11,.2,.07),an.x,.1,an.z+.06,-.15,s*.16,0);
  });

  // the skeleton is static: join its ~170 small meshes into 2 (one per material) = 2 draw calls instead of ~170
  sk.updateMatrixWorld(true);const grp=new Map(),old=[];
  sk.traverse(o=>{if(!o.isMesh)return;old.push(o);const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!grp.has(o.material))grp.set(o.material,[]);grp.get(o.material).push(g);});
  old.forEach(o=>o.geometry.dispose());while(sk.children.length)sk.remove(sk.children[0]);
  sk.position.set(0,0,0);sk.rotation.set(0,0,0);sk.updateMatrixWorld(true);
  grp.forEach((gs,m)=>{const mg=T.BufferGeometryUtils.mergeBufferGeometries(gs,false),o=new T.Mesh(mg,m);o.castShadow=o.receiveShadow=true;sk.add(o);});
  add(sk);
})();

// Museum plaque above the skeleton (horizontal, no headers — Japanese then English text)
const skJP="日本では「プログラミング」と「コーディング」の違いがあまり知られていません。プログラミングは制作の過程全体、コーディングはコードを書くことだけです。コーダーをお探しなら、それは私ではありません。",
  skEN="In Japan, “programming” and “coding” are often treated as the same thing. Programming covers the whole process of making something; coding is only writing code. If you are looking for a coder, that is not me.";
let plaqueMesh=museumCard(
  12,F+2.6,2.85,1.38,1024,496,
  '','',
  skJP,
  '','',
  skEN,
  1.15,'','','','','',false,false,1,'plaque.skeleton'
);
plaqueMesh.userData.fit([[skJP,skEN,'','','','']],F+2.6);

const lHit=plane(6.6,4.9,-12,F+2.35,-5.9,0,0,new T.MeshBasicMaterial({visible:false}));
const bioHit=plane(BIO.W+.15,BIO.H+.15,BIO.x,BIO.base+BIO.H/2,-5.82,0,BIO.rot,new T.MeshBasicMaterial({visible:false}));
function syncBioUi(){bioHit.position.set(BIO.x,bioHit.position.y,BIO.z+.03);bioHit.rotation.y=BIO.rot;bioFrame();}   // ?edit moved the bio stand: keep its click plane and zoom camera in sync
const rHit=plane(3.4,2.2,12,F+2.6,-5.9,0,0,new T.MeshBasicMaterial({visible:false}));
