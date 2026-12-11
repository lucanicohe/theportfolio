function size(reason){
  const w=innerWidth,h=innerHeight;
  const r=QS.has('pr')?PR:Math.min(PR,Math.sqrt(MAX_PIX/(w*h)));   // native up to 2x; never more than ~MAX_PIX; ?pr= pins
  ren.setPixelRatio(r);
  ren.setSize(w,h,false);
  cam.aspect=w/h;cam.updateProjectionMatrix();
  if(lastRatio===null||Math.abs(r-lastRatio)>1e-4){PR_LOG.push({t_ms:+(performance.now()-PERF_T0).toFixed(1),timestamp:new Date().toISOString(),pixel_ratio:+r.toFixed(4),previous_ratio:lastRatio===null?null:+lastRatio.toFixed(4),avg_frame_ms:+pA.toFixed(2),reason:reason||'resize',width:w,height:h,canvas_width:ren.domElement.width,canvas_height:ren.domElement.height});lastRatio=r;}
  ren.render(scene,cam);
}
addEventListener('resize',()=>{size('resize');fitNav();bioFrame();updateNav();});
pose(ENT,0,false);lx=cam.position.x;lz=cam.position.z;size('init');updateNav();
try{const nv=performance.getEntriesByType('navigation')[0],fl=sessionStorage.getItem('kobJump');sessionStorage.removeItem('kobJump');if(fl&&nv&&nv.type==='back_forward'){const c=fl==='g'?JGL:fl==='m'?JM:JG;st=c.st;pose(c.pose,1,false);lx=cam.position.x;lz=cam.position.z;jumpOut(c);}}catch(e){}

