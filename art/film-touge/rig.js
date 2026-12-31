const G=game,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const T=window.T={cl,mix,ss,t:0,daring:12};document.querySelectorAll('#hud,#title,#touch').forEach(e=>e.style.opacity=0);
G.pilot=(inp,dt)=>{const s=G.car.s;if(G.mode!=='run'){inp.gas=inp.brake=inp.steer=0;return}if(T.shot?.drive&&T.shot.drive(inp,dt,s,T.t)===true)return;const n=G.near(s.x,s.z),q=G.pt(n.s+5+s.speed*.45,T.off||0),e=Math.atan2(s.x-q.x,s.z-q.z)-s.th;inp.hand=0;inp.steer+=cl(cl(Math.atan2(Math.sin(e),Math.cos(e))*3.2,-1,1)-inp.steer,-dt*4.2,dt*4.2);let v=T.shot?.v||99;for(let d=0;d<70;d+=4)v=Math.min(v,Math.sqrt(T.daring/Math.max(.004,Math.abs(G.bend(n.s+d,8)))+12*d));inp.gas=s.speed<v-.5?1:0;inp.brake=s.speed>v+1?1:0};
T.size=(w,h)=>{G.renderer.setPixelRatio(1);G.renderer.setSize(w,h,false);G.cam.aspect=w/h;G.cam.updateProjectionMatrix()};
T.S=()=>G.near(G.car.s.x,G.car.s.z).s;
// begins a run, sets the car s metres down the road, a little before the shot, and drives there
T.start=async o=>{T.shot=null;__seed(o.seed||7);G.shotCam=null;G.mod=o.mod||null;G.beam=o.beam??1;await G.begin('practice');T.daring=o.daring||12;T.off=o.off||0;G.save.cam=o.cam3??0;G.film.set(o.look||'rally');T.shot=o;for(let i=0;i<60*6&&G.mode!=='run';i++)G.tick(1/60);if(o.setup)o.setup(G,T);
 T.t=-99;for(let i=0;i<60*140&&T.S()<o.at&&G.mode==='run';i++){G.tick(1/60);if(i%2===0&&o.at-T.S()<90)G.people(1/30,G.cam,G.car.s,true)}
 T.t=0;G.shotCam=null;G.snap();T.aim();const c=G.shotCam;for(let i=0;i<4;i++)T.draw(.3)};
T.aim=()=>{if(T.shot.cam)G.shotCam=T.shot.cam(T.t,G,T)};
T.step=()=>{const k=T.shot.speed||1;for(let i=0;i<2;i++)G.tick(k/60);T.dt=k/30;T.t+=1/30;T.aim()};
T.draw=q=>{const c=document.getElementById('view');G.render(T.dt||1/30);return c.toDataURL('image/jpeg',q)};
T.rel=(b,r,u)=>{const s=G.car.s,f=[-Math.sin(s.th),-Math.cos(s.th)];return[s.x-f[0]*b-f[1]*r,s.y+u,s.z-f[1]*b+f[0]*r]};
T.log=()=>{const s=G.car.s;return{s:+T.S().toFixed(1),kmh:Math.round(s.speed*3.6),rpm:Math.round(s.rpm),gear:s.gear,skid:+(s.skid||0).toFixed(2),load:+(s.load||0).toFixed(2),hits:G.run?.hits,mode:G.mode}};
// version 3: starts at a place with speed, a slide through a hairpin (sweep.js found the numbers), and motion blur from several pictures a frame
{const P=await import('./physics.js'),C=await import('./tougecar.js');T.wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
T.K=1;T.shut=.8;
T.slidePilot=(p,h)=>{const st={pull:0};return(s,inp,dt)=>{const n=G.near(s.x,s.z),z=n.s-h,off=z<-p[1]?p[6]:p[7],q=G.pt(n.s+p[3]+s.speed*p[4],off),e=T.wrap(Math.atan2(s.x-q.x,s.z-q.z)-Math.atan2(-s.wx,-s.wz));inp.steer+=cl(cl(e*p[5],-1,1)-inp.steer,-4.2*dt,4.2*dt);inp.brake=0;if(z>-p[1]||st.pull)st.pull+=dt;inp.hand=st.pull&&st.pull<p[2]?1:0;inp.gas=st.pull?(inp.hand?.3:p[8]):(s.speed<p[0]?.7:.2)}};
const mk=(at,v,off)=>{const q=G.pt(at,off||0);Object.assign(G.car.s,P.newState('sti',q.x,q.z,q.th),{kind:'sti',spec:C.CARS.sti.spec,wx:q.tx*v,wz:q.tz*v,speed:v,vx:v,gear:v>19?2:1,rpm:5200,drift:0,side:0,nose:0,daze:0});G.car.s.pitch=Math.atan(q.slope);G.car.s.y=q.y+.17};
T.start=async o=>{T.shot=null;__seed(o.seed||7);G.shotCam=null;G.mod=o.mod||null;G.beam=o.beam??1;await G.begin('practice');T.daring=o.daring||12;T.off=o.off||0;G.save.cam=o.cam3??0;G.film.set(o.look||'rally');for(let i=0;i<360&&G.mode!=='run';i++)G.tick(1/60);
 if(o.slide){const[h,p]=o.slide,f=T.slidePilot(p,h);o.drive=(inp,dt,s)=>{f(s,inp,dt);return true};mk(h-45,p[0],p[6])}else mk(o.at-(o.lead??25),o.v||24,o.off);
 T.shot=o;T.t=-99;for(let i=0;i<60*20&&T.S()<o.at;i++){G.tick(1/120);if(i%4===0)G.people(1/30,G.cam,G.car.s,true)}
 T.t=0;T.dt=1/30;G.shotCam=null;G.snap();T.aim();for(let i=0;i<4;i++)T.one(1/30)};
T.one=d=>G.render(d);
T.step=()=>{const k=T.shot.speed||1,K=T.K;T.subs=[];for(let i=0;i<K;i++){const d=k/30/K;if(K===1){G.tick(d/2);G.tick(d/2)}else G.tick(d);T.dt=d;T.t+=1/30/K;T.aim();if(K>1&&i>=K*(1-T.shut)-.01){T.one(d);T.acc()}}};
const mix2=document.createElement('canvas'),mx=mix2.getContext('2d');let na=0;
T.acc=()=>{const c=document.getElementById('view');if(!na&&(mix2.width!==c.width||mix2.height!==c.height)){mix2.width=c.width;mix2.height=c.height}mx.globalAlpha=1/++na;mx.drawImage(c,0,0)};
T.draw=q=>{if(!na){T.one(T.dt||1/30);T.acc()}na=0;return mix2.toDataURL('image/jpeg',q)};
// a hand on the camera: small shakes that grow with the speed
T.shake=(t,a)=>[a*(Math.sin(t*31)+.6*Math.sin(t*47+1)),a*(Math.sin(t*37+2)+.6*Math.sin(t*53)),a*(Math.sin(t*29+4)+.5*Math.sin(t*61))]}
