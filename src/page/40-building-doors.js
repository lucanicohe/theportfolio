
// ---- building constants (used by the code-driven parts) ----
const XN=-20.055,HW=3.855,HH=4.8,HZ=-12,IW=HW;   // opening = room width: x -23.91 … -16.2 (7.71 wide), right after Goliath 9000   // hallway behind the wall for the statue: opening 6 wide, 4.8 high, 14 deep
[XN,XN-16,XN-32].forEach(cx=>{const l=new T.PointLight(0xffe0a0,.45,24,2);l.position.set(cx,F+4,-9.5);add(l);});   // one soft light in each recess room (statue room, golem room, dance room)
// Doors
const bronze=std({color:0x3a2a1c,roughness:.4,metalness:.8});
const brass=std({color:0xf2b52c,roughness:.25,metalness:.9});
const glassM=new T.MeshStandardMaterial({color:0xb8d8f0,transparent:true,opacity:.35,roughness:.05,metalness:.15,side:T.DoubleSide,depthWrite:false});
const doors=[];
function leaf(hx,s){
  const g=new T.Group();g.position.set(hx,F,5.3);
  const bar=(w,h,x,y)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,.12),bronze);o.position.set(s*x,y,0);g.add(o);};
  bar(.16,3.8,.08,1.9);bar(.16,3.8,1.97,1.9);bar(2.05,.18,1.025,3.71);bar(2.05,.5,1.025,.25);
  const gl=new T.Mesh(new T.PlaneGeometry(1.75,2.95),glassM);gl.position.set(s*1.025,2,.07);gl.renderOrder=2;g.add(gl);
  const hd=new T.Mesh(new T.BoxGeometry(.06,.9,.06),brass);hd.position.set(s*1.78,1.9,.1);g.add(hd);
  add(g);doors.push({g,s});
}
leaf(-2.1,1);leaf(2.1,-1);

