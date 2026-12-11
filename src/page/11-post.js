// ---- POST: soft bloom on lamp glass + a slight vignette + dither (?nopost turns it off, ?post=1 forces it on a weak GPU) ----
// The scene is drawn into a half-float target (tone mapping stays inside the materials, so the look is the same as before). Only things brighter than white (lamp lenses, sconce glass) bloom;
// walls and floors never do, so there is no milky haze. They are blurred over 4 small mips and added back; one last pass adds the vignette + sRGB + 1/255 dither (kills banding on the soft gradients).
// Any failure (no half-float support, incomplete target, exception) switches it off and the plain render takes over. At the lowest resolution step on a slow frame it switches itself off too.
(function(){
  if(QS.has('nopost')||(WEAK_GPU&&!QS.has('post')))return;
  try{
    const gl=ren.getContext(),gl2=ren.capabilities.isWebGL2,ex=ren.extensions;
    if(!(gl2?(ex.has('EXT_color_buffer_float')||ex.has('EXT_color_buffer_half_float')):(ex.has('OES_texture_half_float')&&ex.has('EXT_color_buffer_half_float'))))return;
    const base={minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,type:T.HalfFloatType};
    const mk=(w,h,depth,ms)=>{const o=Object.assign({depthBuffer:depth,stencilBuffer:false},base);return ms?new T.WebGLMultisampleRenderTarget(w,h,o):new T.WebGLRenderTarget(w,h,o);};
    const complete=rt=>{ren.setRenderTarget(rt);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;ren.setRenderTarget(null);return ok;};
    // three r128 gives every render target without a depth texture a 16-bit depth buffer (DEPTH_COMPONENT16). With post on, that made thin things that sit 2-5 mm in front of something
    // (plaque face vs its frame/backing, painting mats, button rows) z-fight into diagonal stripes, or let the grey frame win completely. Promote it to 24-bit: ~256x finer, same cost.
    {const D16=gl.DEPTH_COMPONENT16,D24=gl.DEPTH_COMPONENT24,rs=gl.renderbufferStorage,rsm=gl.renderbufferStorageMultisample;
     gl.renderbufferStorage=function(t,f,w,h){return rs.call(this,t,f===D16?D24:f,w,h);};
     if(rsm)gl.renderbufferStorageMultisample=function(t,s,f,w,h){return rsm.call(this,t,s,f===D16?D24:f,w,h);};}
    let rt=null;
    if(gl2&&AA){rt=mk(64,64,true,true);rt.samples=4;if(!complete(rt)){rt.dispose();rt=null;}}   // same MSAA the plain canvas had
    if(!rt){rt=mk(64,64,true,false);if(!complete(rt))return;}
    const mips=[0,1,2,3].map(()=>mk(8,8,false,false));
    const V=new T.Vector2(),pass=new T.Scene(),oc=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));
    const quad=new T.Mesh(g,null);quad.frustumCulled=false;pass.add(quad);
    const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
    const sm=(fs,u,defs,blend)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:u,defines:defs||{},depthTest:false,depthWrite:false,toneMapped:false,blending:blend||T.NoBlending});
    const DOWN=sm('uniform sampler2D tIn;uniform vec2 uT;uniform float uThr;uniform float uKnee;varying vec2 vUv;'+
      'vec3 pre(vec3 c){float b=max(c.r,max(c.g,c.b));float s=clamp(b-uThr+uKnee,0.0,2.0*uKnee);s=s*s/(4.0*uKnee+1e-4);return c*(max(s,b-uThr)/max(b,1e-4));}'+
      'void main(){vec3 a=texture2D(tIn,vUv+uT*vec2(-1.,-1.)).rgb,b=texture2D(tIn,vUv+uT*vec2(1.,-1.)).rgb,c=texture2D(tIn,vUv+uT*vec2(-1.,1.)).rgb,d=texture2D(tIn,vUv+uT*vec2(1.,1.)).rgb;'+
      '\n#ifdef BRIGHT\n a=pre(a);b=pre(b);c=pre(c);d=pre(d);\n#endif\n gl_FragColor=vec4((a+b+c+d)*0.25,1.0);}',
      {tIn:{value:null},uT:{value:new T.Vector2()},uThr:{value:1.0},uKnee:{value:.12}},{BRIGHT:1});
    const DOWN2=DOWN.clone();delete DOWN2.defines.BRIGHT;DOWN2.defines={};
    const UP=sm('uniform sampler2D tIn;uniform vec2 uT;uniform float uW;varying vec2 vUv;'+
      'void main(){vec3 s=texture2D(tIn,vUv+uT*vec2(-1.,-1.)).rgb+2.*texture2D(tIn,vUv+uT*vec2(0.,-1.)).rgb+texture2D(tIn,vUv+uT*vec2(1.,-1.)).rgb+2.*texture2D(tIn,vUv+uT*vec2(-1.,0.)).rgb+4.*texture2D(tIn,vUv).rgb+2.*texture2D(tIn,vUv+uT*vec2(1.,0.)).rgb+texture2D(tIn,vUv+uT*vec2(-1.,1.)).rgb+2.*texture2D(tIn,vUv+uT*vec2(0.,1.)).rgb+texture2D(tIn,vUv+uT*vec2(1.,1.)).rgb;gl_FragColor=vec4(s*(uW/16.0),1.0);}',
      {tIn:{value:null},uT:{value:new T.Vector2()},uW:{value:1}},{},T.AdditiveBlending);
    const FIN=sm('uniform sampler2D tScene;uniform sampler2D tBloom;uniform float uBloom;uniform float uVig;uniform float uAsp;varying vec2 vUv;'+
      'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'+
      'void main(){vec3 c=texture2D(tScene,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom;'+
      'vec2 q=(vUv-.5)*vec2(uAsp,1.0);float d=length(q)/length(vec2(uAsp,1.0)*.5);c*=1.0-uVig*smoothstep(.42,1.08,d);'+
      'gl_FragColor=vec4(c,1.0);\n#include <encodings_fragment>\n gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)/255.0;}',
      {tScene:{value:null},tBloom:{value:null},uBloom:{value:.9},uVig:{value:.26},uAsp:{value:1}});
    let W=0,H=0;
    const draw=(mat,target)=>{quad.material=mat;ren.setRenderTarget(target);ren.rawRender(pass,oc);};
    const sizeTo=(w,h)=>{W=w;H=h;rt.setSize(w,h);mips.forEach((m,i)=>m.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1))));};
    const off=why=>{if(POST){POST.on=false;}ren.info.autoReset=true;ren.setRenderTarget(null);ren.autoClear=true;if(why)console.warn('post-processing off:',why);};
    POST={on:true,rt,
      run(){
        try{
          if(PR<=PR_MIN+1e-3&&pA>ADAPT_MS*1.15&&!QS.has('post')){off('slow at the lowest resolution');ren.rawRender(scene,cam);return;}   // nothing left to give: plain render
          ren.getDrawingBufferSize(V);const w=V.x|0,h=V.y|0;if(w!==W||h!==H)sizeTo(w,h);
          ren.info.reset();ren.info.autoReset=false;
          ren.setRenderTarget(rt);ren.rawRender(scene,cam);                       // the scene (tone mapped, linear)
          const ac=ren.autoClear;
          DOWN.uniforms.tIn.value=rt.texture;DOWN.uniforms.uT.value.set(1/W,1/H);draw(DOWN,mips[0]);   // bright pass + half size
          for(let i=1;i<4;i++){DOWN2.uniforms.tIn.value=mips[i-1].texture;DOWN2.uniforms.uT.value.set(1/mips[i-1].width,1/mips[i-1].height);draw(DOWN2,mips[i]);}
          ren.autoClear=false;                                                    // upsample: add each smaller mip into the bigger one
          for(let i=3;i>0;i--){UP.uniforms.tIn.value=mips[i].texture;UP.uniforms.uT.value.set(1/mips[i].width,1/mips[i].height);UP.uniforms.uW.value=i===3?.9:1.0;draw(UP,mips[i-1]);}
          ren.autoClear=ac;
          FIN.uniforms.tScene.value=rt.texture;FIN.uniforms.tBloom.value=mips[0].texture;FIN.uniforms.uAsp.value=W/H;
          draw(FIN,null);
        }catch(e){off(e&&e.message);try{ren.rawRender(scene,cam);}catch(e2){}}
      }};
    // materials are compiled for the target they will be drawn into, so compile into the post target too (no hitch when the interior first appears)
    const _c=ren.compile.bind(ren);ren.compile=(s,c)=>{if(POST&&POST.on){ren.setRenderTarget(rt);try{_c(s,c);}finally{ren.setRenderTarget(null);}}else _c(s,c);};
    window.__post=POST;
  }catch(e){POST=null;ren.setRenderTarget(null);console.warn('post-processing unavailable:',e);}
})();
