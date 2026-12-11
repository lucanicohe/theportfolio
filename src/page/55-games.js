
// ---- Painting factory (Mika, Guilty Lane): same frame / plaque / buttons look as Goliath 9000 ----
function mkGame(o){
  const vid=document.createElement('video');vid.src=clip(o.src);vFall(vid);vid.loop=true;vid.muted=true;vid.playsInline=true;vid.preload='none';
  const pV=new T.VideoTexture(vid);vtFix(pV,vid);pV.minFilter=pV.magFilter=T.LinearFilter;pV.encoding=T.sRGBEncoding;
  const x=o.x,y=o.fy,vw=o.vw,vh=o.vh,m=o.m||.36,t=.07,w=vw+2*m,h=vh+2*m,{TXT,META,BTN}=o;
  const blk=std({color:0x111111,roughness:.28,metalness:.15});
  plane(w+2*t,h+2*t,x+.05,y-.05,-5.98,0,0,new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.24}));
  const mat=plane(w,h,x,y,-5.96,0,0,std({color:0xf2ede2,roughness:.82})),screen=plane(vw,vh,x,y,-5.955,0,0,new T.MeshBasicMaterial({map:pV,toneMapped:false}));
  box(w+2*t,t,.08,x,y+h/2+t/2,-5.93,blk);box(w+2*t,t,.08,x,y-h/2-t/2,-5.93,blk);
  box(t,h,.08,x-w/2-t/2,y,-5.93,blk);box(t,h,.08,x+w/2+t/2,y,-5.93,blk);
  if(o.fit){plane(vw,vh,x,y,-5.9575,0,0,new T.MeshBasicMaterial({color:0x000000}));   // clips keep their own aspect (no stretching), black bars fill the rest
    const fv=()=>{if(screen.material.map!==pV||!vid.videoWidth)return;const r=(vid.videoWidth/vid.videoHeight)/(vw/vh);screen.scale.set(r<1?r:1,r>1?1/r:1,1);};vid.addEventListener('loadedmetadata',fv);vid.addEventListener('resize',fv);}
  const phT=ctex(640,360,(g,W,H)=>{const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0e3a5c');gr.addColorStop(1,'#04121f');g.fillStyle=gr;g.fillRect(0,0,W,H);g.fillStyle='rgba(255,255,255,.9)';g.textAlign='center';g.textBaseline='middle';g.font='700 40px sans-serif';g.fillText('Video coming soon / \u52d5\u753b\u6e96\u5099\u4e2d',W/2,H/2-8);g.font='400 20px sans-serif';g.fillStyle='rgba(255,255,255,.55)';g.fillText(o.src,W/2,H/2+36);});
  vid.addEventListener('error',()=>{const f=decodeURIComponent(vid.src.split('/').pop()),u=clipUrls(f).map(x=>new URL(x,location.href).href);if(decodeURI(vid.src)===decodeURI(u[u.length-1])){vid._missing=true;screen.material.map=phT;screen.material.needsUpdate=true;screen.scale.set(1,1,1);}});   // clip missing everywhere: a placeholder frame instead of a black screen
  vid.addEventListener('loadeddata',()=>{if(vid._missing){vid._missing=false;screen.material.map=pV;screen.material.needsUpdate=true;}});
  if(o.FB)vid.addEventListener('error',()=>{const f=decodeURIComponent(vid.src.split('/').pop());if(o.FB[f]){vid.src=clip(o.FB[f]);vid.load();playIf(vid);}});
  const plaque=museumCard(x+3.21,F+2.75,2.0,3.4,760,1290,'',META.g[0],TXT.g[0],'',META.g[1],TXT.g[1],1.3,META.g[2],META.g[3],'#2ecc55',o.hj||'',o.he||'',true,false,1,'plaque.'+o.id);
  plaque.userData.fit(()=>Object.keys(TXT).map(k=>[...TXT[k],...META[k],k==='g'?(o.hj||''):'',k==='g'?(o.he||''):'']),F+3.0);
  const hit=plane(6.6,5.2,x+.91,F+2.5,-5.9,0,0,new T.MeshBasicMaterial({visible:false}));
  const btnHits=[];
  const fv0=()=>{if(!o.fit||!vid.videoWidth){screen.scale.set(1,1,1);return;}const r=(vid.videoWidth/vid.videoHeight)/(vw/vh);screen.scale.set(r<1?r:1,r>1?1/r:1,1);};
  buttonRow('buttons.'+o.id,x,F+1.38,BTN,btnHits);
  let seqT=null,seqI=0,seqB=null;const seqPos={};
  vid.addEventListener('loadedmetadata',()=>{if(vid._rt){vid.currentTime=vid._rt;vid._rt=0;}});
  const setSrc=(f,tt)=>{if(!vid.src.endsWith(f)){vid._rt=tt||0;vid.src=clip(f);vid.load();}else vid.currentTime=tt||0;playIf(vid);};
  const step=()=>{clearTimeout(seqT);vid.onended=null;const s=seqB.s,k=seqI%s.length,f=s[k],full=seqB.full||k===s.length-1;   // clips with another clip after them play 3s from their start, the last clip plays in full, then restart
    vid.loop=!full;setSrc(f,0);
    if(full)vid.onended=()=>{seqI++;step();};else seqT=setTimeout(()=>{seqI++;step();},3000);};
  const light=a=>BTN.forEach((q,j)=>q.m.material.color.set(q.c).multiplyScalar(j===a?1:.5));light(0);
  const fitI=b=>{const r=b._r/(vw/vh);screen.scale.set(r<1?r:1,r>1?1/r:1,1);};
  const showI=b=>{clearTimeout(seqT);vid.onended=null;vid.pause();if(!b._t){b._t=new T.TextureLoader().load(b.img,t=>{b._r=t.image.width/t.image.height;if(screen.material.map===t)fitI(b);});b._t.encoding=pV.encoding;b._t.minFilter=T.LinearFilter;b._t.generateMipmaps=false;}screen.material.map=b._t;if(b._r)fitI(b);};
  const press=i=>{const b=BTN[i];clearTimeout(seqT);vid.onended=null;seqB=b;seqI=0;
    if(b.img)showI(b);
    else{screen.material.map=pV;fv0();if(b.s){b.s.forEach(f=>seqPos[f]=0);step();}else{vid.loop=true;setSrc(b.v);}}
    if(o.go)plaque.userData.set(...TXT[b.k],...META[b.k],'#'+b.c.toString(16).padStart(6,'0'),b.k==='g'?o.hj:'',b.k==='g'?o.he:'');
    else plaque.userData.set(...TXT[b.k],...META[b.k],'#'+b.c.toString(16).padStart(6,'0'));
    light(i);
    b.m.position.z=b.z-.03;setTimeout(()=>{b.m.position.z=b.z;},170);};
  return {vid,screen,mat,plaque,hit,btnHits,press,colors:()=>BTN.map(q=>q.c),active:()=>seqB?BTN.indexOf(seqB):0};
}

// ---- mika.exe (x -40.91): 4:3 frame, old school Windows XP style ----
const M=mkGame({id:'mika',x:-44.91,fy:F+3.3,vw:3.5,vh:2.625,m:.1,fit:true,go:true,T:{d:["90年代末〜2000年代初めの雰囲気。","Late 90s, early 2000s style."],u:["本物に見えて、全部自作です。","Looks real, but all my own UI."],e:["何をするか分からない怖さ。","You never know what she does."],p:["ミカはPCに潜むウイルス。","Mika is a virus on your PC."]},src:'mika_copy.mp4',tj:'私は3Dだけでなく、日本風の2Dゲームも作れます。',te:'I can do not only 3D but also Japanese-style 2D games.',
  hj:'',he:'',
  BTN:[{n:'Game',c:0x2ecc55,v:'mika_copy.mp4',k:'g'},{n:'2D',c:0x2f7de8,v:'mika2d.mp4',k:'d'},{n:'UI',c:0xf5b800,v:'mikaui.mp4',k:'u'},{n:'VFX',c:0xb44cff,v:'mikavfx.mp4',k:'e',s:['mikavfx.mp4','mikaglitch.mp4'],full:true},{n:'Planning',c:0x19c9d6,img:'assets/clips/mika_exe/planning.jpg',k:'p'}],
  META:{g:['ミカ.exe','mika.exe','HTML / JavaScript','HTML / JavaScript'],d:['2Dアート','2D','Photoshop','Photoshop'],u:['UI','UI','Photoshop / HTML','Photoshop / HTML'],e:['エフェクト (VFX)','VFX','Photoshop / JavaScript','Photoshop / JavaScript'],p:['企画','Planning','PowerPoint','PowerPoint']},
  TXT:{
    g:["ミカ.exeは、ゲームジャムで1週間、HTMLとJavaScriptで一人で作った日本風ホラーノベルゲームです。AIは作業を速める道具として使い、アイデアとデザインは私のものです。絵画をクリックすると、ゲームをプレイできます。",
        "mika.exe is a Japanese horror novel game I made alone in 1 week for a game jam, with HTML and JavaScript. I use AI as a tool to speed up the work, but the ideas and design are mine. Click the painting to play the game."],
    d:["ミカはPhotoshopで描いたオリジナルキャラクターで、背景も90年代末のノベルゲーム風です。3Dだけでなく日本風の2Dも作れることを見せたかったです。アニメーションを滑らかに動かすのはAIに手伝ってもらいました。",
        "Mika is an original character I drew in Photoshop, with backgrounds in the style of late 90s novel games, to show I can do Japanese-style 2D games as well as 3D. AI helped me make the animations run smoothly."],
    u:["Windows XPの画面は、HTMLとJavaScriptで一から作りました。AIにも手伝ってもらいました。アイコンなどのUI素材は、正確さのためにネットで本物のXPのものを探しました。",
        "I built the Windows XP desktop from scratch in HTML and JavaScript, with some help from AI. For accuracy I searched online for the real XP icons and UI parts instead of drawing them myself."],
    e:["ミカが怒ると画面がグリッチし、閉じられないウィンドウが出続け、最後にフリーズします。効果は私が考え、グリッチのコードはAIに手伝ってもらって速く作りました。ミカがPCのウイルスに感じられるようにしました。",
        "When Mika gets angry the screen glitches, windows will not close, and then everything freezes. I designed these effects myself and let AI help me write the glitch code faster, so she feels like a virus on your PC."],
    p:["ミカはこのPCから出たがっていて、ファイルを変えて自由にしてほしいと誘ってきます。昔の日本のノベルゲームと2000年代初めのホラーゲームを組み合わせたのは、私のアイデアです。AIは使っていません。",
        "Mika wants out of this computer and tempts you to change files to free her. I came up with combining old-school Japanese novel games with early-2000s horror games. No AI was used for the idea, it is all mine."]
}});

// ---- Statue room lights (the room itself is in museum.glb): wall sconce glow + lights and the spotlight on the statue ----
(function(){
  const cx=XN,zS=-6.0;
  const glowT=ctex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,222,155,1)');r.addColorStop(.4,'rgba(255,200,120,.35)');r.addColorStop(1,'rgba(255,190,100,0)');g.fillStyle=r;g.fillRect(0,0,w,h);});
  glowT.wrapS=glowT.wrapT=T.ClampToEdgeWrapping;
  [-1,1].forEach(sd=>{const X0=cx+sd*(IW-.05),Xc=X0-sd*.28,Y=F+2.75,Z=-6.5;
    const sp=new T.Sprite(new T.SpriteMaterial({map:glowT,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.6,fog:false}));sp.scale.set(1.3,1.3,1);sp.position.set(Xc,Y+.12,Z);add(sp);
    const pl=new T.PointLight(0xffc98a,.5,7,2);pl.position.set(Xc-sd*.25,Y+.15,Z+.3);add(pl);});
  const sp=new T.SpotLight(0xfff0d6,2.0,12,PI/6,.85,1.4);sp.position.set(cx,F+4.5,-3.6);const o=new T.Object3D();o.position.set(cx,F+1.7,-6.4);scene.add(o);sp.target=o;add(sp);
})();
const sHit=plane(2*HW,4.9,XN,F+2.35,-5.9,0,0,new T.MeshBasicMaterial({visible:false}));

