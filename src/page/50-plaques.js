
// Shared Great-Wave-style museum wall card helper (Japanese first, matching English header & body below)
const LATER=[];function runLater(){const f=LATER.shift();if(f){f();setTimeout(runLater,0);}}   // plaque fitting runs one plaque at a time after the museum is on screen
const QK=DPR>=1.5?2:1.5,FITH=Math.round(3000*QK);const FITCV=document.createElement('canvas');   // one scratch canvas shared by every plaque's fit()
const PLQ={h:0,l:[],a:[]};
let _sst=null;function softShadowTex(){   // soft-edged square, alpha only: the plane is bigger than the card, so the falloff is outside the card edge (a fake blurred contact shadow, no extra light, no shadow map)
  if(_sst)return _sst;const S=128,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),d=g.createImageData(S,S);
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const e=Math.min(i,S-1-i,j,S-1-j)/(S*.5),t=Math.min(1,e/.38),s=t*t*(3-2*t),a=s;const k=(j*S+i)*4;d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=Math.round(255*a);}
  g.putImageData(d,0,0);_sst=new T.CanvasTexture(c);_sst.wrapS=_sst.wrapT=T.ClampToEdgeWrapping;_sst.minFilter=T.LinearFilter;_sst.generateMipmaps=false;return _sst;}
