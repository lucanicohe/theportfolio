
// Paintings
let bioPlaqueMesh;
const pLuca=ctex(1024,1464,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#030c16');gr.addColorStop(1,'#0a2a44');g.fillStyle=gr;g.fillRect(0,0,w,h);const rg=g.createRadialGradient(w/2,h*.55,10,w/2,h*.55,w*.7);rg.addColorStop(0,'rgba(60,160,255,.28)');rg.addColorStop(1,'rgba(60,160,255,0)');g.fillStyle=rg;g.fillRect(0,0,w,h);});
pLuca.wrapS=pLuca.wrapT=T.ClampToEdgeWrapping;
pLuca.encoding=T.sRGBEncoding;
(function(){   // portrait image: assets/notuse.jpg (user-provided); subject_clean.png is no longer used
  const tryLoad=list=>{if(!list.length){console.warn('notuse.jpg not found in assets/');return;}
    const png=new Image();
    png.onload=()=>{const c=pLuca.image,g=c.getContext('2d'),k=Math.min(c.width/png.width,c.height*.9/png.height),w=png.width*k,h=png.height*k,x0=(c.width-w)/2,y0=(c.height-h)/2-c.height*.02;
 const bg=g.createLinearGradient(0,0,0,c.height);bg.addColorStop(0,'#020a14');bg.addColorStop(1,'#051a2c');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
 const o=document.createElement('canvas');o.width=Math.round(w);o.height=Math.round(h);const q=o.getContext('2d');q.drawImage(png,0,0,w,h);
 q.globalCompositeOperation='source-atop';q.fillStyle='rgba(40,200,255,.8)';q.fillRect(0,0,w,h);q.fillStyle='rgba(0,30,60,.45)';for(let y=0;y<h;y+=5)q.fillRect(0,y,w,2);
 g.save();g.globalCompositeOperation='lighter';const gy=y0+h,rg=g.createRadialGradient(c.width/2,gy,5,c.width/2,gy,w*.7);rg.addColorStop(0,'rgba(60,220,255,.6)');rg.addColorStop(1,'rgba(60,220,255,0)');g.fillStyle=rg;g.save();g.translate(0,gy);g.scale(1,.18);g.translate(0,-gy);g.fillRect(0,gy-w,c.width,w*2);g.restore();
 g.shadowColor='rgba(80,220,255,1)';g.shadowBlur=40;g.drawImage(o,x0,y0);g.shadowBlur=14;g.drawImage(o,x0,y0);g.restore();
 g.fillStyle='rgba(80,200,255,.05)';for(let y=0;y<c.height;y+=6)g.fillRect(0,y,c.width,2);pLuca.needsUpdate=true;};   // hologram on a dark panel, drawn twice so it is a little more visible
    png.onerror=()=>tryLoad(list.slice(1));
    png.src=list[0];};
  
})();


// ---- hologram of Luca in the intro frame (dark panel behind)
const HOLO_U={uT:{value:0}};
(function(){
  const x=0,z=-6.8,H=3.0,W=H*225/729,y0=1.22+.49;   // on top of the pedestal cube in the alcove (museum.glb)
  const tex=new T.TextureLoader().load('assets/hologram.webp',()=>{try{ren.render(scene,cam);}catch(e){}});
  const mat=new T.ShaderMaterial({uniforms:{map:{value:tex},uT:HOLO_U.uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform sampler2D map;uniform float uT;
  float h(float n){return fract(sin(n*91.3458)*47453.5453);}
  void main(){
    float row=floor(vUv.y*170.);
    float gb=step(.985,h(floor(uT*7.)+floor(vUv.y*14.)));            // short horizontal glitch bands
    vec2 uv=vUv+vec2(gb*(h(row+uT)-.5)*.06+sin(vUv.y*40.+uT*3.)*.002,0.);
    vec4 t=texture2D(map,uv);
    float l=t.r;
    float sc=.82+.18*step(.5,fract(vUv.y*170.));                        // horizontal scanlines
    sc*=.92+.08*h(row+floor(uT*24.));
    float fl=.82+.18*sin(uT*47.)*sin(uT*13.)+.06*h(floor(uT*30.));    // flicker
    float cyc=mod(uT,5.5),p=clamp(cyc/1.3,0.,1.),act=step(cyc,1.3);   // one line, from time to time, top to bottom
    float beam=act*exp(-pow((vUv.y-(1.-p))*55.,2.));
    vec3 col=mix(vec3(.05,.45,.75),vec3(.35,.82,1.),l);
    col=mix(col,vec3(.8,.95,1.),beam);
    float a=t.a*clamp((.7+.55*l)*sc*fl+beam*.5,0.,1.4)*smoothstep(0.,.012,vUv.y);
    gl_FragColor=vec4(col*a,a);}`});
  const m=new T.Mesh(new T.PlaneGeometry(W,H),mat);m.position.set(x,y0+H/2,z);m.renderOrder=5;add(m);
  
  PRE.push(()=>{HOLO_U.uT.value=performance.now()/1000;});
})();