// ---- DANCE INTERLUDE (between mika.exe and Guilty Lane): a small stage, Kobaton walks on and dances; label about optimization ----
const DX=XN-16,DZ=-7.5;   // stage centre x/z, radius, height (floorY knows about it). It stands in the new recess room between mika.exe and Guilty Lane, the same way the statue stands in its recess
const EX=XN-32,EZ=DZ;   // dance stage: centre of the third recess room (real room in museum.glb)
const dHit=plane(2*HW,4.9,DX,F+2.35,-5.9,0,0,new T.MeshBasicMaterial({visible:false})),eHit=plane(2*HW,4.9,EX,F+2.35,-5.9,0,0,new T.MeshBasicMaterial({visible:false}));   // click a room to zoom to its plaque
[DX,EX].forEach(cx=>{
  const glowT=ctex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,222,155,1)');r.addColorStop(.4,'rgba(255,200,120,.35)');r.addColorStop(1,'rgba(255,190,100,0)');g.fillStyle=r;g.fillRect(0,0,w,h);});
  glowT.wrapS=glowT.wrapT=T.ClampToEdgeWrapping;
  [-1,1].forEach(sd=>{const X0=cx+sd*(IW-.05),Xc=X0-sd*.28,Y=F+2.75,Z=-6.5;
    const sp=new T.Sprite(new T.SpriteMaterial({map:glowT,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.6,fog:false}));sp.scale.set(1.3,1.3,1);sp.position.set(Xc,Y+.12,Z);add(sp);
    const pl=new T.PointLight(0xffc98a,.38,7,2);pl.position.set(Xc-sd*.25,Y+.15,Z+.3);add(pl);});
});
// ---- section display stands in the three empty rooms (lobby style floor stands) ----
const SEC={};
SEC.s=standPlaque('stand.section.s',-19.55,-4.9,0,1.8,'Who am I',
  '私はテクニカルアーティストとして働きたく、将来はクリエイティブディレクターになりたいです。見た目を良くすること、そして作品に命を吹き込むことが好きです。コーディングよりも、良いデザインと楽しいゲームプレイを大切にしています。',
  'Who am I',
  "I want to work as a technical artist and in the future as a creative director. I'm passionate about making things look good and making them come alive. More than coding, I value good design and fun gameplay.");
