// ---- EXACT PREVIOUS CAMERA SYSTEM + KOBATON IN FOREGROUND ----
const Y=F+1.7,YC=F+1.95;
const ENT=[[0,0,1.73,23.4,0,.1],[.4545,0,1.75,14.3,0,.1],[.6255,0,Y,9.8,0,0],[.78,0,Y,5.6,0,0],[1,0,YC,-1.9,0,-.02]];
const R=[[0,0,YC,-1.9,0,-.02],[.3,4.0,Y,-1.8,-.22,0],[.7,8.5,Y,-1.7,-.18,0],[1,12,Y,-1.6,0,-.02]];
const L=[[0,0,YC,-1.9,0,-.02],[.3,-4.0,Y,-1.4,.22,0],[.7,-8.5,Y,-.9,.18,0],[1,-12,Y,-.5,0,0]];
const BR=[[0,12,Y,-1.6,0,-.02],[.3,8.5,Y,-1.7,.22,0],[.7,4.0,Y,-1.8,.18,0],[1,0,YC,-1.9,0,-.02]];
const BL=[[0,-12,Y,-.5,0,0],[.3,-8.5,Y,-.9,-.22,0],[.7,-4.0,Y,-1.4,-.18,0],[1,0,YC,-1.9,0,-.02]];
const OUT=[[0,0,YC,-1.9,0,-.02],[.07,0,Y,-1.7,PI,0],[.261,0,Y,5.6,PI,0],[.392,0,Y,9.8,PI,0],[.533,0,1.75,14.3,PI,.05],[.93,0,1.73,23.4,PI,.1],[1,0,1.73,23.4,0,.1]];
// ---- ONE recipe for the plaque zoom (left / center / right): camera + Kobaton walk up to the plaque ----
const ZREST={l:[-12,Y,-.5,0,0],s:[-20,Y,-.5,0,0],m:[-28,Y,-.5,0,0],d:[DX,Y,-1.8,0,0],g:[-44,Y,-.5,0,0],e:[EX,Y,-1.8,0,0],q:[-60,Y,-.5,0,0],c:[0,YC,-1.9,0,-.02],r:[12,Y,-1.6,0,-.02]};      // camera rest pose per spot [x,y,z,yaw,pitch]
const KREST={l:[-13.8,-3.9,2.35],s:[XN+1.6,-3.4,PI],m:[-29.8,-3.9,2.73],d:[DX+1.6,-3.4,PI],g:[-45.8,-3.9,2.73],e:[EX+1.6,-3.4,PI],q:[-61.8,-3.9,2.73],c:[-2.20,-4.9,2.35],r:[10.1,-3.9,2.35]};     // Kobaton rest spot per spot [x,z,yaw] (the section spots stay in the hall, next to their stand)
const KREST0=JSON.parse(JSON.stringify(KREST));   // code defaults, kept for the editor's Reset
Object.keys(KREST).filter(k=>k!=='s').forEach(k=>{const v=layoutEntry('kobaton.rest.'+k);if(v&&v.position){KREST[k][0]=v.position[0];KREST[k][1]=v.position[2];if(v.rotation)KREST[k][2]=v.rotation[1];}});   // layout.json overrides, before the paths copy these values
const wx=o=>{o.updateWorldMatrix(true,false);return o.getWorldPosition(new T.Vector3()).x;};
const ZPLAQUE={q:wx(Q.plaque),g:wx(M.plaque),m:wx(G.plaque),s:wx(SEC.s),d:wx(SEC.d),e:wx(SEC.e),l:wx(vidPlaqueMesh),c:BIO.x,r:wx(plaqueMesh)}; // read from the real plaques (world x: a plaque face lives inside its editable group)
const KOFF=1.1,KZ=-5.2,KYAW=Math.atan2(KOFF,-5.94-KZ);  // he stands KOFF to the LEFT of the plaque centre, facing it
function zoomPair(s,zc0,zk0){
  const px=ZPLAQUE[s],rest=ZREST[s],kr=KREST[s],zc=zc0||[px,F+2.85,-2.7,0,-.25],zk=zk0||[px-KOFF,KZ,KYAW];
  const go=[[0,...rest],[1,...zc]],back=[[0,...zc],[1,...rest]];
  go.kp=[[0,...kr],[1,...zk]];back.kp=[[0,...zk],[1,...kr]];
  go.d=back.d=1600;
  return [go,back];
}
const [LP,BLP]=zoomPair('l',[ZPLAQUE.l-2.1,F+2.2,-2.85,0,.21],[ZPLAQUE.l-4,-5.3,2.45]),[CP,BCP]=zoomPair('c',[0.69,F+1.80,-3.82,-.38,0],[-0.3,-4.3,1.8]),[RP,BRP]=zoomPair('r'),[MP,BMP]=zoomPair('m',[ZPLAQUE.m-2.1,F+2.3,-2.85,0,.23],[ZPLAQUE.m-4,-5.3,2.45]),[GP,BGP]=zoomPair('g',[ZPLAQUE.g-2.1,F+2.2,-2.85,0,.21],[ZPLAQUE.g-4,-5.3,2.45]),[QP,BQP]=zoomPair('q',[ZPLAQUE.q-2.1,F+2.2,-2.85,0,.21],[ZPLAQUE.q-4,-5.3,2.45]),[SP,BSP]=zoomPair('s',[ZPLAQUE.s,F+1.9,-1.6,0,0],[ZPLAQUE.s+2.2,-5.6,PI]),[DP,BDP]=zoomPair('d',[DX,F+1.9,-1.6,0,0],[DX+2.2,-5.6,PI]),[EP,BEP]=zoomPair('e',[EX,F+1.9,-1.6,0,0],[EX+2.2,-5.6,PI]);
function bioFrame(){   // zoom camera looks straight at the plaque, far enough back to show all of it (also on narrow windows); Kobaton keeps his spot next to the camera
  if(typeof bioPlaqueMesh==='undefined'||!bioPlaqueMesh||!CP||!BCP)return;
  const h=bioPlaqueMesh.geometry.parameters.height,cy=BIO.base+h/2,tv=Math.tan(32.5*PI/180),asp=Math.max(.3,cam.aspect||1.78);
  const d=Math.max(h/(2*tv*.74),(BIO.W/.86)/(2*tv*asp));
  const cx=BIO.x+Math.sin(BIO.rot)*d,cz=BIO.z+Math.cos(BIO.rot)*d;
  const kx=-.3+(cx-.69),kz=-4.3+(cz+3.82);
  CP[1]=[1,cx,cy,cz,BIO.rot,0];BCP[0]=[0,cx,cy,cz,BIO.rot,0];
  CP.kp[1]=[1,kx,kz,1.8];BCP.kp[0]=[0,kx,kz,1.8];
}
function bioAfterFit(){   // runs once the plaque text has been measured
  const h=bioPlaqueMesh.geometry.parameters.height;
  bioPlaqueMesh.userData.relayout(h);
  bioHit.geometry.dispose();bioHit.geometry=new T.PlaneGeometry(BIO.W+.15,h+.15);bioHit.position.set(BIO.x,BIO.base+h/2,-5.82);
  bioFrame();if(st==='c'&&!mv)updateNav();
}
const hop=(a,b,v)=>{const k=[[0,...ZREST[a]],[1,...ZREST[b]]];k.kp=[[0,...KREST[a]],...(v?[[.5,...v]]:[]),[1,...KREST[b]]];k.d=2600;return k;};   // v = optional waypoint [x,z,yaw] so Kobaton walks through the recess opening
ENT.d=3500;OUT.d=3000;ENT.lin=OUT.lin=true;
bioFrame();
const paths={o:{c:ENT},c:{r:R,l:L,o:OUT,cp:CP},cp:{c:BCP},r:{c:BR,rp:RP},rp:{r:BRP},l:{c:BL,lp:LP,s:hop('l','s')},lp:{l:BLP},s:{l:hop('s','l'),sp:SP,m:hop('s','m')},sp:{s:BSP},m:{s:hop('m','s'),mp:MP,d:hop('m','d',[DX+2.2,-4.4,PI])},mp:{m:BMP},d:{m:hop('d','m',[DX+2.2,-4.4,PI]),g:hop('d','g',[DX-2.2,-4.4,PI]),dp:DP},dp:{d:BDP},g:{d:hop('g','d',[DX-2.2,-4.4,PI]),gp:GP,e:hop('g','e',[EX+2.2,-4.4,PI])},gp:{g:BGP},e:{g:hop('e','g',[EX+2.2,-4.4,PI]),q:hop('e','q',[EX-2.2,-4.4,PI]),ep:EP},ep:{e:BEP},q:{e:hop('q','e',[EX-2.2,-4.4,PI]),qp:QP},qp:{q:BQP}};
let st='o',mv=null;
const ray=new T.Raycaster(),ptr=new T.Vector2();

