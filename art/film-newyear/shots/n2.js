return {time:'night',pre:2,traffic:0,seed:5,lights:true,setup(F,G){F.car('sti');this.l=F.ride('sea');Object.assign(G.me.s,F.put('sti',this.l,330,-1.7,22))},begin(F,G){F.me=F.pilot(this.l,330,{o:-1.7,v:30,g:9})},
cam(t,F,G){const s=G.me.s;F.look(F.behind(s,-3.3+t*2.4,-1.75-t*.1,.62+t*.1),F.behind(s,.4+t*.5,.1,.75),60,-.05)}}
