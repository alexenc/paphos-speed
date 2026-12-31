// down from above the trees to the road, and onto the tail of the car
return {at:372,v:25,lead:20,daring:14,seed:11,speed:1,cam(t,G,T){const u=T.ss(0,4,t),S=T.S(),s=G.car.s,c=T.mix(300,S-8,T.ss(0,4.1,t)),a=G.pt(c,T.mix(3,1.2,u)),b=G.pt(T.mix(c+60,S+8,u)),k=T.shake(t,.03*u);return{at:[a.x+k[0],a.y+T.mix(21,1.6,u)+k[1],a.z],to:[b.x,b.y+T.mix(2,1.2,u),b.z],fov:T.mix(62,74,u)}}}