SEC.d=standPlaque('stand.section.d',-36.055,-4.9,0,1.8,'ゴーレム',
  'ユダヤの伝説に、ゴーレムの話があります。紙に命令を書いて口に入れると、ゴーレムは何でもやってくれます。AIも同じで、人間が命令を書いて口に入れなければ動けません。命令は慎重に書く必要があります。「楽しいゲームを作って」と書いても、ゴーレムは「楽しい」が何か分かりません。体は粘土で、人間の体ではなく、楽しさを経験したことがないからです。ゴーレムは単調な作業は得意ですが、結局は自分で考えられず、人間が必要です。',
  'GOLEM',
  'There is a Jewish legend about a golem, which does everything once you write a command on a piece of paper and put it in its mouth. AI is the same and cannot work without a person. If you write “make me a fun game”, how would the golem know what “fun” is? It has a clay body and has never experienced fun. It is good for monotonous work, but it cannot think on its own and needs a human.');
SEC.e=standPlaque('stand.section.e',-52.055,-4.9,0,1.8,'成長',
  '人が死ぬのは、体が止まった時ではなく、成長を止めた時です。私はいつも新しいやり方や新しい技術を学びたいと思っています。自分を常に学ぶ者だと思い、技を磨いて、どんどん強くなっていきます。',
  'Growth',
  'People die not when their body fails but when they stop growing. I always want to learn new ways of doing things and new technologies. I always see myself as a learner, getting stronger and stronger at my craft.');