function museumCard(x,y,cw,ch,cW,cH,jpSub,jpTitle,jpBody,enSub,enTitle,enBody,sc=1,jpUnder='',enUnder='',uc='',jpHint='',enHint='',eq=false,hi=false,ts=1,id='',z=-5.94){   // ts = text size factor (margins stay the same); id = layout.json/edit-mode name; z = wall depth
  cW=Math.round(cW*QK);cH=Math.round(cH*QK);sc*=QK;   // plaque text is drawn at QK x the old canvas size (same layout, sharper glyphs)
  let paint;const bT=ctex(cW,cH,paint=(g,w,h)=>{
    // Museum wall-card layout (modelled on the Great Wave plaque photo): navy small line, big serif title, body, thin rule, then the English half in the same order.
    const u0=w/cw,u=u0*ts*(LANG==='both'?1:1.3);   // one language only: use the freed space for bigger text   // u0 = canvas pixels per world unit; u = the same scaled by ts, so the type is the same real size on every plaque whatever its canvas
    g.fillStyle=hi?'#f8f4ea':'#f5f6fa';g.fillRect(0,0,w,h);
    g.textAlign='left';g.textBaseline='top';
    const NV=hi?'#6b4e1e':'#2b3a8a',SF='"Hiragino Mincho ProN","Yu Mincho",serif',SS='sans-serif';
    const PL=.25*u0,PR=.17*u0,TW=w-PL-PR,fz=k=>Math.round(k*u);   // generous left margin, narrower right margin, like the real plaque
    const NOHEAD='。、，．」』）】！？ー…・ぁぃぅぇぉっゃゅょァィゥェォッャュョ,.;:!?)';   // never start a Japanese line with these
    const lay=(txt,isJP,maxW)=>{const L=[];let line='';
      for(const tk of (isJP?txt.match(/[A-Za-z0-9._\-+#\/()]+|[\s\S]/g):txt.split(' '))){   // Latin words and numbers inside Japanese text stay in one piece
        if(isJP&&tk===' '&&!line)continue;
        const test=isJP?line+tk:(line?line+' '+tk:tk);
        if(line&&g.measureText(test).width>maxW&&!(isJP&&NOHEAD.includes(tk))){L.push(line);line=tk;}else line=test;
      }
      if(line)L.push(line);return L;};
    const wrap=(txt,font,col,px,py,maxW,lh,just)=>{
      g.font=font;g.fillStyle=col;
      const isJP=/[\u3000-\u9fff]/.test(txt);
      let L=lay(txt,isJP,maxW);
      if(isJP&&L.length>1&&L[L.length-1].length<3){   // no one-character last line: narrow the column a little until the last line has company
        for(let k=1;k<=4;k++){const T2=lay(txt,true,maxW-k*fz(.086));if(T2[T2.length-1].length>=3){L=T2;break;}}
      }
      L.forEach((ln,i)=>{
        const y=py+i*lh;
        if(just&&!isJP&&i<L.length-1&&ln.includes(' ')){   // English body is justified like the real card
          const ws=ln.split(' '),tw=ws.reduce((a,x)=>a+g.measureText(x).width,0),gap=(maxW-tw)/(ws.length-1);
          let x=px;ws.forEach(wd=>{g.fillText(wd,x,y);x+=g.measureText(wd).width+gap;});
        }else g.fillText(ln,px,y);
      });
      return py+L.length*lh;
    };
    let py=.24*u0;
    if(LANG==='jp'){enSub=enTitle=enBody=enUnder=enHint='';}          // language switcher: only the chosen language is laid out
    else if(LANG==='en'){jpSub=jpTitle=jpBody=jpUnder=jpHint='';}
    const showJ=!!(jpBody||jpTitle||jpSub||jpUnder),showE=!!(enBody||enTitle||enSub||enUnder);
    const sj=jpUnder||jpSub;
    if(sj) py=wrap(sj,`600 ${fz(.066)}px ${SS}`,NV,PL,py,TW,.105*u)+.012*u;
    if(jpTitle){
      let fs=fz(hi?.19:.15);g.font=`700 ${fs}px ${SF}`;const mw=g.measureText(jpTitle).width;if(mw>TW)fs=Math.round(fs*Math.max(.7,TW/mw));
      py=wrap(jpTitle,`700 ${fs}px ${SF}`,'#0d0d10',PL,py,TW,fs*1.25)+.05*u;
    }
    py=wrap(jpBody,`${hi?600:500} ${fz(hi?.098:.086)}px ${SS}`,hi?'#100e0a':'#1a1c21',PL,py,TW,.142*u);
    if(showJ&&showE){py+=.06*u;g.fillStyle=hi?'#b8924a':'#4a5590';g.fillRect(PL,py,TW,Math.max(1,.0035*u));py+=.085*u;}   // thin rule only between the two languages
    const se=enUnder||enSub;
    if(se) py=wrap(se,`700 ${fz(hi?.082:.074)}px ${SS}`,NV,PL,py,TW,.105*u);
    if(enTitle) py=wrap(enTitle,`700 ${fz(hi?.09:.074)}px ${SS}`,'#0d0d10',PL,py,TW,.105*u)+.04*u;
    const rEnd=wrap(enBody,`${hi?600:500} ${fz(hi?.088:.078)}px ${SS}`,hi?'#17140f':'#262830',PL,py,TW,.125*u,true);
    // fake ambient occlusion: a soft dark rim along all four edges (the card sits slightly recessed), strongest at the top and left where the light is blocked by the frame lip
    {const e=Math.max(6,.075*u0),gT=g.createLinearGradient(0,0,0,e),gB=g.createLinearGradient(0,h,0,h-e),gL=g.createLinearGradient(0,0,e,0),gR=g.createLinearGradient(w,0,w-e,0);
     [[gT,.16,0,0,w,e],[gB,.09,0,h-e,w,e],[gL,.12,0,0,e,h],[gR,.07,w-e,0,e,h]].forEach(([gr,a,x,y,ww,hh])=>{gr.addColorStop(0,'rgba(20,18,30,'+a+')');gr.addColorStop(.45,'rgba(20,18,30,'+(a*.28)+')');gr.addColorStop(1,'rgba(20,18,30,0)');g.fillStyle=gr;g.fillRect(x,y,ww,hh);});}
    return rEnd;
  });
  bT.wrapS=bT.wrapT=T.ClampToEdgeWrapping;
  const SM=.26;   // the soft shadow reaches SM metres past the card on every side
  const shd=plane(cw+2*SM,ch+2*SM,x+.06,y-.09,z-.04,0,0,new T.MeshBasicMaterial({map:softShadowTex(),color:0x000000,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  const bk=box(cw+.024,ch+.024,.05,x,y,z-.025,std({color:0x8a847b,roughness:.8}));   // thick backing with a 1.2 cm warm-grey lip around the paper face: reads as a real 3D plaque
  const cm=plane(cw,ch,x,y,z+.004,0,0,std({map:bT,color:0xe8e5e0,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6}));   // 4 mm in front of the backing + a depth offset: never z-fights
  let grp=null,gy=0;   // with an id: shadow, backing and face become one group whose origin is the plaque itself, so the ?edit gizmo rotates/scales it in place
  if(id){grp=new T.Group();grp.position.copy(cm.position);gy=grp.position.y;scene.add(grp);[shd,bk,cm].forEach(o=>{grp.add(o);o.position.sub(grp.position);});editTarget(id,grp);}
  cm.userData.set=(jb,eb,jt,et,ju,eu,col,jh,eh)=>{if(jh!==undefined){jpHint=jh;enHint=eh;}jpBody=jb;enBody=eb;jpTitle=jt;enTitle=et;jpUnder=ju;enUnder=eu;uc=col;const c=bT.image;paint(c.getContext('2d'),c.width,c.height);bT.needsUpdate=true;};
  cm.userData.group=grp;
  let cy0=0;
  const apply=h2=>{const H=Math.ceil(h2*(cW/cw)),c=bT.image,yy=grp?cy0-gy:cy0;c.height=H;paint(c.getContext('2d'),c.width,H);bT.needsUpdate=true;
    cm.geometry.dispose();cm.geometry=new T.PlaneGeometry(cw,h2);cm.position.y=yy;
    bk.geometry.dispose();bk.geometry=new T.BoxGeometry(cw+.024,h2+.024,.05);bk.position.y=yy;
    shd.geometry.dispose();shd.geometry=new T.PlaneGeometry(cw+2*SM,h2+2*SM);shd.position.y=yy-.09;};
  const doFit=(vs,cy)=>{cy0=cy;
    const t=FITCV;t.width=cW;t.height=FITH;const tg=t.getContext('2d');let mx=0;
    vs.forEach(v=>{const sv=[jpBody,enBody,jpTitle,enTitle,jpUnder,enUnder,jpHint,enHint];[jpBody,enBody,jpTitle,enTitle,jpUnder,enUnder]=v;if(v.length>6){jpHint=v[6];enHint=v[7];}mx=Math.max(mx,paint(tg,cW,FITH));[jpBody,enBody,jpTitle,enTitle,jpUnder,enUnder,jpHint,enHint]=sv;});
    t.width=t.height=1;   // free the scratch pixels
    const h2=Math.ceil(mx+.2*(cW/cw))/(cW/cw);
    apply(h2);   // each plaque is as tall as its OWN longest button text (no empty space), and keeps that height while the buttons are pressed
  };
  cm.userData.fit=(vs,cy)=>{LATER.push(()=>doFit(typeof vs==='function'?vs():vs,cy));};
  return cm;
}
const bioJP="私の情熱は、優れたデザインと、人に楽しんでもらえるものを作ることです。ここにあるゲームのポートフォリオを自由に見てください。ゲームをクリックしてズームし、キャンバスをクリックするとゲームを遊べます！";
const bioEN="My passion is good design and making things that people enjoy. Please feel free to look around my game portfolio here, click to zoom into a game, and click on the canvas to play the game!";
const BIO={x:2.25,z:-5.85,rot:-.38,W:1.65,H:2.34,base:F+.55};   // floor stand x/z, tilt, plaque width, start height, height of the pole top
bioPlaqueMesh=(function(){   // museum plaque on its own black floor stand to the right of the hexagon pedestal, exact museumCard layout
  const PW=BIO.W,PH=BIO.H;
  const cm=museumCard(
    BIO.x,BIO.base+PH/2,PW,PH,760,Math.round(760*PH/PW),
    '東京デザインテクノロジーセンター専門学校','ルカ',bioJP,
    'Tokyo Design Technology Center','Luca',bioEN,1.0,'','','','','',false,false,.8
  );
  // remove museumCard's wall-bound shadow/backing and mount on its own black floor stand on the ground
  const rm=[];scene.traverse(o=>{if(o!==cm&&o.position.z<-5.93&&o.position.z>-5.99&&Math.abs(o.position.x-BIO.x)<.1)rm.push(o);});
  rm.forEach(o=>scene.remove(o));
  const grp=new T.Group();grp.position.set(BIO.x,F,BIO.z);grp.rotation.y=BIO.rot;scene.add(grp);
  const BIO0={x:BIO.x,z:BIO.z,rot:BIO.rot};
  {const v=layoutEntry('stand.bio');if(v){if(v.position){BIO.x=v.position[0];BIO.z=v.position[2];grp.position.x=BIO.x;grp.position.z=BIO.z;}if(v.rotation)BIO.rot=grp.rotation.y=v.rotation[1];}}   // applied before the camera paths read BIO
  const blkM=std({color:0x1a1b1e,roughness:0.42,metalness:0.35});
  const base=new T.Mesh(new T.BoxGeometry(0.82,0.04,0.48),blkM);base.position.y=0.02;base.castShadow=base.receiveShadow=true;grp.add(base);
  const post=new T.Mesh(new T.CylinderGeometry(0.036,0.042,0.53,16),blkM);post.position.set(0,0.285,0);post.castShadow=post.receiveShadow=true;grp.add(post);
  const head=new T.Group();head.position.set(0,0.55+PH/2,0);grp.add(head);
  const frame=new T.Mesh(new T.BoxGeometry(PW+0.07,PH+0.07,0.04),blkM);frame.castShadow=frame.receiveShadow=true;head.add(frame);
  cm.position.set(0,0,0.026);head.add(cm);
  cm.userData.relayout=h=>{frame.geometry.dispose();frame.geometry=new T.BoxGeometry(PW+0.07,h+0.07,0.04);head.position.y=0.55+h/2;};   // frame follows the plaque height
  cm.userData.fit([[bioJP,bioEN,'ルカ','Luca','','']],0);   // the plaque is exactly as tall as its text (it used to be a fixed 1.95 high, so the English half was cut off)
  editTarget('stand.bio',grp,{noLayout:true,def:{position:[BIO0.x,F,BIO0.z],rotation:[0,BIO0.rot,0],scale:[1,1,1]},
    apply:v=>{if(v.position){BIO.x=grp.position.x=v.position[0];BIO.z=grp.position.z=v.position[2];}if(v.rotation)BIO.rot=grp.rotation.y=v.rotation[1];syncBioUi();},
    read:()=>({position:grp.position.toArray(),rotation:[0,grp.rotation.y,0],scale:[1,1,1]})});
  LATER.push(()=>bioAfterFit());
  return cm;
})();
function standPlaque(name,x,z,rot,w,jpTitle,jpBody,enTitle,enBody){   // lobby-style floor stand with a fitted museum plaque (?edit: whole stand is one target)
  const cm=museumCard(x,F+2.0,w,1.6,760,1200,'',jpTitle,jpBody,'',enTitle,enBody,1.0,'','','','','',false,false,.75);
  const rm=[];scene.traverse(o=>{if(o!==cm&&Math.abs(o.position.z-cm.position.z)<.05&&Math.abs(o.position.x-cm.position.x)<.1)rm.push(o);});
  rm.forEach(o=>o.parent&&o.parent.remove(o));   // the wall backing and shadow: a stand has its own frame
  const grp=new T.Group();grp.position.set(x,F,z);grp.rotation.y=rot;scene.add(grp);
  const blkM=std({color:0x1a1b1e,roughness:0.42,metalness:0.35});
  const base=new T.Mesh(new T.BoxGeometry(0.82,0.04,0.48),blkM);base.position.y=0.02;base.castShadow=base.receiveShadow=true;grp.add(base);
  const post=new T.Mesh(new T.CylinderGeometry(0.036,0.042,0.53,16),blkM);post.position.set(0,0.285,0);post.castShadow=post.receiveShadow=true;grp.add(post);
  const head=new T.Group();head.position.set(0,0.55,0);grp.add(head);
  const frame=new T.Mesh(new T.BoxGeometry(w+0.07,1.67,0.04),blkM);frame.castShadow=frame.receiveShadow=true;head.add(frame);
  cm.position.set(0,0,0.026);head.add(cm);
  const key=new T.SpotLight(0xffd9a0,2.4,10,PI/5,.6,1.4);key.position.set(0,3.4,2.6);const keyT=new T.Object3D();grp.add(keyT);key.target=keyT;grp.add(key);   // one wide spot over the whole plaque
  cm.userData.relayout=h=>{frame.geometry.dispose();frame.geometry=new T.BoxGeometry(w+0.07,h+0.07,0.04);head.position.y=0.55+h/2;keyT.position.set(0,0.55+h/2,0.022);};
  cm.userData.fit([[jpBody,enBody,jpTitle,enTitle,'','']],0);
  LATER.push(()=>{cm.userData.relayout(cm.geometry.parameters.height);});
  editTarget(name,grp);
  return cm;
}
const vid=document.createElement('video');
let vidScreen,vidMat;vid.src=clip('goliathgameplay1.mp4');vFall(vid);vid.loop=true;vid.muted=true;vid.playsInline=true;vid.preload='none';
const pVid=new T.VideoTexture(vid);vtFix(pVid,vid);
pVid.minFilter=pVid.magFilter=T.LinearFilter;pVid.encoding=T.sRGBEncoding;
// Video in the same slim black museum frame + cream mat as the middle painting
(function(){
  const x=-12.91,y=F+3.2,vw=3.6,vh=2.025,m=.21,t=.07,w=vw+2*m,h=vh+2*m;
  const blk=std({color:0x111111,roughness:.28,metalness:.15});
  plane(w+2*t+.7,h+2*t+.7,x+.07,y-.1,-5.975,0,0,new T.MeshBasicMaterial({map:softShadowTex(),color:0x000000,transparent:true,opacity:.8,depthWrite:false}));
  vidMat=plane(w,h,x,y,-5.96,0,0,std({color:0xf2ede2,roughness:.82,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  vidScreen=plane(vw,vh,x,y,-5.952,0,0,new T.MeshBasicMaterial({map:pVid,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6}));
  box(w+2*t,t,.08,x,y+h/2+t/2,-5.93,blk);
  box(w+2*t,t,.08,x,y-h/2-t/2,-5.93,blk);
  box(t,h,.08,x-w/2-t/2,y,-5.93,blk);
  box(t,h,.08,x+w/2+t/2,y,-5.93,blk);
})();
// Museum plaque next to the video (click to zoom), Japanese then English
const META={e:['エフェクト (VFX)','VFX','Unity','Unity'],g:['ゴライアス 9000','Goliath 9000','Unity','Unity'],d:['3Dモデル','3D','Blender / Photoshop','Blender / Photoshop'],u:['UI','UI','Unity / Photoshop','Unity / Photoshop'],v:['レンダリング','Rendering','Unity / Shader Graph','Unity / Shader Graph'],p:['企画','Planning','PowerPoint','PowerPoint']};
const TXT={
 g:["ゴライアス9000は、3人で3週間で作ったUnityのSF FPSです。アイデアは私で、企画とデザインを担当し、3D、UI、エフェクト、ライティングも作りました。絵画をクリックすると、ゲームをプレイできます。",
     "Goliath 9000 is a sci-fi FPS made in Unity by a team of 3 in 3 weeks. The idea was mine and I was designer and planner, and I did the 3D, UI, VFX and lighting. Click the painting to play the game."],
 d:["銃以外のモデルはすべてBlenderで作り、テクスチャもPhotoshopで描きました。ロボットはボーンとIKでリグし、パフォーマンスを考えてトポロジーを軽くしたので、ブラウザでも快適に動きます。",
     "I modeled everything except the gun in Blender and painted every texture in Photoshop. I rigged the robots with bones and IK and kept the topology light for performance, so the game runs well even in the browser."],
 u:["ロゴとボタンはPhotoshopで作りました。HUDはSF映画風のヘルメットのバイザーで、体力と弾薬を表示します。UIがただのキャンバスではなく、世界の一部になるように、すべて自分で作りました。",
     "I made the logo and buttons in Photoshop. The HUD is a sci-fi helmet visor that shows health and ammo. I built all the UI myself so that it is not just a canvas on top, but a part of the game's world."],
 e:["エフェクトはゲームに命を吹き込みます。シューターでは銃が一番大切なので、マズルフラッシュはチームメイトが、ブラスターの弾、着弾の火花、反動は私が作りました。撃って楽しいことを重視しました。",
     "Effects make a game come alive, and in a shooter the gun matters most. My teammate did the muzzle flash, and I did the blaster bolts, the impact sparks and the recoil. We focused on making the gun fun to shoot."],
 v:["ライティングとポストプロセスは私が担当し、サーマルビジョンはShader Graphで作りました。艦内は暗くして怖さを出しています。大手スタジオのような画で、ブラウザでも軽く動きます。",
     "I did all the lighting and post-processing and built the thermal vision with Shader Graph. I kept the ship dark to make it scary. It looks like a big studio game and still runs well in the browser."],
 p:["エイリアンのような映画を、テンポの速いFPSにするのが私の企画です。宇宙船に乗り込み、敵のAIにウイルスを送り込んで脱出します。企画は私の役割で、明確な計画のおかげで3週間で完成しました。",
     "The idea and plan were mine: an Aliens-style movie as a fast FPS where you board a spaceship, upload a virus to its AI and escape. Planning was my role, and a clear plan let us finish in 3 weeks."]
};
const GHJ0='',GHE0='';
const vidPlaqueMesh=museumCard(
  -9.7,F+2.75,2.0,3.4,760,1290,
  '','ゴライアス 9000',
  TXT.g[0],
  '','Goliath 9000',
  TXT.g[1],
  1.3,'Unity','Unity','#2ecc55',
  GHJ0,GHE0,true,false,1,'plaque.goliath'
);
vidPlaqueMesh.userData.fit(()=>Object.keys(TXT).map(k=>[...TXT[k],...META[k],k==='g'?GHJ:'',k==='g'?GHE:'']),F+3.0);
// Button plaque under the video frame, above the wood paneling: vertical, 4 coloured cylinder buttons
const GHJ='',GHE='';   // coloured line on the Game page
const GT={p:["3週間で、期限内に完成。","Finished on time, in 3 weeks."],d:["モデルもリグも自分で作成。","I made the models and rigs."],u:["世界観に合わせたUIです。","UI built for the game's world."],e:["撃つ楽しさはエフェクトで決まる。","Effects make shooting fun."],v:["3週間で大手スタジオ級の画。","Big studio look in 3 weeks."]};
const BTN=[{n:'Game',c:0x2ecc55,v:'goliathgameplay1.mp4',k:'g'},{n:'3D',c:0x2f7de8,v:'goliath9000flathead.mp4',k:'d',s:['goliath9000flathead.mp4','goliath9000ig88.mp4','goliath3d.mp4']},{n:'UI',c:0xf5b800,v:'goliath9000ui2.mp4',k:'u',s:['goliath9000ui2.mp4','goliathui1.mp4']},{n:'VFX',c:0xb44cff,v:'goliatheffect1.mp4',k:'e',s:['goliatheffect1.mp4','goliatheffect2.mp4']},{n:'Rendering',c:0xf03a2e,v:'goliaththermal1.mp4',k:'v',s:['goliaththermal1.mp4','goliaththermal2.mp4']},{n:'Planning',c:0x19c9d6,img:'assets/clips/goliath9000/planning.jpg',k:'p'}];
// One editable row of topic buttons (coloured cylinders + labels + hit areas under a painting).
// Everything lives in one group, so ?edit can move/scale the row and recolour each button; layout.json stores it.
const BTN_JP={Game:'ゲーム','3D':'3D',UI:'UI',VFX:'VFX',Rendering:'レンダリング',Planning:'企画'};   // button labels in Japanese
function buttonRow(name,bx,by,BTN,btnHits){
  const bh=.6,zf=-5.94,PX=Math.round(500*QK),FS=50*PX/500,pad=.12,gap=.07,ig=.1,bd=.21;
  const mc=document.createElement('canvas').getContext('2d');mc.font='700 '+FS+'px sans-serif';
  const lab=q=>LANG==='jp'?(BTN_JP[q.n]||q.n):q.n;
  const lw=BTN.map(q=>mc.measureText(lab(q)).width/PX);
  const bw=pad*2+lw.reduce((u,v)=>u+v,0)+BTN.length*(bd+gap)+(BTN.length-1)*ig;
  const pos=[];let lx=pad;BTN.forEach((q,i)=>{pos.push(lx);lx+=bd+gap+lw[i]+ig;});
  const tx=ctex(Math.round(bw*PX),Math.round(bh*PX),(g,w,h)=>{
    g.fillStyle='#e8ebf0';g.fillRect(0,0,w,h);g.fillStyle='#14161a';g.textBaseline='middle';g.textAlign='left';
    g.font='700 '+FS+'px sans-serif';
    BTN.forEach((q,i)=>g.fillText(lab(q),(pos[i]+bd+gap)*PX,h/2+2));
  });
  tx.wrapS=tx.wrapT=T.ClampToEdgeWrapping;
  const row=new T.Group();row.position.set(bx,by,zf);scene.add(row);
  const put=o=>{row.add(o);o.position.sub(row.position);return o;};   // same world position, now relative to the row
  put(plane(bw+.2,bh+.2,bx+.04,by-.05,-5.98,0,0,new T.MeshBasicMaterial({map:softShadowTex(),color:0x000000,transparent:true,opacity:.7,depthWrite:false})));
  put(box(bw,bh,.03,bx,by,-5.96,std({color:0xe8ebf0,roughness:.9})));
  const face=put(plane(bw,bh,bx,by,zf+.004,0,0,std({map:tx,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6})));
  BTN.forEach((q,i)=>{
    const cx=pos[i]+bd/2-bw/2;
    const ring=put(new T.Mesh(new T.CylinderGeometry(bd/2,bd/2,.03,28),std({color:0x1a1a1e,roughness:.5})));ring.rotation.x=PI2;ring.position.set(cx,0,.015);
    const m=put(new T.Mesh(new T.CylinderGeometry(bd*.37,bd*.435,.05,28),new T.MeshBasicMaterial({color:q.c,toneMapped:false})));
    m.rotation.x=PI2;m.position.set(cx,0,.04);q.m=m;q.z=.04;
    const x0=i?pos[i]-ig/2:0,x1=i<BTN.length-1?pos[i]+bd+gap+lw[i]+ig/2:bw;
    const hp=put(plane(x1-x0,bh+.16,bx-bw/2+(x0+x1)/2,by,zf+.1,0,0,new T.MeshBasicMaterial({visible:false})));
    hp.userData.i=i;btnHits.push(hp);
  });
  const hex=n=>'#'+n.toString(16).padStart(6,'0'),unhex=s=>parseInt(s.slice(1),16);
  const gl=new T.PointLight(0xffd9a0,.5,6,2);gl.position.set(bx,F+2.6,-4.6);add(gl);   // soft light so the video wall and the buttons read as real objects
  editTarget(name,row,{
    fields:BTN.map((q,i)=>({key:'color'+i,label:q.n,type:'color',get:()=>hex(q.c),set:v=>{q.c=unhex(v);q.m.material.color.set(q.c);}})),
    read:()=>Object.assign(objTransform(row),{props:Object.fromEntries(BTN.map((q,i)=>['color'+i,hex(q.c)]))}),
    apply:v=>{if(v.position)row.position.fromArray(v.position);if(v.rotation)row.rotation.fromArray(v.rotation);if(v.scale)row.scale.fromArray(v.scale);
      if(v.props)BTN.forEach((q,i)=>{const c=v.props['color'+i];if(c){q.c=unhex(c);q.m.material.color.set(q.c);}});}
  });
  return face;
}
const btnHits=[];let btnFace;
btnFace=buttonRow('buttons.goliath',-12.91,F+1.38,BTN,btnHits);
function lightBtns(a){BTN.forEach((q,j)=>q.m.material.color.set(q.c).multiplyScalar(j===a?1:.5));}
lightBtns(0);
let seqT=null,seqI=0,seqB=null;const seqPos={};
vid.addEventListener('loadedmetadata',()=>{if(vid._rt){vid.currentTime=vid._rt;vid._rt=0;}});
function setSrc(f,t){if(!vid.src.endsWith(f)){vid._rt=t||0;vid.src=clip(f);vid.load();}else vid.currentTime=t||0;playIf(vid);}
function stopSeq(){clearTimeout(seqT);seqT=null;vid.onended=null;}
function seqStep(){   // every clip plays its first 3s and always restarts from 0; the 'fi' clip plays to its end
  stopSeq();const b=seqB,s=b.s,idx=seqI%s.length,f=s[idx],full=b.fi===idx;
  vid.loop=!full;setSrc(f,0);
  if(full)vid.onended=()=>{seqPos[f]=0;seqI++;seqStep();};
  else seqT=setTimeout(()=>{seqI++;seqStep();},3000);
}
function showImg(b){stopSeq();vid.pause();if(!b._t){b._t=new T.TextureLoader().load(b.img,t=>{b._r=t.image.width/t.image.height;if(vidScreen.material.map===t)fitImg(b);});b._t.encoding=pVid.encoding;b._t.minFilter=T.LinearFilter;b._t.generateMipmaps=false;}vidScreen.material.map=b._t;if(b._r)fitImg(b);}
function fitImg(b){const r=b._r/(3.6/2.025);vidScreen.scale.set(r<1?r:1,r>1?1/r:1,1);}
function showVidTex(){vidScreen.material.map=pVid;vidScreen.scale.set(1,1,1);}
function pressBtn(i){
  const b=BTN[i];stopSeq();seqB=b;seqI=0;
  if(b.img)showImg(b);
  else{showVidTex();if(b.s){b.s.forEach(f=>seqPos[f]=0);seqStep();}else{vid.loop=true;setSrc(b.v);}}
  vidPlaqueMesh.userData.set(...TXT[b.k],...META[b.k],'#'+b.c.toString(16).padStart(6,'0'),b.k==='g'?GHJ:'',b.k==='g'?GHE:'');
  lightBtns(i);
  b.m.position.z=b.z-.03;setTimeout(()=>{b.m.position.z=b.z;},170);
}

