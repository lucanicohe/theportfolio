const VIDS=[[Q.vid,-60.91],[vid,-12.91],[M.vid,-44.91],[G.vid,-28.91]];let vgT=0,vOn=null;
const VID_PLAY=7,VID_PRELOAD=15;   // only the ONE nearest clip plays, and only while its painting is within 7 m; others sit paused (no decode, no texture upload)
function startPlay(v){   // measure delay from play() to first available video frame; sample dropped frames while playing
  v._playRequestedAt=performance.now();v._awaitingFirstFrame=true;
  try{const q=v.getVideoPlaybackQuality?v.getVideoPlaybackQuality():null;v._dropBase={dropped:q?q.droppedVideoFrames:0,total:q?q.totalVideoFrames:0};}catch(e){}
  v.play().catch(()=>{});
}
function playIf(v){if(v===vOn)startPlay(v);}   // clip sequences (3 s timers) call this, so a far-away clip never restarts by itself
function sampleDropped(v,now){
  if(!v||v.paused||!v.getVideoPlaybackQuality)return;
  try{
    const q=v.getVideoPlaybackQuality(),base=v._dropBase||{dropped:0,total:0},last=v._dropLast||base;
    v._dropSamples=v._dropSamples||[];
    v._dropSamples.push({t_s:+((now-PERF_T0)/1000).toFixed(2),dropped:q.droppedVideoFrames,total:q.totalVideoFrames,dropped_since_last:q.droppedVideoFrames-(last.dropped||0),total_since_last:q.totalVideoFrames-(last.total||0),dropped_since_play:q.droppedVideoFrames-(base.dropped||0)});
    if(v._dropSamples.length>2000)v._dropSamples.shift();v._dropLast={dropped:q.droppedVideoFrames,total:q.totalVideoFrames};
  }catch(e){}
}
function vidGate(now){
  if(now-vgT<250)return;vgT=now;
  let best=null,bd=1e9;
  if(museumReady&&!document.hidden)for(let i=0;i<VIDS.length;i++){const d=Math.abs(cam.position.x-VIDS[i][1]);if(d<bd){bd=d;best=VIDS[i][0];}}
  vOn=bd<VID_PLAY?best:null;
  for(let i=0;i<VIDS.length;i++){const v=VIDS[i][0],d=Math.abs(cam.position.x-VIDS[i][1]);
    if(v===vOn){if(v.paused)startPlay(v);sampleDropped(v,now);}
    else{if(!v.paused)v.pause();if(d<VID_PRELOAD&&!v._pre&&v.readyState===0){v._pre=1;v.preload='auto';v.load();}}}   // start fetching the next clip's first bytes before it is needed
}
// ---- ?debug overlay: fps, frame time, draw calls, triangles, lights, pixel ratio, active videos ----
const DBG=(function(){
  if(!QS.has('debug'))return null;
  const d=document.createElement('pre');d.style.cssText='position:fixed;left:8px;top:8px;margin:0;padding:6px 8px;font:12px/1.35 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.72);z-index:99;pointer-events:none;border-radius:4px;white-space:pre';document.body.appendChild(d);
  let n=0,t0=0,worst=0,sum=0,last=0;
  return now=>{
    if(last){const f=now-last;n++;sum+=f;if(f>worst)worst=f;}last=now;
    if(now-t0<500)return;
    if(n){const i=ren.info,sz=ren.getSize(new T.Vector2());let lights=0;scene.traverse(o=>{if(o.isLight&&o.visible)lights++;});
      const pl=VIDS.filter(e=>!e[0].paused&&e[0].readyState>1).length;
      d.textContent='fps '+(n*1000/(now-t0)).toFixed(1)+'\nframe '+(sum/n).toFixed(1)+' ms  worst '+worst.toFixed(0)+'\ncalls '+i.render.calls+'  tris '+i.render.triangles+'\nlights '+lights+'  shadows '+(ren.shadowMap.enabled?'on':'off')+'\npixel ratio '+ren.getPixelRatio().toFixed(2)+'  (cap '+PR_CAP.toFixed(2)+')  '+ren.domElement.width+'x'+ren.domElement.height+'\nMSAA '+(AA?'on':'off')+'\nvideos playing '+pl+'/'+VIDS.length+' '+VIDS.filter(e=>!e[0].paused&&e[0].videoWidth).map(e=>e[0].videoWidth+'x'+e[0].videoHeight).join(',')+'\ngeom '+i.memory.geometries+'  tex '+i.memory.textures;}
    n=0;sum=0;worst=0;t0=now;};
})();