// ---- pedestal + hologram next to the "who am I" stand: cycles role1-3 ----
(function(){
  const x=-21.4,z=-5.35,gY=F;
  const blk=std({color:0x1a1b1e,roughness:.5,metalness:.25});
  const grp=new T.Group();grp.position.set(x,gY,z);scene.add(grp);
  const base=new T.Mesh(new T.CylinderGeometry(.42,.46,.08,24),blk);base.position.y=.04;base.castShadow=base.receiveShadow=true;grp.add(base);
  const col=new T.Mesh(new T.CylinderGeometry(.24,.30,.82,24),blk);col.position.y=.49;col.castShadow=col.receiveShadow=true;grp.add(col);
  const top=new T.Mesh(new T.CylinderGeometry(.36,.30,.06,24),blk);top.position.y=.93;top.castShadow=top.receiveShadow=true;grp.add(top);
  editTarget('pedestal.role',grp);
  const texs=['assets/role1.png','assets/role2.png','assets/role3.png'].map(f=>new T.TextureLoader().load(f));
  texs.forEach(t=>{t.encoding=T.sRGBEncoding;t.minFilter=T.LinearFilter;t.generateMipmaps=false;});
  const H=1.55,W=H*(887/1152),U={map:{value:texs[0]},uT:{value:0},uG:{value:0}};
  const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform sampler2D map;uniform float uT,uG;
  float h(float n){return fract(sin(n*91.3458)*47453.5453);}
  void main(){
    float row=floor(vUv.y*170.);
    float gb=step(.985-.7*uG,h(floor(uT*7.)+floor(vUv.y*14.)));
    vec2 uv=vUv+vec2(gb*(h(row+uT)-.5)*(.06+.25*uG)+(h(floor(uT*18.))-.5)*.05*uG+sin(vUv.y*40.+uT*3.)*.002,0.);
    vec4 t=texture2D(map,uv);
    float l=t.r;
    float sc=.82+.18*step(.5,fract(vUv.y*170.));
    sc*=.92+.08*h(row+floor(uT*24.));
    float fl=.82+.18*sin(uT*47.)*sin(uT*13.)+.06*h(floor(uT*30.));
    float cyc=mod(uT,5.5),p=clamp(cyc/1.3,0.,1.),act=step(cyc,1.3);
    float beam=act*exp(-pow((vUv.y-(1.-p))*55.,2.));
    vec3 col=mix(vec3(.05,.45,.75),vec3(.35,.82,1.),l);
    col=mix(col,vec3(.8,.95,1.),beam);
    float a=t.a*clamp((.7+.55*l)*sc*fl+beam*.5,0.,1.4)*smoothstep(0.,.012,vUv.y);
    gl_FragColor=vec4(col*a,a);}`});
  const mesh=new T.Mesh(new T.PlaneGeometry(W,H),mat);mesh.position.set(x,gY+1.02+H/2,z+.02);mesh.renderOrder=5;add(mesh);
  editTarget('hologram.role',mesh);
  let k=0,last=0;
  PRE.push(()=>{const now=performance.now();U.uT.value=now/1000;U.uG.value=Math.max(0,U.uG.value-DT*.05);
    if(now-last>1000){last=now;k=(k+1)%3;U.map.value=texs[k];U.uG.value=1;}});   // one photo per second, with a glitch burst between them
})();


// ---- Guilty Lane (x -24.91): original Game / 3D / UI / VFX / Rendering ----
const G=mkGame({id:'guilty',x:-28.91,fy:F+3.2,vw:3.6,vh:2.025,m:.1,src:'guiltylanegameplay.mp4',go:true,tj:'',te:'',
  T:{d:["簡単な2Dゲームも作れましたが、それでは楽しくありません。だからデザイン担当として、独自の魅力を持つ一人称3Dゲームにしました。","We could have easily built a simple 2D game, but that wouldn't be fun, right? So as the designer in charge I went for a first person 3D game with its own unique charm."],u:["良いデザインはゲームに命を吹き込み、遊んで楽しくします。","Good design makes a game come alive, it makes it fun to play."]},
  hj:'',he:'',
  FB:{'guiltylanetexture.mp4':'guilty3d2.mp4','guiltylaneUInew.mp4':'guiltytitle.mp4','guiltylaneUIshop.mp4':'guiltytitle.mp4','guiltylaneUIpachinko.mp4':'guiltytitle.mp4','guiltylanerendering.mp4':'guiltylanevisuals.mp4'},
  BTN:[{n:'Game',c:0x2ecc55,v:'guiltylanegameplay.mp4',k:'g'},{n:'3D',c:0x2f7de8,v:'guilty3d2.mp4',k:'d',s:['guilty3d2.mp4','guiltylanetexture.mp4','guiltylanevisuals.mp4']},{n:'UI',c:0xf5b800,v:'guiltylaneUInew.mp4',k:'u',s:['guiltylaneUInew.mp4','guiltylaneUIshop.mp4','guiltylaneUIpachinko.mp4','guiltytitle.mp4']},{n:'VFX',c:0xb44cff,v:'guiltylaneeffects.mp4',k:'e'},{n:'Rendering',c:0xf03a2e,v:'guiltylanerendering.mp4',k:'v'},{n:'Planning',c:0x19c9d6,v:'guiltytitle.mp4',k:'p'}],
  META:{e:['エフェクト (VFX)','VFX','Unity','Unity'],g:['ギルティ・レーン','Guilty Lane','Unity','Unity'],d:['3Dモデル','3D','Blender / Photoshop / Blockbench','Blender / Photoshop / Blockbench'],u:['UI','UI','Unity','Unity'],v:['レンダリング','Rendering','Unity','Unity'],p:['企画','Planning','ブレインストーミング','Brainstorming']},
  TXT:{
    g:["トロッコ問題をテーマにした哲学的なゲームです。プログラマーと作り、ハッカソンで優勝し、2025年のベストゲームに選ばれました。担当はデザインとテクニカルアート。絵画をクリックすると、ゲームをプレイできます。",
        "A philosophical game about the trolley problem, made with a team of programmers. It won the hackathon and was voted best game of 2025. My role: designer and technical artist. Click the painting to play the game."],
    d:["美しい3Dデザインが大好きなので、雑誌、レコードプレーヤー、ポスター、コバトンまで車内を自分で作りました。プログラマーはメモリの無駄と言うかもしれませんが、みんな気に入ってくれました。WebGL用に軽くしました。",
        "I love beautiful 3D design, so I built the train interior myself: a magazine, a record player, posters and Kobaton. A programmer might call that a waste of memory, but people loved it. It is all rebuilt lighter for WebGL."],
    u:["没入感のために、UIは画面の上に重ねず、電車内のコンピューターの中に入れました。ショップとパチンコのミニゲームも同じで、UIはすべて私が作りました。UIを世界の一部にするのが、一番楽しいです。",
        "I put the UI inside the train's computer displays, not on top of the screen, so the player stays immersed. The shop and pachinko mini game work the same way, and it is all mine. Making UI part of the world is the fun part."],
    e:["被害者は当たると反応し、血が少しずつ画面に溜まっていくので、選択の跡が残ります。電車が止まると、人の目のように遠景がぼけます。どのエフェクトも、プレイヤーが入り込めるように作りました。",
        "Victims react when you hit them and the blood slowly builds up on the screen, so every choice leaves a mark. When the train stops, depth of field blurs the distance like a human eye. Every effect is there for immersion."],
    v:["ライティング、ポストプロセス、カラーグレーディングを担当しました。スポットライトは線路の一部しか照らさず、先が見えません。シーンに命を吹き込むのが情熱で、だからテクニカルアーティストかデザイナーになりたいです。",
        "I did the lighting, post-processing and color grading. The spotlight lights only part of the track, so you never see ahead. Bringing a scene to life is my passion, and why I want to be a technical artist or designer."],
    p:["簡単な2Dゲームも作れましたが、それでは楽しくありません。だからデザイン担当として、独自の魅力を持つ一人称3Dゲームにしました。美しいものが好きだからです。チームでは、デザインとプログラムをつなぐ役になりたいです。",
        "A simple 2D game would be easy, but not fun, right? So as the designer I chose a first person 3D game with its own charm, because I love beautiful things. In a team, I want to link design and programming."]
}});

// ---- Squid simulator (x -56.91): Game / Idea / Shader / Sculpting / WebGL. The real Bigfin Reef Squid video is squidreal.mp4 in assets/clips/squid_simulator/ (optimized, no audio); the other clips (squid.mp4, squidshader.mp4, squidsculpt.mp4, squidwebgl.mp4) are optional and fall back if missing ----
const Q=mkGame({id:'squid',x:-60.91,fy:F+3.2,vw:3.3,vh:1.856,src:'squidreal.mp4',go:true,tj:'',te:'',
  hj:'',he:'',
  T:{d:["世界で一番のゲームデザイナーは神であり、私たちはその作品をまねることしかできません。","The best game designer in the world is God, we can only copy his work."],u:["テクニカルアーティストとして、シェーダーについて本当に幅広いスキルを学びました。","As a technical artist I learned a huge variety of skills when it comes to shaders."],e:["私は最高の3Dモデラーだとは言いませんが、チームを助けるには十分な力があります。","I don't claim to be the best 3D modeler but I know enough to help out the team."],v:["失敗から学べるので、これがこれからより良いゲームを作る助けになります。","You learn from mistakes, this helps you make better games in the future."]},
  FB:{'squidsculpt.mp4':'squid.mp4','squidwebgl.mp4':'squidshader.mp4'},
  BTN:[{n:'Game',c:0x2ecc55,v:'squidreal.mp4',k:'g'},{n:'3D',c:0x2f7de8,v:'squidsculpt.mp4',k:'e'},{n:'VFX',c:0xb44cff,v:'squidshader.mp4',k:'u'},{n:'Rendering',c:0xf03a2e,v:'squidwebgl.mp4',k:'v'}],
  META:{g:['いかいかす','Squid Simulator','Unity','Unity'],e:['3Dモデル','3D','Blender','Blender'],u:['VFX','VFX','Shader Graph / HLSL','Shader Graph / HLSL'],v:['レンダリング','Rendering','Unity / HLSL','Unity / HLSL']},
  TXT:{
    g:["リアルなイカの動画を遊べるUnityゲームにする挑戦として作りました。光や水、動きを研究して再現しました。目的は、完璧なゲームではなく新しいことを学ぶことでした。絵画をクリックすると、ゲームをプレイできます。",
        "I challenged myself to turn a real squid video into a playable Unity game, studying its light, water and movement. The goal was to learn new things, not to make a perfect game. Click the painting to play the game."],
    u:["ShaderGraphとHLSLを初めて学び、その違いと、独自のマテリアルや効果の作り方を理解しました。コースティクス、水の揺れ、水中のポストプロセスは、すべて自作です。",
        "I learned Shader Graph and HLSL for the first time, the difference between them, and how to make custom materials and effects. I made all the water effects myself: caustics, water wobble and the underwater post process."],
    e:["Blenderで初めてスカルプトをしました。イカは生き物で、角ばったロボットではないからです。テクスチャも背景の岩や海藻も同じ方法で自作し、ボーンを入れてUnityで動かしました。",
        "My first time sculpting in Blender instead of normal modeling, because a squid is a living thing, not a robot with rough edges. I made all textures, rocks and seaweed myself this way, then rigged them with bones for Unity."],
    v:["ShaderGraphのシェーダーの多くはWebGLで動かなかったので、HLSLと工夫で一から作り直しました。揺れはカメラ前の板、コースティクスは新しいHLSLマテリアルで、軽く動きます。",
        "Many Shader Graph shaders did not work on WebGL, so I rebuilt them from scratch with HLSL and clever tricks. The wobble is a quad in front of the camera and the caustics a new HLSL material, all optimized for WebGL."]
}});
