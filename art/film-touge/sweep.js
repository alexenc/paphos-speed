const P=await import('./physics.js'),R=await import('./tougeroad.js'),C=await import('./tougecar.js');const cl=T.cl,out=[];let sd=3;const rnd=(a,b)=>{sd=(sd*16807)%2147483647;return a+(b-a)*sd/2147483647};
T.wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// one slide through a hairpin: p = [speed before it, metres before it where the handbrake is pulled, for how long, look ahead base, per speed, gain, line before, line in it, gas]
T.slidePilot=(p,h)=>{const st={pull:0};return(s,inp,dt)=>{const n=R.near(s.x,s.z),z=n.s-h,off=z<-p[1]?p[6]:p[7],q=R.pt(n.s+p[3]+s.speed*p[4],off),e=T.wrap(Math.atan2(s.x-q.x,s.z-q.z)-Math.atan2(-s.wx,-s.wz));inp.steer+=cl(cl(e*p[5],-1,1)-inp.steer,-4.2*dt,4.2*dt);inp.brake=0;if(z>-p[1]||st.pull)st.pull+=dt;inp.hand=st.pull&&st.pull<p[2]?1:0;inp.gas=st.pull?(inp.hand?.3:p[8]):(s.speed<p[0]?.7:.2)}};
const hairs=game.road.hair;
for(const h of hairs){let best=null;for(let k=0;k<700;k++){const b=best&&k>350?best.p:null,j=(i,a,c)=>b?cl(b[i]+rnd(-1,1)*(c-a)*.12,a,c):rnd(a,c),p=[j(0,11,17),j(1,8,26),j(2,.2,.7),j(3,2,7),j(4,.2,.6),j(5,1.5,5),j(6,-2.2,2.2),j(7,-2,2),j(8,.6,1)];
 const q=R.pt(h-45,p[6]),s=Object.assign(P.newState('sti',q.x,q.z,q.th),{spec:C.CARS.sti.spec,wx:q.tx*p[0],wz:q.tz*p[0],speed:p[0],vx:p[0],gear:1,rpm:4500,drift:0,side:0,nose:0,daze:0}),inp={steer:0,gas:.4,brake:0,hand:0},f=T.slidePilot(p,h);let ok=0,sum=0,t=0,mx=0,vmin=99,dm=0,flip=0,sg=0,jerk=0,ls=0;
 for(let i=0;i<1200;i++){const n=R.near(s.x,s.z);if(n.s>h+32){ok=1;break}f(s,inp,1/120);P.surface(s);P.step(s,inp,1/120);if(s.hit>.02||Math.abs(n.d)>3.6)break;const a=Math.abs(s.side||0);if(n.s>h-14&&n.s<h+20){t+=1/120;sum+=Math.min(a,.75)/120;mx=Math.max(mx,a);vmin=Math.min(vmin,s.speed);dm=Math.max(dm,Math.abs(n.d));jerk+=Math.abs(a-ls)}ls=a}
 if(!ok||mx>1.15)continue;const sc=sum/t*3+vmin*.12+(34/t)*.06-Math.max(0,dm-2.6)*.8;if(!best||sc>best.sc)best={sc:+sc.toFixed(3),p,avg:+(sum/t).toFixed(2),mx:+mx.toFixed(2),vmin:+(vmin*3.6).toFixed(0),mean:+(34/t*3.6).toFixed(0),dm:+dm.toFixed(2)}}
 out.push({h:+h.toFixed(1),dir:+game.bend(h,8).toFixed(3),...(best||{fail:1}),p:best?.p.map(x=>+x.toFixed(3))})}
return out