function floorY(x,z){
  {const dx=Math.abs(x),dz=Math.abs(z+6.8);if(dx<1.50&&dz<1.50)return F+(dx<1.12&&dz<1.12?(dx<.48&&dz<.48?.47:.29):.24);if(z<-5.99&&z>=-10.19&&dx<=3.6+3.0*(1-(-5.99-z)/4.2))return F;if(z<-10.59&&z>=-16.59&&dx<=4.2)return F;if(dx<=6.6&&z>=-5.99&&z<=-.5)return F;}   // intro bay + platform + dark red room

  if(x>=-66&&x<=24&&z>=-6&&z<=5)return F+.02;   // interior wood floor plane (hall runs x -66 ... 24)
  if(((x>=-41.9&&x<=-30.2)||(x>=-57.9&&x<=-46.2))&&z>=-12&&z<-6)return F+.02;   // marble floor of the golem room and the dance room
  if(x>=-57.85&&x<=4.2&&z>=-16.59&&z<=-12)return F+.02;   // long red room behind them
  if(x>=-4.2&&x<=4.2&&z>=-12&&z<=-10.59)return F+.02;     // the red room in front of it
  if((Math.abs(x)<=13.8&&z<=9.8)||((x<-13.8&&x>=-68)||(x>13.8&&x<=26))&&z<=5.6)return F;          // building base / lobby
  if(Math.abs(x)<=12.6&&z>9.8&&z<=14.3){for(let i=4;i>=0;i--)if(z<=9.8+.9*(5-i))return .2*(i+1);}
  if(Math.abs(x)<=17&&z>14.3&&z<=58)return .03;   // pavement plane
  return 0;
}
// ?edit: handles on Kobaton's rest spots ('s' is the statue-room spot). Drag one, then Export layout.json.
if(EDIT)Object.keys(KREST).filter(k=>k!=='s').forEach(k=>{const p=KREST[k],m=new T.Mesh(new T.SphereGeometry(.09,12,8),new T.MeshBasicMaterial({color:0x35e0ff,depthTest:false,toneMapped:false}));m.renderOrder=30;m.position.set(p[0],floorY(p[0],p[1])+.12,p[1]);scene.add(m);
  editTarget('kobaton.rest.'+k,m,{noLayout:true,def:{position:[KREST0[k][0],m.position.y,KREST0[k][1]],rotation:[0,KREST0[k][2],0],scale:[1,1,1]},
    apply:v=>{if(v.position){p[0]=v.position[0];p[1]=v.position[2];m.position.set(p[0],floorY(p[0],p[1])+.12,p[1]);}if(v.rotation)p[2]=v.rotation[1];},
    read:()=>({position:[p[0],m.position.y,p[1]],rotation:[0,p[2],0],scale:[1,1,1]})});});
