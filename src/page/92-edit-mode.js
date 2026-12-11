// ---- ?edit: visual layout editor (Unity-style transform gizmo). Opened by Edit_Gallery.command.
// W / E / R = move / rotate / scale, X = snap (0.1 m / 15°), G = grid, Esc = deselect.
// Select by clicking something or from the list. Export writes layout.json (+ lights.json), Bake lights re-bakes the lightmaps.
(function(){
  if(!EDIT)return;
  const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/TransformControls.js';
  s.onload=start;s.onerror=()=>console.warn('edit mode: TransformControls failed to load (offline?)');
  document.head.appendChild(s);

  function start(){
    const tc=new T.TransformControls(cam,ren.domElement);tc.size=.9;scene.add(tc);
    const grid=new T.GridHelper(140,140,0x6f93b8,0x39506a);grid.position.y=F+.04;grid.material.transparent=true;grid.material.opacity=.5;scene.add(grid);
    if(typeof LAMP_GLOBES!=='undefined')LAMP_GLOBES.forEach(g=>g.visible=false);   // light markers replace the lamp globes while editing
    const ray=new T.Raycaster(),ptr=new T.Vector2();
    let sel=null,box=null,dragging=false,consume=false,snap=true,LIGHT_CFG=null;

    // ---------------- panel ----------------
    const css=document.createElement('style');
    css.textContent='#edit-ui button{padding:3px 6px;background:#1b2838;color:#cfe0f2;border:1px solid #33506e;border-radius:4px;cursor:pointer;font:inherit}#edit-ui button:hover{background:#243a52}#edit-ui select:focus,#edit-ui button:focus,#edit-ui input:focus{outline:1px solid #35e0ff}';
    document.head.appendChild(css);
    const ui=document.createElement('div');ui.id='edit-ui';
    ui.style.cssText='position:fixed;right:14px;top:14px;z-index:30;width:264px;max-height:calc(100vh - 28px);overflow:auto;background:rgba(10,15,23,.9);color:#e8eef6;font:12px/1.45 ui-monospace,Menlo,monospace;padding:10px 12px;border-radius:8px;backdrop-filter:blur(8px);user-select:none';
    ui.innerHTML='<div style="font-weight:700;letter-spacing:.06em;margin-bottom:6px">LAYOUT EDITOR <span style="opacity:.45;font-weight:400">?edit</span></div>'
      +'<select id="ed-stage" title="jump to a stage" style="width:100%;background:#0b1220;color:#dfe8f2;border:1px solid #2a3a50;border-radius:4px;font:11px ui-monospace,Menlo;margin-bottom:6px"></select>'
      +'<div id="ed-modes" style="display:flex;gap:4px;margin-bottom:6px"></div>'
      +'<label style="display:block;margin-bottom:4px"><input id="ed-ui" type="checkbox" checked> show UI arrows</label>'
      +'<label style="display:block;margin-bottom:6px"><input id="ed-snap" type="checkbox" checked> snap (0.1 m / 15°)</label>'
      +'<select id="ed-list" size="9" style="width:100%;background:#0b1220;color:#dfe8f2;border:1px solid #2a3a50;border-radius:4px;font:11px ui-monospace,Menlo;margin-bottom:6px"></select>'
      +'<div id="ed-info" style="white-space:pre;font-size:11px;opacity:.85;min-height:3.3em;margin-bottom:6px">nothing selected</div>'
      +'<button id="ed-focus" style="width:100%;margin-bottom:6px;display:none">Focus selected</button>'
      +'<div id="ed-fields" style="margin-bottom:6px"></div>'
      +'<div style="display:flex;gap:4px"><button id="ed-export" style="flex:1">Export</button><button id="ed-bake" style="flex:1">Bake lights</button></div>'
      +'<button id="ed-reset" style="margin-top:4px;width:100%">Reset all</button>'
      +'<div id="ed-status" style="margin-top:6px;font-size:10px;opacity:.7;min-height:2em"></div>'
      +'<div style="margin-top:4px;opacity:.5;font-size:10px">W move · E rotate · R scale · X snap · G grid · Esc deselect<br>Right-drag look · WASD fly · Shift fast · wheel dolly<br>Click a plaque, a button row, the bio stand, the golem, a Kobaton spot or a light marker.<br>Export = write the files, Bake lights = re-bake the lightmaps and reload.</div>';
    document.body.appendChild(ui);

    const list=ui.querySelector('#ed-list'),info=ui.querySelector('#ed-info'),fieldsHost=ui.querySelector('#ed-fields'),statusEl=ui.querySelector('#ed-status');
    const status=m=>{statusEl.textContent=m;};
    const modeBar=ui.querySelector('#ed-modes');
    [['translate','Move W'],['rotate','Rotate E'],['scale','Scale R']].forEach(([m,label])=>{const b=document.createElement('button');b.dataset.mode=m;b.textContent=label;b.style.flex='1';b.onclick=()=>setMode(m);modeBar.appendChild(b);});
    function setMode(m){tc.setMode(m);[...modeBar.children].forEach(b=>b.style.background=b.dataset.mode===m?'#2a4a6a':'');}
    setMode('translate');
    function applySnap(){tc.setTranslationSnap(snap?.1:null);tc.setRotationSnap(snap?T.Math.DEG2RAD*15:null);tc.setScaleSnap(snap?.1:null);}
    applySnap();

    // ---------------- camera stages: jump to any room / zoomed view the gallery uses ----------------
    const STAGES=[['Outside (intro)','o'],['Lobby centre','c'],['Left bay (video)','l'],['Statue room','s'],['Mika.exe','m'],['Golem room','d'],['Guilty Lane','g'],['Dance room','e'],['Squid Simulator','q'],['Skeleton','r'],['Zoom: bio plaque','cp'],['Zoom: video plaque','lp'],['Zoom: mika plaque','mp'],['Zoom: guilty plaque','gp'],['Zoom: squid plaque','qp'],['Zoom: skeleton plaque','rp'],['Zoom: statue room','sp'],['Zoom: golem room','dp'],['Zoom: dance room','ep']];
    const stagePose=k=>k==='o'?ENT[0].slice(1):ZREST[k]||({cp:CP[1],lp:LP[1],mp:MP[1],gp:GP[1],qp:QP[1],rp:RP[1],sp:SP[1],dp:DP[1],ep:EP[1]})[k]||null;
    const stageSel=ui.querySelector('#ed-stage');
    STAGES.forEach(([label,k])=>{const o=document.createElement('option');o.value=k;o.textContent=label;stageSel.appendChild(o);});
    stageSel.value=st;
    stageSel.addEventListener('change',()=>{
      const k=stageSel.value,p=stagePose(k);if(!p)return;
      mv=null;st=k;
      cam.position.set(p[0],p[1],p[2]);cam.rotation.y=p[3]||0;cam.rotation.x=p[4]||0;cam.rotation.z=0;
      updateNav();status('stage: '+k);
    });
    ui.querySelector('#ed-ui').addEventListener('change',e=>{const nu=document.getElementById('nav-ui');nu.style.display=e.target.checked?'':'none';if(e.target.checked)updateNav();});

    // ---------------- list + fields ----------------
    function fillList(){
      const prev=list.value;list.innerHTML='';
      const groups={};
      EDIT_TARGETS.forEach(t=>{const g=t.name.split('.')[0];(groups[g]=groups[g]||[]).push(t);});
      Object.keys(groups).forEach(g=>{const og=document.createElement('optgroup');og.label=g;groups[g].forEach(t=>{const o=document.createElement('option');o.value=t.name;o.textContent=t.name;og.appendChild(o);});list.appendChild(og);});
      if(prev&&EDIT_TARGETS.some(t=>t.name===prev))list.value=prev;
    }
    const val=t=>{const v=t.read?t.read():objTransform(t.obj);return{position:v.position.map(n=>+n.toFixed(2)),rotation:(v.rotation||[0,0,0]).map(n=>+n.toFixed(2)),scale:(v.scale||[1,1,1]).map(n=>+n.toFixed(2))};};
    function showInfo(){if(!sel){info.textContent='nothing selected';return;}const v=val(sel);info.textContent='pos   '+v.position.join(', ')+'\nrot   '+v.rotation.join(', ')+'\nscale '+v.scale.join(', ');}
    function showFields(){
      fieldsHost.innerHTML='';
      if(!sel||!sel.fields)return;
      sel.fields.forEach(f=>{
        const rowEl=document.createElement('label');rowEl.style.cssText='display:flex;align-items:center;gap:6px;margin:2px 0';
        const nm=document.createElement('span');nm.textContent=f.label;nm.style.cssText='flex:0 0 78px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75';
        const inp=document.createElement('input');
        if(f.type==='color'){inp.type='color';inp.value=f.get();inp.style.cssText='flex:1;height:18px;padding:0;border:none;background:none';}
        else{inp.type=f.type==='range'?'range':'number';if(f.min!==undefined)inp.min=f.min;if(f.max!==undefined)inp.max=f.max;inp.step=f.step!==undefined?f.step:'any';inp.value=f.get();inp.style.cssText='flex:1;min-width:0';}
        inp.addEventListener('input',()=>{const v=f.type==='color'?inp.value:inp.value===''?null:+inp.value;f.set(v);showInfo();});
        rowEl.appendChild(nm);rowEl.appendChild(inp);fieldsHost.appendChild(rowEl);
      });
    }
    function select(t){
      sel=t;
      ui.querySelector('#ed-focus').style.display=t?'':'none';
      if(!t){tc.detach();if(box){scene.remove(box);box.geometry.dispose();box.material.dispose();box=null;}list.value='';showInfo();showFields();return;}
      if(t.movable===false)tc.detach();else tc.attach(t.obj);
      list.value=t.name;
      if(!box){box=new T.BoxHelper(t.obj,0x35e0ff);box.material.depthTest=false;box.material.transparent=true;box.material.opacity=.9;box.renderOrder=40;scene.add(box);}else box.setFromObject(t.obj);
      showInfo();showFields();
    }
    list.addEventListener('change',()=>select(EDIT_TARGETS.find(t=>t.name===list.value)||null));
    ui.querySelector('#ed-focus').onclick=()=>{
      if(!sel)return;
      const p=new T.Vector3();new T.Box3().setFromObject(sel.obj).getCenter(p);
      const dir=new T.Vector3().subVectors(cam.position,p);
      if(dir.lengthSq()<1e-4)dir.set(0,0,1);
      cam.position.copy(p).addScaledVector(dir.normalize(),3.2);cam.position.y+=.4;
      cam.lookAt(p);status('focused '+sel.name);
    };
    tc.addEventListener('objectChange',showInfo);
    tc.addEventListener('dragging-changed',e=>{dragging=e.value;if(!dragging)consume=true;});
    PRE.push(()=>{if(box&&sel)box.setFromObject(sel.obj);});

    // ---------------- click to select ----------------
    function pick(e){
      ptr.set((e.clientX/innerWidth)*2-1,-(e.clientY/innerHeight)*2+1);
      ray.setFromCamera(ptr,cam);
      const hits=ray.intersectObjects(EDIT_TARGETS.map(t=>t.obj).filter(o=>o.visible),true);
      for(const h of hits){let o=h.object;while(o){const t=EDIT_TARGETS.find(x=>x.obj===o);if(t)return t;o=o.parent;}}
      return null;
    }
    window.__editClick=e=>{
      if(e.target&&e.target.closest&&e.target.closest('#edit-ui'))return true;
      if(consume){consume=false;return true;}
      if(dragging||tc.axis)return true;
      select(pick(e));   // click empty space = deselect, like Unity; the nav system never runs while editing
      return true;
    };
    window.__editSelect=select;

    // ---------------- free camera: right-drag looks, WASD flies, wheel dollies ----------------
    const cvs=ren.domElement,keys={},_flyF=new T.Vector3(),_flyR=new T.Vector3();
    let looking=false,lx0=0,ly0=0;
    cvs.addEventListener('contextmenu',e=>e.preventDefault());
    cvs.addEventListener('pointerdown',e=>{if(e.button!==2)return;looking=true;lx0=e.clientX;ly0=e.clientY;try{cvs.setPointerCapture(e.pointerId);}catch(err){}});
    addEventListener('pointerup',e=>{if(e.button===2)looking=false;});
    addEventListener('pointermove',e=>{
      if(!looking)return;
      cam.rotation.y-=(e.clientX-lx0)*.003;
      cam.rotation.x=Math.max(-1.5,Math.min(1.5,cam.rotation.x-(e.clientY-ly0)*.003));
      lx0=e.clientX;ly0=e.clientY;
    });
    addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;keys[e.code]=true;});
    addEventListener('keyup',e=>{keys[e.code]=false;});
    addEventListener('blur',()=>{for(const k in keys)keys[k]=false;looking=false;});
    addEventListener('wheel',e=>{if(mv)return;cam.getWorldDirection(_flyF);cam.position.addScaledVector(_flyF,-Math.sign(e.deltaY)*1.1);},{passive:true});
    PRE.push(()=>{
      if(mv)return;   // a path animation owns the camera
      const sp=(keys.ShiftLeft||keys.ShiftRight?3:1)*.1*DT;
      cam.getWorldDirection(_flyF);
      _flyR.crossVectors(_flyF,cam.up).normalize();
      if(keys.KeyW)cam.position.addScaledVector(_flyF,sp);
      if(keys.KeyS)cam.position.addScaledVector(_flyF,-sp);
      if(keys.KeyD)cam.position.addScaledVector(_flyR,sp);
      if(keys.KeyA)cam.position.addScaledVector(_flyR,-sp);
    });

    // ---------------- keys ----------------
    addEventListener('keydown',e=>{
      const tag=(e.target&&e.target.tagName)||'';
      if(/INPUT|SELECT|TEXTAREA/.test(tag))return;
      if(looking||(e.buttons&2))return;   // right mouse held = flying, not switching gizmo modes
      const k=e.key.toLowerCase();
      if(k==='escape')select(null);
      else if(k==='w')setMode('translate');
      else if(k==='e')setMode('rotate');
      else if(k==='r')setMode('scale');
      else if(k==='x'){snap=!snap;ui.querySelector('#ed-snap').checked=snap;applySnap();}
      else if(k==='g'){grid.visible=!grid.visible;}
    });
    ui.querySelector('#ed-snap').addEventListener('change',e=>{snap=e.target.checked;applySnap();});

    // drag the nav arrows themselves; their offset per state is saved in layout.json under "ui"
    ['nav-l','nav-r','nav-f','nav-z','nav-b','nav-play','nav-btns'].forEach(id=>{
      const el=document.getElementById(id);if(!el)return;
      el.addEventListener('pointerdown',e=>{
        if(el.style.display==='none')return;
        e.preventDefault();e.stopPropagation();
        const off=(UI_OFF[st]=UI_OFF[st]||{}),cur=(off[id]=off[id]||[0,0]);
        const sx=e.clientX,sy=e.clientY,ox=cur[0],oy=cur[1],l0=parseFloat(el.style.left||'0'),t0=parseFloat(el.style.top||'0');
        let moved=false;
        const move=ev=>{moved=true;cur[0]=ox+ev.clientX-sx;cur[1]=oy+ev.clientY-sy;el.style.left=(l0+cur[0]-ox)+'px';el.style.top=(t0+cur[1]-oy)+'px';};
        const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);
          if(moved){el.addEventListener('click',ev=>{ev.stopPropagation();ev.preventDefault();},{capture:true,once:true});status('arrow moved - Export to save');}};
        addEventListener('pointermove',move);addEventListener('pointerup',up);
      });
    });

    // ---------------- editable lights (tools/lights.json, the file the baker reads) ----------------
    const cssHex=n=>'#'+((n>>>0)&0xffffff).toString(16).padStart(6,'0');
    const parseC=v=>typeof v==='number'?v:v.startsWith('0x')?parseInt(v.slice(2),16):parseInt(String(v).replace('#',''),16);
    const strC=n=>'0x'+n.toString(16).padStart(6,'0');
    function markerAt(pos,color){
      const m=new T.Mesh(new T.SphereGeometry(.1,10,8),new T.MeshBasicMaterial({color:parseC(color===undefined||color===null?0xffffff:color),depthTest:false,toneMapped:false}));
      m.renderOrder=30;m.position.set(pos[0],pos[1],pos[2]);scene.add(m);return m;
    }
    function propFields(entry,defaults,mk,withTarget){
      const fs=[
        {key:'intensity',label:'Intensity',type:'range',min:0,max:5,step:.05,get:()=>entry.intensity!==undefined?entry.intensity:(defaults&&defaults.intensity!==undefined?defaults.intensity:1),set:v=>{entry.intensity=v;}},
        {key:'color',label:'Color',type:'color',get:()=>cssHex(parseC(entry.color!==undefined?entry.color:(defaults&&defaults.color!==undefined?defaults.color:'0xffffff'))),set:v=>{entry.color=strC(parseC(v));mk.material.color.set(parseC(v));}}
      ];
      if(withTarget&&entry.target)['x','y','z'].forEach((ax,i)=>fs.push({key:'target_'+ax,label:'Target '+ax.toUpperCase(),type:'number',step:.05,get:()=>entry.target[i],set:v=>{if(v!==null)entry.target[i]=v;}}));
      return fs;
    }
    function regLight(name,mk,fields,entry,posKey,movable){
      editTarget(name,mk,{noLayout:true,noExport:true,marker:true,fields,movable,
        sync:()=>{if(entry&&posKey)entry[posKey]=[mk.position.x,mk.position.y,mk.position.z];},   // gizmo move -> lights.json value (no other field is rewritten)
        read:()=>({position:mk.position.toArray(),rotation:[0,0,0],scale:[1,1,1],props:Object.fromEntries(fields.map(f=>[f.key,f.get()]))}),
        apply:v=>{
          if(v.position&&entry&&posKey){mk.position.fromArray(v.position);entry[posKey]=[v.position[0],v.position[1],v.position[2]];}
          if(v.props)fields.forEach(f=>{if(v.props[f.key]!==undefined)f.set(v.props[f.key]);});
        }});
    }
    function loadLights(cfg){
      LIGHT_CFG=cfg;
      {const a=cfg.ambient,mk=markerAt([0,F+2.5,-2],a.color);
        regLight('light.ambient',mk,[
          {key:'intensity',label:'Intensity',type:'range',min:0,max:2,step:.02,get:()=>a.intensity,set:v=>{a.intensity=v;}},
          {key:'color',label:'Color',type:'color',get:()=>cssHex(parseC(a.color)),set:v=>{a.color=strC(parseC(v));mk.material.color.set(parseC(v));}},
          {key:'boost',label:'Ambient boost',type:'number',step:.02,get:()=>cfg.ambient_boost,set:v=>{if(v!==null)cfg.ambient_boost=v;}}
        ],null,null,false);}
      (cfg.directional||[]).forEach((d,i)=>{const mk=markerAt(d.position,d.color);regLight('light.'+(d.name||'dir'+i),mk,propFields(d,null,mk,false),d,'position',true);});
      ((cfg.spots&&cfg.spots.list)||[]).forEach((sp,i)=>{const mk=markerAt(sp.pos,sp.color!==undefined?sp.color:cfg.spots.color);regLight('light.spot.'+(sp.name||i),mk,propFields(sp,cfg.spots,mk,true),sp,'pos',true);});
      ((cfg.points&&cfg.points.list)||[]).forEach((pt0,i)=>{
        const pt=Array.isArray(pt0)?(cfg.points.list[i]={pos:pt0}):pt0;   // the baker also accepts a plain [x,y,z]; objects let us edit colour/intensity too
        const mk=markerAt(pt.pos,pt.color!==undefined?pt.color:cfg.points.color);
        regLight('light.point.'+(pt.name||i),mk,propFields(pt,cfg.points,mk,true),pt,'pos',true);});
      fillList();
    }
    fetch('tools/lights.json').then(r=>r.ok?r.json():null).then(cfg=>{if(cfg)loadLights(cfg);}).catch(e=>console.warn('edit: lights.json not loaded',e));

    // ---------------- export / bake ----------------
    const near=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<=1e-4);
    const sameProps=(a,b)=>{a=a||{};b=b||{};const ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;return ka.every(k=>{const x=a[k],y=b[k];return typeof x==='number'&&typeof y==='number'?Math.abs(x-y)<=1e-4:x===y;});};
    const valsRaw=t=>{const v=t.read?t.read():objTransform(t.obj);return{position:v.position,rotation:v.rotation||[0,0,0],scale:v.scale||[1,1,1],props:v.props||null};};
    function collect(){   // only targets that differ from their code default are written
      const targets={};
      EDIT_TARGETS.filter(t=>!t.noExport).forEach(t=>{
        const v=valsRaw(t),d=t.def;
        if(near(v.position,d.position)&&near(v.rotation,d.rotation)&&near(v.scale,d.scale)&&sameProps(v.props,d.props))return;
        const r4=n=>+n.toFixed(4);
        const e={position:v.position.map(r4),rotation:v.rotation.map(r4),scale:v.scale.map(r4)};
        if(v.props){e.props={};Object.keys(v.props).forEach(k=>{const x=v.props[k];e.props[k]=typeof x==='number'?r4(x):x;});}
        targets[t.name]=e;
      });
      const out={version:1,saved:new Date().toISOString(),targets};
      if(Object.keys(UI_OFF).length)out.ui=UI_OFF;
      return out;
    }
    function download(txt,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},600);}
    async function post(path,body){
      const r=await fetch(path,{method:'POST',body});
      const txt=await r.text();
      if(!r.ok)throw new Error(txt||('HTTP '+r.status));
      return txt;
    }
    async function doExport(){
      const txt=JSON.stringify(collect(),null,1)+'\n';
      let msg;
      try{await post('/save-layout',txt);msg='layout.json saved';}
      catch(e){download(txt,'layout.json');msg='layout.json downloaded (server save failed)';}
      if(LIGHT_CFG){
        EDIT_TARGETS.forEach(t=>{if(t.sync)t.sync();});   // gizmo moves -> lights.json values
        const lt=JSON.stringify(LIGHT_CFG,null,1)+'\n';
        try{await post('/save-lights',lt);msg+=' · lights.json saved';}
        catch(e){download(lt,'lights.json');msg+=' · lights.json downloaded (server save failed)';}
      }
      status(msg);
    }
    async function doBake(){
      if(LIGHT_CFG){
        EDIT_TARGETS.forEach(t=>{if(t.sync)t.sync();});
        try{await post('/save-lights',JSON.stringify(LIGHT_CFG,null,1)+'\n');}
        catch(e){status('could not save lights.json: '+e.message.slice(0,120));return;}
      }
      status('baking lights… 30-60 s, the page reloads when it is done');
      try{await post('/bake','');}
      catch(e){console.error('bake output:',e.message);status('bake failed: '+e.message.slice(-300));return;}
      status('baked · reloading…');setTimeout(()=>location.reload(),500);
    }
    ui.querySelector('#ed-export').onclick=doExport;
    ui.querySelector('#ed-bake').onclick=doBake;
    ui.querySelector('#ed-reset').onclick=()=>{EDIT_TARGETS.forEach(t=>{const d=t.def;if(t.apply)t.apply(d);else{t.obj.position.fromArray(d.position);t.obj.rotation.fromArray(d.rotation);t.obj.scale.fromArray(d.scale);}});showInfo();showFields();status('reset (nothing is saved until Export)');};
    window.__layout=collect;

    fillList();
    showInfo();
  }
})();
