/* Nico's Golf Lab — approved welcome animation. No data storage or network access. */
(function(){
  'use strict';
  // This module runs only once on an actual document load, not on internal renders.
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(document.hidden)return;
  const app=document.getElementById('app');
  if(!app || !app.querySelector('header.home'))return;
  const overlay=document.createElement('button');
  overlay.id='golf-welcome-intro';
  overlay.type='button';
  overlay.setAttribute('aria-label','Welkomstanimatie overslaan');
  overlay.innerHTML='<span class="golf-welcome-stage"><svg class="golf-welcome-swing" viewBox="119 -60 430 439" aria-hidden="true"><g data-golf-intro="ground"></g><g data-golf-intro="trail"></g><g data-golf-intro="figure"></g><g data-golf-intro="ball"></g></svg></span>';
  const el=id=>overlay.querySelector('[data-golf-intro="'+id+'"]');
  const stage=overlay.querySelector('.golf-welcome-stage');
  let frame=0,watchdog=0,closingTimer=0,closing=false,removed=false,start=0;
  let previousOverflow='',scrollLocked=false,previousInert=false,inertChanged=false;
  function cleanup(){
    if(removed)return;
    removed=true;closing=true;
    cancelAnimationFrame(frame);clearTimeout(watchdog);clearTimeout(closingTimer);
    window.removeEventListener('resize',layout);
    window.removeEventListener('keydown',onKey);
    document.removeEventListener('visibilitychange',onVisibility);
    if(window.visualViewport)window.visualViewport.removeEventListener('resize',layout);
    overlay.remove();
    if(scrollLocked)document.documentElement.style.overflow=previousOverflow;
    if(inertChanged)app.inert=previousInert;
  }
  function layout(){
    if(removed)return;
    const header=app.querySelector('header.home');
    if(!header){cleanup();return;}
    const r=app.getBoundingClientRect(),h=header.getBoundingClientRect();
    const top=Math.max(0,h.bottom),height=Math.max(0,window.innerHeight-top);
    if(height<45){cleanup();return;}
    overlay.style.left=r.left+'px';
    overlay.style.width=r.width+'px';
    overlay.style.top=top+'px';
    if(!closing){overlay.style.height=height+'px';stage.style.height=height+'px';}
  }
  function finish(){
    if(removed||closing)return;
    closing=true;cancelAnimationFrame(frame);
    overlay.classList.add('golf-welcome-closing');
    overlay.style.height='0px';
    overlay.tabIndex=-1;
    overlay.setAttribute('aria-hidden','true');
    closingTimer=setTimeout(cleanup,500);
  }
  function onKey(e){if(e.key==='Escape')finish();}
  function onVisibility(){if(document.hidden)cleanup();}
    const V=(x,y,z)=>[x,y,z], plus=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
    const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), len=a=>Math.hypot(...a), unit=a=>mul(a,1/(len(a)||1)), mix=(a,b,t)=>plus(mul(a,1-t),mul(b,t));
    const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)), rad=a=>a*Math.PI/180;
    const ball=V(.055,.81,.025), shaftLen=.93;
    // Pelvis centre, pelvis yaw and tilt; shoulder centre, shoulder yaw and tilt; left grip, shaft direction; trail heel lift.
    const F=[
      [0,    [0,-.075,.91],0,0,[-.035,.165,1.405],0,6,[.0972,.3419,.8527],[-.07364,.49091,-.86809],0],
      [500,  [0,-.075,.91],0,0,[-.035,.165,1.405],0,6,[.0972,.3419,.8527],[-.07364,.49091,-.86809],0],
      [1080,  [-.035,-.075,.91],13,-3,[-.075,.165,1.40],32,-10,[-.39,.32,.94],[-1,-.05,.05],0],
      [1630, [-.055,-.075,.925],29,-2,[-.085,.15,1.415],65,-18,[-.55,.13,1.29],[-.39,-.12,.91],0],
      [2180, [-.045,-.07,.935],40,-2,[-.115,.15,1.435],88,-23,[-.385,-.065,1.68],[.96,-.27,.09],0],
      [2400, [.015,-.075,.925],25,0,[-.09,.165,1.42],80,-19,[-.43,-.005,1.61],[.64,-.42,.65],0],
      [2630, [.08,-.09,.915],-5,3,[-.045,.17,1.405],57,-14,[-.535,.15,1.40],[-.28,-.35,.89],0],
      [2820, [.125,-.10,.915],-23,5,[-.01,.165,1.405],24,2,[-.33,.32,1.02],[-.94,-.2,.10],.015],
      [2940, [.14,-.10,.92],-33,6,[.025,.165,1.405],3,8,[-.095,.35,.865],[-.81,.27,-.52],.035],
      [3050, [.155,-.10,.935],-42,7,[.065,.16,1.415],-16,15,[.18,.355,.83],[-.125,.455,-.805],.075],
      [3190, [.175,-.105,.96],-56,6,[.135,.13,1.44],-42,13,[.51,.27,1.06],[.96,.14,-.24],.13],
      [3440, [.20,-.085,.97],-78,3,[.175,.075,1.49],-77,7,[.53,-.075,1.50],[.35,.04,.94],.19],
      [3560, [.22,-.065,.975],-84,2,[.205,.045,1.50],-85,5,[.44,-.15,1.60],[-.52,-.13,.845],.205],
      [3680, [.24,-.055,.98],-88,1,[.235,.02,1.51],-92,3,[.325,-.205,1.69],[-.83,.39,.39],.215],
      [3795, [.255,-.048,.985],-90,0,[.256,.008,1.515],-94,1,[.25,-.25,1.745],[-.47,.80,-.37],.22],
      [3950, [.265,-.045,.985],-91,0,[.268,.005,1.515],-95,1,[.205,-.265,1.765],[.25,.78,-.57],.22],
      [4300, [.28,-.04,.985],-103,0,[.29,-.008,1.52],-112,0,[.15,-.27,1.77],[.45,.78,-.45],.22],
      [4800, [.28,-.04,.985],-103,0,[.29,-.008,1.52],-112,0,[.15,-.27,1.77],[.45,.78,-.45],.22]
    ];
    function axis(yaw,tilt){return V(Math.cos(rad(yaw))*Math.cos(rad(tilt)),Math.sin(rad(yaw))*Math.cos(rad(tilt)),Math.sin(rad(tilt)));}
    // Interpolate segment poses with continuous velocities, and interpolate club orientation on the unit sphere.
    function direction(a,b,t){a=unit(a);b=unit(b);const d=clamp(dot(a,b),-.99999,.99999),theta=Math.acos(d);if(theta<.001)return unit(mix(a,b,t));return unit(plus(mul(a,Math.sin((1-t)*theta)),mul(b,Math.sin(t*theta))));}
    function interp(ms){
      let i=0;while(i<F.length-2&&ms>F[i+1][0])i++;
      const a=F[i],b=F[i+1],p=F[Math.max(0,i-1)],n=F[Math.min(F.length-1,i+2)];
      const t=clamp((ms-a[0])/(b[0]-a[0]),0,1),dt=b[0]-a[0], e=t*t*(3-2*t);
      function h(v0,v1,prev,next){
        if(v0===v1)return v0;
        const m0=a[0]===p[0]||prev===v0?0:(v1-prev)*dt/(b[0]-p[0]);
        const m1=b[0]===n[0]||next===v1?0:(next-v0)*dt/(n[0]-a[0]);
        return (2*t*t*t-3*t*t+1)*v0+(t*t*t-2*t*t+t)*m0+(-2*t*t*t+3*t*t)*v1+(t*t*t-t*t)*m1;
      }
      return a.map((v,j)=>j===0?ms:j===8?unit(v.map((q,k)=>h(q,b[j][k],p[j][k],n[j][k]))):Array.isArray(v)?v.map((q,k)=>h(q,b[j][k],p[j][k],n[j][k])):h(v,b[j],p[j],n[j]));
    }
    function joint(a,b,l1,l2,hint){
      const diff=sub(b,a),d0=len(diff),d=clamp(d0,.05,l1+l2-.001),u=unit(diff);
      const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
      let bend=sub(hint,mul(u,dot(hint,u)));if(len(bend)<.01)bend=V(0,1,0);
      return plus(plus(a,mul(u,along)),mul(unit(bend),height));
    }
    function reach(a,b,max){const rel=sub(b,a);return len(rel)>max?plus(a,mul(unit(rel),max)):b;}
    function solve(ms){
      const [,hip,hy,ht,shoulder,sy,st,desired,clubDir,heelRaw]=interp(ms);
      const heel=clamp(heelRaw,0,.24),ha=axis(hy,ht),sa=axis(sy,st);
      const lh=plus(hip,mul(ha,.145)),rh=sub(hip,mul(ha,.145)),ls=plus(shoulder,mul(sa,.205)),rs=sub(shoulder,mul(sa,.205));
      const spine=unit(sub(shoulder,hip));
      const neck=plus(shoulder,mul(spine,.09)),head=plus(neck,mul(spine,.115));
      const leadAnkle=V(.285,-.04,.07),trailToe=V(-.29,.155,.026);
      const footTurn=heel/.22;
      const trailAnkle=V(-.29+.09*footTurn,-.04+.095*footTurn,.07+heel);
      const leadToe=V(.34,.155,.026);
      const leadKnee=joint(lh,leadAnkle,.48,.47,V(.09,.95,.05)),trailKnee=joint(rh,trailAnkle,.48,.47,V(.1+.65*footTurn,.9-.4*footTurn,.03));
      let grip=desired.slice(), dir=clubDir;
      if(ms<=2180){
        // One continuous club arc during the backswing, not successive independent club poses.
        const initial=unit(V(-.0736419,.4909136,-.8680902)),top=unit(V(.96,-.27,.09));
        const projection=clamp(dot(initial,top),-1,1);
        const thetaMax=2*Math.PI-Math.acos(projection);
        const tangent=unit(mul(sub(top,mul(initial,projection)),-1));
        const u=clamp((ms-500)/1680,0,1),progress=u*u*(3-2*u);
        const theta=thetaMax*progress;
        dir=unit(plus(mul(initial,Math.cos(theta)),mul(tangent,Math.sin(theta))));
      } else if(ms<2400) {
        const u=clamp((ms-2180)/220,0,1);
        dir=direction(V(.96,-.27,.09),V(.64,-.42,.65),u*u*(3-2*u));
      }
      // Keep both hands within anatomical reach; the hands stay together on the handle.
      for(let j=0;j<4;j++){grip=reach(ls,grip,.705);grip=sub(reach(rs,plus(grip,mul(dir,.065)),.705),mul(dir,.065));}
      // Exact club/ball contact at address and impact; continuous keyframe direction elsewhere.
      if(ms<=500)dir=unit(sub(V(ball[0]-.028,ball[1],ball[2]),grip));
      const impactBlend=Math.max(0,1-Math.abs(ms-3050)/45);
      if(impactBlend>0)dir=direction(dir,unit(sub(ball,grip)),impactBlend);
      const trailGrip=plus(grip,mul(dir,.065));
      const leadElbow=joint(ls,grip,.345,.365,plus(mul(sa,.46),V(0,-.16,-.72)));
      const finishTurn=clamp((ms-3450)/800,0,1);
      const finishWeight=finishTurn*finishTurn*(3-2*finishTurn);
      const trailElbow=joint(rs,trailGrip,.345,.365,mix(plus(mul(sa,-.40),V(0,-.23,-.83)),V(1,0,0),finishWeight));
      const clubhead=plus(grip,mul(dir,shaftLen));
      return {hip,shoulder,neck,head,lh,rh,ls,rs,leadAnkle,trailAnkle,leadToe,trailToe,leadKnee,trailKnee,grip,trailGrip,leadElbow,trailElbow,clubhead,dir};
    }
    // Orthographic camera: front or looking along the target line, with slight downward elevation.
    function project(a){
      const angle=rad(30),elev=rad(5);
      const hor=a[0]*Math.cos(angle)+a[1]*Math.sin(angle),depth=-a[0]*Math.sin(angle)+a[1]*Math.cos(angle);
      const scale=159;
      return [304+hor*scale,348-(a[2]*Math.cos(elev)-depth*Math.sin(elev))*scale,depth];
    }
    // Re-time the follow-through by distance traveled along its visual/3-D arc.
    // The path is unchanged, but local bursts/slows between its poses are removed.
    const wrapStart=3190, wrapEnd=4300, wrapCurve=[];
    function curvePoint(t){const pose=solve(t);return [project(pose.clubhead),project(pose.grip)];}
    function curveDistance(a,b){
      return Math.hypot(b[0][0]-a[0][0],b[0][1]-a[0][1],55*(b[0][2]-a[0][2]),.35*(b[1][0]-a[1][0]),.35*(b[1][1]-a[1][1]));
    }
    let arcLength=0, previousPoint=curvePoint(wrapStart);
    wrapCurve.push([wrapStart,0]);
    for(let t=wrapStart+5;t<=wrapEnd;t+=5){const pt=curvePoint(t);arcLength+=curveDistance(previousPoint,pt);wrapCurve.push([t,arcLength]);previousPoint=pt;}
    const startSpeed=curveDistance(curvePoint(wrapStart-5),curvePoint(wrapStart))/5;
    const startRate=clamp(startSpeed*(wrapEnd-wrapStart)/arcLength,1.1,1.8);
    function followPoseTime(ms){
      if(ms<=wrapStart||ms>=wrapEnd)return ms;
      const u=(ms-wrapStart)/(wrapEnd-wrapStart);
      const q=clamp((startRate-2)*u*u*u+(3-2*startRate)*u*u+startRate*u,0,1);
      const target=q*arcLength;
      let lo=0,hi=wrapCurve.length-1;
      while(hi-lo>1){let mid=(lo+hi)>>1;if(wrapCurve[mid][1]<target)lo=mid;else hi=mid;}
      const a=wrapCurve[lo],b=wrapCurve[hi],f=(target-a[1])/Math.max(.000001,b[1]-a[1]);
      return a[0]+(b[0]-a[0])*f;
    }
    const NS='http://www.w3.org/2000/svg';
    function shape(group,type,attrs){
      const index=group.__cursor++,old=group.children[index];let node=old;
      if(!node||node.localName!==type){node=document.createElementNS(NS,type);if(old)group.replaceChild(node,old);else group.appendChild(node);}
      for(const key of node.__keys||[])if(!(key in attrs))node.removeAttribute(key);
      for(const [key,value] of Object.entries(attrs)){const str=String(value);if(node.getAttribute(key)!==str)node.setAttribute(key,str);}
      node.__keys=Object.keys(attrs);return node;
    }
    function path(group,points,opts={}){const p=points.map(project);return shape(group,'polyline',{points:p.map(q=>q.slice(0,2).join(',')).join(' '),fill:'none',stroke:'currentColor','stroke-width':opts.w||4.8,'stroke-linecap':'round','stroke-linejoin':'round',opacity:opts.o??1,...opts.attrs});}
    function circle(group,point,r,attrs={}){const q=project(point);return shape(group,'circle',{cx:q[0],cy:q[1],r,fill:'#173e2c',stroke:'currentColor','stroke-width':3.3,...attrs});}
    function clear(group){group.__cursor=0;}
    function trim(group){while(group.children.length>group.__cursor)group.removeChild(group.lastChild);}
    function depth(points){return points.reduce((v,p)=>v+project(p)[2],0)/points.length;}
    function draw(ms){
      const poseMs=followPoseTime(ms),s=solve(poseMs),g=el('ground'),f=el('figure'),b=el('ball'),tr=el('trail');
      for(const group of [g,f,b,tr])clear(group);
      const limbs=[
        [s.lh,s.leadKnee,s.leadAnkle,s.leadToe],
        [s.rh,s.trailKnee,s.trailAnkle,s.trailToe],
        [s.ls,s.leadElbow,s.grip],
        [s.rs,s.trailElbow,s.trailGrip]
      ];
      limbs.sort((a,b)=>depth(a)-depth(b));
      const split=depth([s.hip,s.shoulder]);
      const wrapClub=poseMs>=3480;
      function drawClub(){
      path(f,[s.grip,s.clubhead],{w:3});
      path(f,[s.grip,plus(s.grip,mul(s.dir,.14))],{w:5.7});
      const clubP=project(s.clubhead),clubQ=project(s.grip),dx=clubP[0]-clubQ[0],dy=clubP[1]-clubQ[1],rr=Math.atan2(dy,dx)*180/Math.PI;
      shape(f,'rect',{x:clubP[0]-2,y:clubP[1]-4,width:12,height:8,rx:2,fill:'currentColor',transform:'rotate('+ (rr+10)+' '+clubP[0]+' '+clubP[1]+')'});
      }

      for(const l of limbs.filter(l=>depth(l)<split))path(f,l);
      if(wrapClub)drawClub();
      path(f,[s.lh,s.rh],{w:5.5});
      path(f,[s.hip,s.shoulder,s.neck],{w:5.2});
      path(f,[s.ls,s.rs],{w:5.1});
      circle(f,s.head,17.5,{'stroke-width':3.6});
      for(const l of limbs.filter(l=>depth(l)>=split))path(f,l);
      if(!wrapClub)drawClub();
      circle(f,s.grip,3.8,{'stroke-width':2});circle(f,s.trailGrip,3.5,{'stroke-width':2});
      const u=clamp((ms-3050)/1020,0,1);
      const flight=t=>V(ball[0]+4.3*t,ball[1],ball[2]+1.68*t-0.36*t*t);
      if(u<1)circle(b,flight(u),Math.max(3,5.1-u*2.7),{'stroke-width':1.8,fill:'#f8f5eb',stroke:'#f8f5eb'});
      for(const group of [g,f,b,tr])trim(group);
    }


  function tick(now){
    if(removed||closing)return;
    if(!app.querySelector('header.home')){cleanup();return;}
    try{
      const elapsed=now-start;
      draw(Math.min(4505,elapsed*1.3946));
      if(elapsed>=3680){finish();return;}
      frame=requestAnimationFrame(tick);
    }catch(error){cleanup();console.warn('Welkomstanimatie overgeslagen.',error);}
  }
  try{
    previousOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';scrollLocked=true;
    if('inert' in app){previousInert=app.inert;app.inert=true;inertChanged=true;}
    window.scrollTo(0,0);
    overlay.style.transition='none';
    document.body.appendChild(overlay);
    layout();if(removed)return;
    draw(0);
    void overlay.offsetHeight;
    overlay.style.transition='';
    overlay.addEventListener('click',finish);
    overlay.addEventListener('transitionend',e=>{if(closing&&e.target===overlay&&e.propertyName==='height')cleanup();});
    window.addEventListener('resize',layout);
    window.addEventListener('keydown',onKey);
    document.addEventListener('visibilitychange',onVisibility);
    if(window.visualViewport)window.visualViewport.addEventListener('resize',layout);
    watchdog=setTimeout(cleanup,5100);
    start=performance.now();
    frame=requestAnimationFrame(tick);
  }catch(error){cleanup();console.warn('Welkomstanimatie overgeslagen.',error);}
})();
