// ---- left zoom: click the video frame -> Kobaton jumps into the painting (Mario 64 ripple), then the game loads ----
// ---- Mario 64 painting jump: one config per painting (x = painting centre, url = game, rip = its own water-ripple uniforms) ----
function rippleOn(scr){
  const u={uA:{value:0},uT:{value:0}};
  scr.material.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);sh.fragmentShader='uniform float uA,uT;\n'+sh.fragmentShader.replace('#include <map_fragment>','vec2 q=vUv-.5;float d=length(q),w=sin(d*30.-uT*10.),a=uA*exp(-d*1.6);vec4 texelColor=mapTexelToLinear(texture2D(map,vUv+normalize(q+1e-4)*w*.07*a));diffuseColor*=texelColor;diffuseColor.rgb*=1.+.3*w*a;');};
  scr.material.needsUpdate=true;
  return u;
}
let jh=null;
const JG={k:'l',st:'lp',x:-12.91,url:'https://lucanicohe.github.io/goliath9000/',rip:rippleOn(vidScreen),pose:LP};      // Goliath 9000
const MIKA_URL='https://lucanicohe.github.io/mika/';
const JGL={k:'g',st:'gp',x:-44.91,url:MIKA_URL,rip:rippleOn(M.screen),pose:GP};

const JM={k:'m',st:'mp',x:-28.91,url:'https://lucanicohe.github.io/guiltywebgl/',rip:rippleOn(G.screen),pose:MP};      // Guilty Lane
function jumpIn(c){
  mv={};kLeanT=0;
  const p=kobaton.position,x0=p.x,y0=p.y,z0=p.z,t0=performance.now();
  jh={x:x0,y:y0,z:z0,yw:kPivot.rotation.y,c};
  kTargetYaw=PI;
  (function f(now){
    const t=now-t0,u=Math.min(1,Math.max(0,(t-250)/900)),s=Math.min(1,Math.max(0,(t-1150)/600)),air=u>0&&u<1;
    p.x=x0+(c.x-x0)*u;
    p.z=z0+(-5.5-z0)*u-s;
    p.y=y0+2.6*u+4.8*u*(1-u)-.5*s;
    kPivot.scale.set(1-.3*s,t<250?1-.22*Math.sin(PI*t/250):1-.3*s,1-.3*s);
    kWings[0].rotation.z=air?.15+Math.abs(Math.sin(t*.025))*.6:.15;kWings[1].rotation.z=-kWings[0].rotation.z;
    kLegs[0].rotation.x=kLegs[1].rotation.x=air?-.6:0;
    kShadow.position.y=.02-(p.y-y0);kShadow.visible=t<1300;
    c.rip.uT.value=t/1000;c.rip.uA.value=t>1150?Math.exp(-(t-1150)/1100):0;
    turnStep(.3);ren.render(scene,cam);
    if(t<3200)requestAnimationFrame(f);else{try{sessionStorage.setItem('kobJump',c.k);}catch(e){}location.href=c.url;}
  })(t0);
}
function jumpOut(c){   // back from the game: he pops out of the painting and lands where he stood
  mv={};kLeanT=0;
  const p=kobaton.position,h=jh||(jh={x:p.x,y:p.y,z:p.z,yw:c.pose.kp[1][3],c}),t0=performance.now();
  kTargetYaw=0;kPivot.rotation.y=0;kShadow.visible=false;
  (function f(now){
    const t=now-t0,s=1-Math.min(1,Math.max(0,(t-300)/600)),u=Math.min(1,Math.max(0,(t-900)/900)),air=u>0&&u<1;
    p.x=c.x+(h.x-c.x)*u;
    p.z=-5.5-s+(h.z+5.5)*u;
    p.y=h.y+2.6*(1-u)+4.8*u*(1-u)-.5*s;
    kPivot.scale.set(1-.3*s,1-.3*s,1-.3*s);
    kWings[0].rotation.z=air?.15+Math.abs(Math.sin(t*.025))*.6:.15;kWings[1].rotation.z=-kWings[0].rotation.z;
    kLegs[0].rotation.x=kLegs[1].rotation.x=air?-.6:0;
    kShadow.position.y=.02-(p.y-h.y);kShadow.visible=u>0;
    if(t>1800)kTargetYaw=h.yw;
    c.rip.uT.value=t/1000;c.rip.uA.value=t>250?Math.exp(-(t-250)/1100):0;
    turnStep(.15);ren.render(scene,cam);
    if(t<2600)requestAnimationFrame(f);else{mv=null;c.rip.uA.value=0;kLeanT=-.6;updateNav();}
  })(t0);
}
addEventListener('pageshow',e=>{if(e.persisted&&jh)jumpOut(jh.c);});