const KSTART=[1.6,19.0,-0.35],KSTART0=KSTART.slice();   // Kobaton waits out here before walking in
{const v=layoutEntry('kobaton.start');if(v&&v.position){KSTART[0]=v.position[0];KSTART[1]=v.position[2];if(v.rotation)KSTART[2]=v.rotation[1];}}
if(EDIT){const m=new T.Mesh(new T.SphereGeometry(.09,12,8),new T.MeshBasicMaterial({color:0x6aff8a,depthTest:false,toneMapped:false}));m.renderOrder=30;m.position.set(KSTART[0],floorY(KSTART[0],KSTART[1])+.12,KSTART[1]);scene.add(m);
  editTarget('kobaton.start',m,{noLayout:true,def:{position:[KSTART0[0],m.position.y,KSTART0[1]],rotation:[0,KSTART0[2],0],scale:[1,1,1]},
    apply:v=>{if(v.position){KSTART[0]=v.position[0];KSTART[1]=v.position[2];m.position.set(KSTART[0],floorY(KSTART[0],KSTART[1])+.12,KSTART[1]);}if(v.rotation)KSTART[2]=v.rotation[1];},
    read:()=>({position:[KSTART[0],m.position.y,KSTART[1]],rotation:[0,KSTART[2],0],scale:[1,1,1]})});}

// Kobaton waypoint paths [t, x, z, endYaw] — starts to the right looking directly at camera, then walks in
ENT.kp=[[0,...KSTART],[.45,0,11.5,PI],[.72,0,5.2,PI],[1,...KREST.c]];
OUT.kp=[[0,...KREST.c],[.08,0,2.2,0],[.26,0,8.2,0],[.39,0,12.5,0],[.53,0,17.2,0],[.93,...KSTART],[1,...KSTART]];
R.kp=[[0,...KREST.c],[1,...KREST.r]];
BR.kp=[[0,...KREST.r],[1,...KREST.c]];
L.kp=[[0,...KREST.c],[1,...KREST.l]];
BL.kp=[[0,...KREST.l],[1,...KREST.c]];

