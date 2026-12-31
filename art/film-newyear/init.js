// before the page's own code: seeded chance, a clock that can be held, no sound device, and a room whose other players are ours
(()=>{ let s=12345; window.__seed=v=>{s=v>>>0}; Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pn=performance.now.bind(performance); window.__vt=null; performance.now=()=>window.__vt??pn();
window.AudioContext=window.webkitAudioContext=undefined; window.__peers=[]; let mine={};
const room={name:'x',peers:()=>[{peer:'me',by:null,isMe:true,sameTab:true,kind:'viewer',presence:mine},...window.__peers],connected:()=>true,onPeers:()=>()=>{},onConnection:()=>()=>{},presence(p){mine={...mine};for(const k in p)p[k]===null?delete mine[k]:mine[k]=p[k];return Promise.resolve()},leave:()=>Promise.resolve()};
window.claude={use:async n=>n==='room'?{...room,join:async()=>room}:null}; })();
