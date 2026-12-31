// right behind it through the bend
return {at:466,slide:[481.9,[15.951,26,0.384,4.336,0.577,3.987,-0.869,0.787,0.879]],seed:16,speed:1.25,cam(t,G,T){const S=T.S(),s=G.car.s,a=G.pt(S-4.6,-2.9),b=G.pt(S+3,0),k=T.shake(t,.02);return{at:[a.x+k[0],a.y+.7+k[1],a.z],to:[T.mix(s.x,b.x,.4),s.y+.75,T.mix(s.z,b.z,.4)],fov:78}}}
