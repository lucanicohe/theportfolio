addEventListener('click',e=>{try{clickScene(e);}catch(err){console.warn('click',err);}try{updateTiny();}catch(err){}});
function clickScene(e){
  if(e.target.closest&&e.target.closest('#nav-ui'))return;
  if(window.__editClick&&window.__editClick(e))return;   // ?edit: the gizmo / an editable object took this click
  vgT=0;vidGate(performance.now());   // a click is a user gesture: start the nearby clips now
  if(mv)return;
  ptr.set((e.clientX/innerWidth)*2-1,-(e.clientY/innerHeight)*2+1);
  ray.setFromCamera(ptr,cam);
  const hit=(...o)=>ray.intersectObjects(o).length>0;
  let to=null;
  if(st==='c'){if(hit(bioPlaqueMesh,bioHit)||bioNear(e.clientX,e.clientY))to='cp';}
  else if(st==='l'){const h=ray.intersectObjects(btnHits)[0];if(h){pressSt(h.object.userData.i);return;}if(hit(vidScreen,vidMat)){jumpIn(JG);return;}if(hit(lHit))to='lp';}
  else if(st==='m'){const h=ray.intersectObjects(G.btnHits)[0];if(h){pressSt(h.object.userData.i);return;}if(hit(G.screen,G.mat)){if(JM.url)jumpIn(JM);return;}if(hit(G.hit))to='mp';}
  else if(st==='s'){if(hit(sHit))to='sp';}
  else if(st==='d'){if(hit(dHit))to='dp';}
  else if(st==='e'){if(hit(eHit))to='ep';}
  else if(st==='dp')to='d';
  else if(st==='ep')to='e';
  else if(st==='g'){const h=ray.intersectObjects(M.btnHits)[0];if(h){pressSt(h.object.userData.i);return;}if(hit(M.screen,M.mat)){jumpIn(JGL);return;}if(hit(M.hit))to='gp';}
  else if(st==='q'){const h=ray.intersectObjects(Q.btnHits)[0];if(h){pressSt(h.object.userData.i);return;}if(hit(Q.hit))to='qp';}
  else if(st==='r'){if(hit(plaqueMesh,rHit))to='rp';}
  else if(st==='cp')to='c';
  else if(st==='qp'){const h=ray.intersectObjects(Q.btnHits)[0];if(h){pressSt(h.object.userData.i);return;}to='q';}
  else if(st==='mp'){
    const h=ray.intersectObjects(G.btnHits)[0];
    if(h){pressSt(h.object.userData.i);return;}
    if(hit(G.screen,G.mat)){if(JM.url)jumpIn(JM);return;}
    to='m';
  }
  else if(st==='sp')to='s';
  else if(st==='gp'){
    const h=ray.intersectObjects(M.btnHits)[0];
    if(h){pressSt(h.object.userData.i);return;}
    if(hit(M.screen,M.mat)){jumpIn(JGL);return;}
    to='g';
  }
  else if(st==='lp'){
    const h=ray.intersectObjects(btnHits)[0];
    if(h){pressSt(h.object.userData.i);return;}
    if(hit(vidScreen,vidMat)){jumpIn(JG);return;}
    to='l';
  }
  else if(st==='rp')to='r';
  if(to)goTo(to);
}

