
// ---- MUSEUM BUILDING: loaded from museum.glb (walls, floors, ceiling, windows, columns, portico, dome, trees, statue room shell) ----
// Edit museum.glb in Blender, export as glTF Binary (.glb) with the same name next to this file, reload the page.
// Name tags in Blender object names: "_nocast" = no shadow cast, "_nomerge" = stays its own object (everything else that shares a material is joined at load for speed).
// Objects named REF_* are only position markers for things that live in this file's code (paintings, plaques, doors, lamps) and are never shown.
(function(){
  const MERGE=true,CELL=QS.has('cell')?+QS.get('cell'):12;   // joined meshes are split in CELL-metre chunks so the camera can skip the ones behind it (?cell=0 = one big mesh per material)
  const BAKE_ON=!/[?&]nobake\b/.test(location.search),LM_S=3.9000000953674316;   // baked lighting: add ?nobake to the address to compare with the live lights
  const fail=e=>{markReady('m');museumReady=true;setTimeout(runLater,0);console.error('assets/museum.glb failed to load (open the page through a local web server, not file://; Open_Gallery.command does that).',e);const d=document.createElement('div');d.style.cssText='position:fixed;left:12px;top:12px;font:14px sans-serif;color:#222;background:#fff;padding:8px 12px;border-radius:6px;z-index:9';d.textContent='museum.glb not found: put it next to this file and open the page through a web server.';document.body.appendChild(d);};
  new T.GLTFLoader().load('assets/museum.glb',gltf=>{
    try{
      const root=gltf.scene,aniso=ANISO(),V=new T.Vector3();
      const gone=[];root.traverse(o=>{if(/^REF_/.test(o.name)||(o.isMesh&&o.material&&o.material.name==='color_c8a870'))gone.push(o);});gone.forEach(o=>o.parent&&o.parent.remove(o));   // color_c8a870 = the thin gold chair rail on top of the wainscot: removed
      // simple painted walls like a modern gallery (?nopaint = the old textured walls): one flat warm grey for every wall material (the lower 'wain_tex' panelling is the same wall, just repainted), a flat off-white ceiling.
      // The lightmap still provides all the shading, so the walls stay smooth and the corner shadows do the work. Colours are sRGB.
      const PAINT=QS.has('nopaint')?{}:{plaster_tex:'#a9a9ab',plaster_tex_2:'#a9a9ab',wain_tex:'#a9a9ab',hall_wall_side_tex:'#a9a9ab',room_wall_back_tex:'#a9a9ab',ceil_tex:'#fbf9f6'},
        FLOOR_TINT=QS.has('nopaint')?{}:{wood_tex:'#f9b184'};   // reference look: plain mid-grey walls, bright plain ceiling, warm orange wood floor (the tint multiplies the plank texture, it keeps the plank lines)
      root.traverse(o=>{if(!o.isMesh)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(mt=>{const c=PAINT[mt.name];if(c&&!mt.userData.painted){mt.userData.painted=1;mt.map=null;mt.color.set(c).convertSRGBToLinear();if(mt.name==='ceil_tex')mt.color.multiplyScalar(2.0);mt.needsUpdate=true;}const ft=FLOOR_TINT[mt.name];if(ft&&!mt.userData.tinted){mt.userData.tinted=1;mt.color.set(ft).convertSRGBToLinear();mt.needsUpdate=true;}});});   // ceiling x2: the baked ceiling is dim, this makes it read bright and plain like the reference
      root.updateMatrixWorld(true);
      const tags=o=>{let n='';for(let p=o;p;p=p.parent)n+=' '+p.name;return n;};
      // the procedural surface textures (tools/make_textures.py) hold real sRGB colours and are decoded as sRGB; the hand-made ones (paintings, signs, lettering, windows) keep being read as plain colour values, exactly as before
      const SRGB_TEX=/^(grass|pavement|lime|plaster|wood|ceil|wain|room_floor_marble|room_dado|room_wall_back|hall_wall_side|column_shaft)/;
      const prep=m=>{
        ['map','emissiveMap'].forEach(k=>{const t=m[k];if(t){t.encoding=(k==='map'&&SRGB_TEX.test(m.name))?T.sRGBEncoding:T.LinearEncoding;t.anisotropy=aniso;t.needsUpdate=true;}});
        if(/^unlit/.test(m.name)){m.toneMapped=false;if(m.name==='unlit_fff1c8')m.color.multiplyScalar(2.2);}   // lamp glass is brighter than white: only the bloom pass reacts to it (11-post.js)
        if(m.name==='room_red')m.color.multiplyScalar(.8);   // deep burgundy, dark like a real gallery room (was x1.7: too bright and flat)
      };
      const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o);});
      const out=new T.Group();out.name='Museum';
      // ---- baked lighting: the museum's walls, floors, ceiling, columns and ground show their texture x a lightmap (lightmaps/ folder) instead of being lit by the live lights.
      // Everything built in this file (frames, plaques, skeleton, doors, Kobaton) and the metal parts keep the live lights, which are the same lights the bake used.
      const bakedList=[];
      if(BAKE_ON&&meshes.some(o=>o.geometry.attributes.uv2)){
        GATE.l=0;let pend=2,anyFail=false;
        // all lightmaps loaded: the baked walls need no live lights, so the shadow maps (sun + 5 spots, sampled per pixel by everything lit live) are switched off
        const lmAll=()=>{if(!anyFail){ren.shadowMap.enabled=false;scene.traverse(o=>{if(o.isLight&&o.castShadow)o.castShadow=false;});lightBudget();}markReady('l');};
        // light count quality ladder: everything still lit live (frames, plaques, paintings, Kobaton) pays for every light per pixel.
        // Only the nearest KS spots and KP points stay on. Ladder 6/4 -> 3/2 -> 2/1; ?ks=&kp= pins a fixed budget. Every level is precompiled.
        const lightBudget=()=>{
          const all=[];scene.traverse(o=>{if(o.isSpotLight||o.isPointLight){o.updateWorldMatrix(true,false);o.userData.wp=new T.Vector3().setFromMatrixPosition(o.matrixWorld);all.push(o);}});
          const sp=all.filter(l=>l.isSpotLight),pt=all.filter(l=>l.isPointLight);
          pickLights=()=>{const c=cam.position,KS=ksNow(),KP=kpNow();[[sp,KS],[pt,KP]].forEach(([arr,k])=>{arr.map(l=>[l,l.userData.wp.distanceToSquared(c)]).sort((a,b)=>a[1]-b[1]).forEach((e,i)=>{e[0].visible=i<k;});});};
          applyLightLevel(LIGHT_LEVEL);let lx=cam.position.x,lz=cam.position.z;
          PRE.push(()=>{const dx=cam.position.x-lx,dz=cam.position.z-lz;if(dx*dx+dz*dz>1.5){lx=cam.position.x;lz=cam.position.z;pickLights();}});
          window.__lightBudgetPick=pickLights;window.__setLightLevel=setLightLevel;
          precompileLightLevels();
        };
        const lmDone=()=>{if(--pend===0)lmAll();};
        // a lightmap that is missing: only the surfaces that use it go back to the live lights (works on the joined meshes too)
        const lmFail=t=>{anyFail=true;out.traverse(o=>{const b=o.material;if(o.isMesh&&b&&b.userData&&b.userData.live&&b.lightMap===t){o.material=b.userData.live;o.receiveShadow=true;}});console.warn('lightmap not found in assets/lightmaps/: those surfaces use the live lights.');};
        // lightmaps live in assets/lightmaps/ only. Mipmaps + anisotropy stop the atlas shimmering / going blotchy at a distance and at grazing angles (?lmmip=0 turns that off to compare)
        const LMIP=QS.get('lmmip')!=='0';
        const lmTex=name=>{
          const t=new T.Texture();t.flipY=false;t.encoding=T.sRGBEncoding;t.magFilter=T.LinearFilter;t.generateMipmaps=LMIP;t.minFilter=LMIP?T.LinearMipmapLinearFilter:T.LinearFilter;t.anisotropy=LMIP?aniso:1;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
          new T.ImageLoader().load('assets/lightmaps/'+name,img=>{t.image=img;t.needsUpdate=true;lmDone();},undefined,()=>{lmFail(t);lmDone();});
          return t;};
        const lmM=lmTex('museum_lm.webp'),lmG=lmTex('ground_lm.webp');
        // soft warm darkening toward the edges of each painting bay (same look as before), computed per pixel inside the wall material that is drawn anyway = free. ?nofx turns it off.
        const bayShade=sh=>{
          sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
          sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;\nvec3 bayShade(vec3 p,vec3 c){\n if(p.z>-5.9||p.z<-6.6)return c;\n vec2 b;\n if(p.x>-64.4&&p.x<=-56.4)b=vec2(-64.4,-56.4);else if(p.x>-48.4&&p.x<=-40.4)b=vec2(-48.4,-40.4);else if(p.x>=-32.4&&p.x<-24.7)b=vec2(-32.4,-24.7);else if(p.x>-15.4&&p.x<-8.2)b=vec2(-15.4,-8.2);else if(p.x>=8.4&&p.x<16.4)b=vec2(8.4,16.4);else if(p.x>=16.4&&p.x<24.4)b=vec2(16.4,24.4);else return c;\n float u=((p.x-b.x)/(b.y-b.x)-.5)*2.0,v=(p.y-4.3)/3.2,r=length(vec2(u,v));\n float a=r<.92?.10*clamp((r-.31)/.61,0.,1.):.10+.20*clamp((r-.92)/.5,0.,1.);\n a*=.3;\n \n return c*vec3(1.0-a,1.0-a*.95,1.0-a*.9);\n}').replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;','vec3 outgoingLight = bayShade(vWP,reflectedLight.indirectDiffuse);');
        };
        // ---- a very gentle extra gradient on walls toward the floor and the ceiling (~13%), computed per pixel from the world position so it stays perfectly smooth over the coarse shared lightmap.
        // The real corner shadows (all creases, columns, pedestals) are baked into the lightmap (tools/bake_lights.py, --ao-all). Only vertical surfaces are touched, and nothing below the floor / above the ceiling. ?nofx turns it off.
        const EDGE_FX=!QS.has('nofx'),FLOOR_Y=1.22,CEIL_Y=7.18;
        const edgeShade=sh=>{
          sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vEP;varying vec3 vEN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEP=(modelMatrix*vec4(transformed,1.0)).xyz;vEN=normalize(mat3(modelMatrix)*normal);');
          sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEP;varying vec3 vEN;\nvec3 edgeAO(vec3 p,vec3 n,vec3 c){\n float wall=1.0-smoothstep(.35,.7,abs(n.y));\n float dF=p.y-'+FLOOR_Y.toFixed(2)+',dC='+CEIL_Y.toFixed(2)+'-p.y;\n float fl=exp(-dF/.6)*.32*smoothstep(-.08,.0,dF);\n float ce=(exp(-dC/.8)*.40+exp(-dC/.25)*.18)*smoothstep(-.08,.0,dC);\n float ln=(1.0-smoothstep(.025,.07,dF))*smoothstep(-.08,.0,dF);\n return c*(1.0-clamp(fl+ce,0.,.6)*wall)*(1.0-.92*ln*wall);\n}').replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;','vec3 outgoingLight = edgeAO(vEP,normalize(vEN),reflectedLight.indirectDiffuse);');
        };
        // brick shell seen through the corner slits indoors -> plain grey (only inside the building volume; the facade outside is untouched)
        const limeInside=sh=>{edgeShade(sh);sh.fragmentShader=sh.fragmentShader.replace('vec3 edgeAO(','vec3 limeIn(vec3 p,vec3 c){\n float k=step(-66.3,p.x)*step(p.x,24.3)*step(-17.0,p.z)*step(p.z,4.97)*step(1.0,p.y)*step(p.y,7.3);\n return mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.8,.8,.82),k);\n}\nvec3 edgeAO(').replace('vec3 outgoingLight = edgeAO(vEP,normalize(vEN),reflectedLight.indirectDiffuse);','vec3 outgoingLight = limeIn(vEP,edgeAO(vEP,normalize(vEN),reflectedLight.indirectDiffuse));');};
        meshes.forEach(o=>{
          const m=o.material;
          if(Array.isArray(m)||!o.geometry.attributes.uv2||m.type!=='MeshStandardMaterial')return;
          const b=new T.MeshBasicMaterial({map:m.map,color:m.color.clone(),lightMap:/^(grass|pavement)_tex/.test(m.name)?lmG:lmM,lightMapIntensity:LM_S});
          b.name=m.name;b.userData.live=m;bakedList.push([o,m]);o.material=b;o.receiveShadow=false;
          if(EDGE_FX)b.onBeforeCompile=/^lime_tex/.test(m.name)?limeInside:edgeShade;
        });
      }
      const buckets=new Map(),loose=[];
      meshes.forEach(o=>{
        const n=tags(o);(Array.isArray(o.material)?o.material:[o.material]).forEach(prep);
        o.geometry.computeBoundingBox();o.geometry.boundingBox.getSize(V);
        o.castShadow=!/_nocast/.test(n)&&(Math.min(V.x,V.y,V.z)>.002||/_cast/.test(n));   // solid pieces cast shadows, flat sheets (walls, floors, panes) only receive them
        o.receiveShadow=true;
        if(!MERGE||/_nomerge/.test(n)||Array.isArray(o.material)||o.isSkinnedMesh||o.matrixWorld.determinant()<0){loose.push(o);return;}
        const bb=new T.Box3().setFromObject(o).getCenter(V),cell=CELL?Math.floor(bb.x/CELL)+','+Math.floor(bb.z/CELL):'',k=cell+'|'+o.material.uuid+'|'+o.castShadow+'|'+Object.keys(o.geometry.attributes).sort().join();
        if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);
      });
      buckets.forEach(list=>{
        const geos=list.map(o=>{const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());g.applyMatrix4(o.matrixWorld);return g;});
        const g=T.BufferGeometryUtils.mergeBufferGeometries(geos,false);
        if(!g){loose.push(...list);return;}
        const m=new T.Mesh(g,list[0].material);m.name=(list[0].material.name||'mesh')+'_joined';m.castShadow=list[0].castShadow;m.receiveShadow=true;out.add(m);
      });
      loose.forEach(o=>out.attach(o));
      loose.forEach(o=>{if(o.name==='color_b9af9b_joined_cast_nomerge')o.visible=false;});   // the statue pedestal: the easel stands there now
      scene.add(out);
      shDirty=3;museumReady=true;   // redraw the shadow maps once with the museum in place
      markReady('m');requestAnimationFrame(()=>setTimeout(runLater,0));
    }catch(e){fail(e);}
  },undefined,fail);
})();
