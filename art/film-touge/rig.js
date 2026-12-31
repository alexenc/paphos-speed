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
