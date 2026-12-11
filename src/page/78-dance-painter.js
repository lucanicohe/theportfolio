
(function idle(now){
  perf(now);vidGate(now);if(DBG)DBG(now);
  if(!mv&&kobaton.visible){
    const fy=floorY(kobaton.position.x,kobaton.position.z)+.05;   // always sit on the floor, whatever state we came from
    kobaton.position.y+=(fy-kobaton.position.y)*(1-Math.pow(.8,DT));
    kShadow.position.y=.02;
    if(kPivot.rotation.x||kPivot.rotation.z){kPivot.rotation.x=0;kPivot.rotation.z=0;}else{
      turnStep(.1);
      const s=Math.sin(now*.0032);
      kPivot.position.y=Math.abs(s)*.012;
      if(st==='o'){kLeanT=Math.sin(now*.0018)*.08;headG.rotation.z=Math.sin(now*.0014)*.06;}
      kWings[0].rotation.z=.15+Math.sin(now*.0038)*.09;kWings[1].rotation.z=-.15-Math.sin(now*.0038)*.09;
      kTail.rotation.y=Math.sin(now*.0045)*.10;}
    ren.render(scene,cam);
  }
  requestAnimationFrame(idle);
})(0);
