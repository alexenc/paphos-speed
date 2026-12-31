// the film set, inside the page
const G=game,P=await import('./physics.js'),WM=await import('./world.js'),TN=await import('./tune.js'),AV=await import('./avatar.js'),CI=await import('./circuit.js'),GA=await import('./garage.js'),PT=await import('./pits.js');
const F=window.F={t:0,fov:50,roll:0,on:false}, cam=G.cam, hyp=Math.hypot, cl=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)); Object.assign(F,{hyp,cl,mix,wrap,P,TN,AV,CI,groundH:WM.groundH});
F.ss=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)};
let fov0=cam.fov; Object.defineProperty(cam,'fov',{get:()=>F.on?F.fov:fov0,set:v=>{fov0=v}}); const rs=cam.rotation.set.bind(cam.rotation); cam.rotation.set=(x,y,z,o)=>rs(x,y,F.on?F.roll:z,o);
F.look=(p,l,fov=50,roll=0)=>{const dx=l[0]-p[0],dy=l[1]-p[1],dz=l[2]-p[2];F.fov=fov;F.roll=roll;F.pos=p;G.shotCam={x:p[0],z:p[2],eye:p[1]-WM.groundH(p[0],p[2]),yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,hyp(dx,dz))}};
// a line to drive along
F.line=pts=>{const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+hyp(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=c.at(-1),at=s=>{s=cl(s,0,L);let a=0,b=c.length-1;while(b-a>1){const m=a+b>>1;c[m]<=s?a=m:b=m}const t=(s-c[a])/(c[b]-c[a]||1);return[mix(pts[a][0],pts[b][0],t),mix(pts[a][1],pts[b][1],t)]};
 const dir=(s,w=5)=>{const a=at(s-w),b=at(s+w);const l=hyp(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]},pos=(s,o=0)=>{const p=at(s),d=dir(s);return[p[0]-d[1]*o,p[1]+d[0]*o]};   // o: metres to the right
 const curv=s=>{const a=dir(s-6),b=dir(s+6);return Math.abs(wrap(Math.atan2(b[1],b[0])-Math.atan2(a[1],a[0])))/12};
 const near=(x,z,s0)=>{let b=s0,bd=1e9;for(let u=s0-6;u<s0+14;u+=.5){const p=at(u),d=hyp(p[0]-x,p[1]-z);if(d<bd){bd=d;b=u}}return b};return{L,at,dir,pos,curv,near,pts}};
F.ride=id=>{const c=G.chRoute(G.CH.find(c=>c.id===id));return F.line(c.pts)};
F.track=()=>{const S=CI.default?.S||G.circuit.C.S;const p=S.map(q=>[q.x,q.z]);return F.line([...p,...p,...p])};
// a driver: o right offset, v top speed, g grip used
F.pilot=(l,s,o={})=>{const d=l.dir(s,3);return{l,s,o:o.o||0,v:o.v||20,g:o.g||6,k:o.k||3,run(st,t=0){const x=st.x,z=st.z;this.s=l.near(x,z,this.s);const off=typeof this.o==='function'?this.o(t):this.o,V=typeof this.v==='function'?this.v(t):this.v;let v=V;v=Math.min(v,F.lim(l,this.s,this.g,V));
 const q=l.pos(this.s+4+st.speed*.38,off),e=wrap(Math.atan2(-(q[0]-x),-(q[1]-z))-st.th);return{steer:cl(e*this.k,-1,1),gas:cl((v-st.speed)*.8+.15,0,1),brake:st.speed>v+1?cl((st.speed-v)*.3,0,1):0}}}};
F.lim=(l,s,g,V)=>{let v=V;for(let u=0;u<110;u+=4){const vc=Math.sqrt(g/Math.max(l.curv(s+u),1e-3));v=Math.min(v,Math.sqrt(vc*vc+9*Math.max(0,u-6)))}return v};
F.put=(kind,l,s,o,v,spec)=>{v=F.lim(l,s,6,v);const p=l.pos(s,o),d=l.dir(s,3),th=Math.atan2(-d[0],-d[1]),q=P.newState(kind,p[0],p[1],th);if(spec)q.spec=spec;Object.assign(q,{wx:d[0]*v,wz:d[1]*v,vx:v,speed:v,onRoad:true});return q};
F.tune=o=>({...TN.stock(),...o});
F.person=o=>AV.pack({...AV.standard(),...o});
// other players
F.peers=[];
F.friend=o=>{const id='p'+F.peers.length+(F.no=(F.no||0)+1),q={id,name:o.name||'Maria',kind:o.kind||'cayman',color:o.color||'#9e1219',hero:o.hero||AV.STANDARD,tune:o.tune||null,s:o.s||null,pilot:o.pilot||null,foot:o.foot||null,ride:o.ride||null,emote:o.emote||null,brake:0,j:Date.now()+F.no,script:o.script};F.peers.push(q);return q};
const r2=v=>Math.round(v*1000)/1000;
F.sendPeers=()=>{const t=performance.now()/1000;window.__peers=F.peers.map(q=>{const p={j:q.j,n:q.name,c:q.color,u:q.hero,p:t,g:[]};if(q.tune)p.m=TN.pack(q.tune);
 if(q.ride){p.v=q.ride;const m=G.me?.s||q;p.s=[t,65535,'','',r2(m.x),r2(m.z),0,0,0,0,0,17]}
 else if(q.foot){const f=q.foot;p.s=[t,65535,'','',r2(f.x),r2(f.z),r2(wrap(f.th)),r2(-Math.sin(f.th)*(f.v||0)),r2(-Math.cos(f.th)*(f.v||0)),0,0,1];if(q.emote)p.y=[q.emote[0],q.emote[1],q.emote[2]??null];if(q.s)p.o=[[0,q.kind,q.color.slice(1),r2(q.s.x),r2(q.s.z),r2(wrap(q.s.th))]]}
 else{const s=q.s;p.s=[t,0,q.kind,q.color.slice(1),r2(s.x),r2(s.z),r2(wrap(s.th)),r2(s.wx),r2(s.wz),r2(s.r||0),r2(s.steer||0),(q.brake>.1?2:0)|(F.lights?4:0),Math.round((s.rpm||900)/20),Math.round(cl(s.load||0,0,1)*10),Math.round(cl(s.skid||0,0,1)*10)]}
 return{peer:q.id,by:null,isMe:false,sameTab:false,kind:'viewer',presence:Object.freeze(p)}})};
F.tick=dt=>{window.__vt+=dt*1000;F.t+=dt;for(const q of F.peers){if(q.script)q.script(q,F.t,dt);if(q.pilot&&q.s){const c=q.pilot.run(q.s,F.t),i=q.inp||={steer:0,gas:0,brake:0,hand:0,nos:0,manual:false};i.steer+=cl(c.steer-i.steer,-dt*5,dt*5);i.gas=mix(i.gas,c.gas,Math.min(1,dt*9));i.brake=mix(i.brake,c.brake,Math.min(1,dt*12));q.brake=i.brake;q.s.onRoad=true;for(let k=0;k<2;k++)P.step(q.s,i,dt/2)}}
 if(F.emoAt!=null&&F.t>=F.emoAt){F.emoAt=null;G.press('Digit'+(F.emo+1))} F.sendPeers(); if(F.me&&G.me){const c=F.me.run(G.me.s,F.t),i=G.inp,K=G.keys;F.want=c;K.KeyW=c.gas>.35;K.KeyS=c.brake>.15;F.steer=(F.steer||0)+cl(c.steer-(F.steer||0),-dt*5,dt*5);Object.defineProperty(i,'steer',{configurable:true,enumerable:true,get:()=>F.steer,set(){}})} G.tick(dt)};
F.clearInput=()=>{for(const k in G.keys)G.keys[k]=false;if(Object.getOwnPropertyDescriptor(G.inp,'steer')?.get){Object.defineProperty(G.inp,'steer',{configurable:true,enumerable:true,writable:true,value:0})}};
F.car=(kind,color,tune)=>{G.save.paint[kind]=color??-1;G.setRide(kind);GA.repaint(kind);const was=F.tuned?.[kind]||{};if(tune||Object.keys(was).length){G.save.cash=1e7;G.tuner.open(G.me,PT.PITS[1]);for(const k in {...was,...tune})G.tuner.fit(k,tune?.[k]||0);G.closeP();(F.tuned||={})[kind]=tune||{}}};
// on foot, at a place, doing an emote (0 to 8)
F.walk=(x,z,th,e)=>{if(G.me){G.me.s.speed=G.me.s.wx=G.me.s.wz=0;G.press('KeyF')}Object.assign(G.foot,{x,z,th,y:WM.groundH(x,z)+G.W.up(x,z),v:0,vy:0});G.look.yaw=th;F.emo=e};
F.now=()=>performance.now()/1000;
F.size=(w,h)=>{G.renderer.setPixelRatio(1);G.renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
F.size0=[1080,1920];
F.start=async(shot)=>{F.clearInput();F.me=null;F.steer=0;F.emo=null;F.emoAt=null;F.peers.length=0;window.__peers=[];F.on=false;G.shotCam=null;__seed(shot.seed||7);F.t=0;F.lights=!!shot.lights;window.__vt=window.__vt||performance.now();
 if(!G.me){G.press('KeyR')} if(G.save.time!==(shot.time||'day'))await G.setTime(shot.time||'day'); const T=String(shot.traffic??0);if(oTraf.value!==T){oTraf.value=T;oTraf.onchange({target:{value:T}})}
 F.shot=shot;await shot.setup(F,G);G.look.yaw=0;F.tick(1/60);G.render(1/60);const n=Math.round((shot.pre||0)*60);F.t=-(shot.pre||0);if(shot.begin)shot.begin(F,G);if(G.foot&&F.emo!=null){F.emoAt=F.t+.3}for(let i=0;i<n;i++)F.tick(1/60);F.t=0;F.yaw0=G.me?G.me.s.th:0;G.shotCam=null;F.on=false;if(G.me)for(let i=0;i<3;i++)G.camera(.5);F.yaw0=G.me?.s.th||0;F.on=true;F.aim(0);for(let i=0;i<8;i++){G.signs.update(F.pos[0],F.pos[2])}F.draw(1/30);F.draw(1/30)};
F.aim=t=>{F.shot.cam(t,F,G);const q=G.shotCam;if(G.me){G.look.yaw=wrap(q.yaw-F.yaw0)}else{G.look.yaw=q.yaw;G.look.pitch=0}};
F.draw=dt=>{cam.updateProjectionMatrix();G.render(dt)};
F.step=(fps=30)=>{const sp=typeof F.shot.speed==='function'?F.shot.speed(F.v||0):F.shot.speed||1,dt=sp/fps,n=Math.max(1,Math.round(dt*60));for(let i=0;i<n;i++)F.tick(dt/n);F.v=(F.v||0)+1/fps;if(F.shot.each)F.shot.each(F.v,F,G);F.aim(F.v);return dt};
F.log=()=>{const s=G.me?.s;return{x:s?.x,z:s?.z,kmh:s?s.speed*3.6:0,rpm:s?.rpm,gear:s?.gear,skid:s?.skid,lap:G.circuit.lap?.t??null}};
F.behind=(s,b,r,u)=>{const f=[-Math.sin(s.th),-Math.cos(s.th)];return[s.x-f[0]*b-f[1]*r,s.y+u,s.z-f[1]*b+f[0]*r]};   // b metres back (minus: ahead), r to the right, u up
if(!G.multi.on){G.press('KeyN');netName.value='Alex';netNew.click();for(let i=0;i<200&&!G.multi.on;i++)await new Promise(r=>setTimeout(r,50));G.closeP()}
return [G.multi.on,G.CH.map(c=>c.id+':'+c.n)];