let kTargetYaw=-0.35,kLean=0,kLeanT=0;
kPivot.rotation.y=-0.35;
function turnStep(rate){
  let diff=kTargetYaw-kPivot.rotation.y;
  while(diff>PI)diff-=PI*2; while(diff<-PI)diff+=PI*2;
  kPivot.rotation.y+=diff*(1-Math.pow(1-rate,DT));
  kLean+=(kLeanT-kLean)*(1-Math.pow(.92,DT));headG.rotation.x=kLean;
}

function pose(k,u,walking){
  let i=0;while(i<k.length-2&&u>k[i+1][0])i++;
  const a=k[i],b=k[i+1],f=Math.min(1,Math.max(0,(u-a[0])/(b[0]-a[0])));
  cam.position.set(a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f);
  cam.rotation.y=a[4]+(b[4]-a[4])*f;
  cam.rotation.x=(a[5]||0)+((b[5]||0)-(a[5]||0))*f;

  if(k.kp){
    const kp=k.kp; let j=0; while(j<kp.length-2&&u>kp[j+1][0])j++;
    const p1=kp[j],p2=kp[j+1],pf=Math.min(1,Math.max(0,(u-p1[0])/(p2[0]-p1[0])));
    const kx=p1[1]+(p2[1]-p1[1])*pf, kz=p1[2]+(p2[2]-p1[2])*pf;
    const fy=floorY(kx,kz)+.05,cy=kobaton.position.y;kobaton.position.set(kx,walking?cy+(fy-cy)*(1-Math.pow(.82,DT)):fy,kz);
    const sr=.42;kShadow.position.y=Math.max(floorY(kx,kz),floorY(kx+sr,kz),floorY(kx-sr,kz),floorY(kx,kz+sr),floorY(kx,kz-sr))-kobaton.position.y+.02;
    const dx=p2[1]-p1[1], dz=p2[2]-p1[2];
    kTargetYaw=walking&&Math.hypot(dx,dz)>.05?Math.atan2(dx,dz):(pf<.5?p1[3]:p2[3]);
    turnStep(walking?.09:.12);
  }
  const w=walking?Math.sin(kw*3.5):0;
  kLegs[0].rotation.x=w*.55; kLegs[1].rotation.x=-w*.55;
  kWings[0].rotation.z=.15+Math.abs(w)*.18; kWings[1].rotation.z=-.15-Math.abs(w)*.18;
  kPivot.position.y=walking?Math.abs(Math.sin(kw*3.5))*.035:0;
  kPivot.rotation.z=walking?w*.05:0;
  kTail.rotation.y=walking?w*.12:0;headG.rotation.z=0;

  const o=Math.max(0,Math.min(1,(10.5-Math.min(cam.position.z,kobaton.position.z))/3.5));
  doors.forEach(d=>d.g.rotation.y=-d.s*o*o*(3-2*o)*1.45);
}
let lx=0,lz=0,walked=0,kw=0;   // kw = Kobaton's own walked distance (the camera can travel much further than he does, e.g. zooming to the statue plaque)
function tick(now){
  if(!mv)return;
  const u=Math.max(0,Math.min(1,(now-mv.t)/(mv.k.d||3000))),sm=u*u*(3-2*u);
  pose(mv.k,mv.k.lin?.7*u+.3*sm:sm,u<1&&!mv.k.still);
  const d=Math.hypot(cam.position.x-lx,cam.position.z-lz);lx=cam.position.x;lz=cam.position.z;walked+=d;
  if(mv._kl)kw+=Math.hypot(kobaton.position.x-mv._kl.x,kobaton.position.z-mv._kl.z);mv._kl={x:kobaton.position.x,z:kobaton.position.z};
  // (no head-bob: the camera glides smoothly now that the player is the Kobaton character, not a first-person view)
  ren.render(scene,cam);
  if(u<1)requestAnimationFrame(tick);
  else{
    const _sk=mv.k.still,_kl=kLeanT;st=mv.to;if(st==='lp'||st==='rp'||st==='c'||st==='cp'||st==='gp'||st==='mp'||st==='sp'||st==='dp'||st==='ep'||st==='l'||st==='r'||st==='m'||st==='g'||st==='s'||st==='q'||st==='qp')kLeanT=st==='sp'?-.2:st==='s'?-.45:-.6;
    if(_sk)kLeanT=_kl;
    if(mv.k.kp)kTargetYaw=mv.k.kp[mv.k.kp.length-1][3];
    mv=null;updateNav();
    kLegs[0].rotation.x=kLegs[1].rotation.x=kPivot.rotation.z=kPivot.position.y=0;if(typeof kWings!=='undefined'){kWings[0].rotation.z=.2;kWings[1].rotation.z=-.2;}
    ren.render(scene,cam);
  }
}
