// The big panels on a phone: nothing is drawn behind them, the keyboard doesn't make the canvas again, the game goes on after closing, and phones have automatic gears only,
// even when manual was saved on a computer. node tests/phonefriends.js [port]
const {chromium}=require('playwright'),P=process.argv[2]||8123;let bad=0;const ok=(t,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,x)};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server']}),c=await b.newContext({viewport:{width:393,height:660},isMobile:true,hasTouch:true}),g=await c.newPage();
g.on('pageerror',e=>ok('no error',false,e.stack.slice(0,400)));let loads=0;g.on('framenavigated',()=>loads++);
await c.route(/cdn\.jsdelivr\.net/,r=>r.fulfill({path:'node_modules/three/build/three.module.js',contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'}}));await c.route(/fonts\.g/,r=>r.abort());
await g.addInitScript(()=>{localStorage['paphos-speed-1']??=JSON.stringify({manual:true})});
await g.goto(`http://localhost:${P}/`);await g.waitForFunction('window.game&&!document.getElementById("start").disabled',null,{timeout:90000});
const shown=i=>g.evaluate(i=>!!document.getElementById(i)?.getClientRects().length,i);
ok('no choice of gears on the start screen',!await shown('gearT'));await g.screenshot({path:'out/phone_title.jpg',type:'jpeg'});
// counts the pictures and the new sizes of the canvas; the drawing itself is left out, it takes seconds here
await g.evaluate(()=>{const R=game.renderer,S=window.__s={draws:0,sizes:0},size=R.setSize;R.render=s=>{if(s===game.scene)S.draws++};R.setSize=function(...a){S.sizes++;return size.apply(this,a)};document.getElementById('start').click()});
const see=()=>g.evaluate(()=>({...__s}));await g.waitForFunction('__s.draws>5',null,{timeout:60000});
ok('automatic, no gear buttons',!await shown('pGear')&&await g.evaluate(()=>{game.press('KeyV');return !document.body.classList.contains('manual')}));
ok('it drives off and changes gear',await g.evaluate(()=>{game.stop?.();game.keys.KeyW=true;let top=0;for(let i=0;i<400;i++){game.tick(1/60);top=Math.max(top,game.me.s.gear)}game.keys.KeyW=false;return top>0}));
ok('the choice of the computer stays saved',await g.evaluate(()=>game.save.manual===true));
await g.reload();loads=0;await g.waitForFunction('window.game&&!document.getElementById("start").disabled',null,{timeout:90000});
await g.evaluate(()=>{const R=game.renderer,S=window.__s={draws:0,sizes:0},size=R.setSize;R.render=s=>{if(s===game.scene)S.draws++};R.setSize=function(...a){S.sizes++;return size.apply(this,a)};document.getElementById('start').click()});await g.waitForFunction('__s.draws>5',null,{timeout:60000});
for(const [key,id] of [['KeyN','netP'],['KeyT','retosP'],['KeyG','carsP'],['tMe','meP']]){
  await g.evaluate(k=>k==='tMe'?document.getElementById(k).click():game.press(k),key);ok(`${id} is open`,await shown(id));await g.waitForTimeout(500);const a=await see();
  await g.setViewportSize({width:393,height:360});await g.waitForTimeout(300);await g.setViewportSize({width:393,height:660});await g.waitForTimeout(700);const z=await see();
  ok('  nothing drawn, same canvas',z.draws===a.draws&&z.sizes===a.sizes,JSON.stringify([a,z]));if(id==='netP')await g.screenshot({path:'out/phone_friends.jpg',type:'jpeg'});
  await g.evaluate(()=>game.press('Escape'));await g.waitForTimeout(700);const e=await see();ok('  closed: drawn again',!await shown(id)&&e.draws>z.draws)}
await g.evaluate(()=>game.press('KeyN'));await g.setViewportSize({width:660,height:393});await g.waitForTimeout(300);await g.evaluate(()=>game.press('Escape'));await g.waitForTimeout(300);
ok('turned while a panel was open: right shape after closing',await g.evaluate(()=>{const v=document.getElementById('view');return Math.abs(v.width/v.height-innerWidth/innerHeight)<.02}));
await g.evaluate(()=>game.press('Escape'));await g.waitForTimeout(400);ok('menu without gears',await shown('optP')&&!await g.evaluate(()=>!!document.querySelector('#oGear + .segs')?.getClientRects().length));await g.screenshot({path:'out/phone_menu.jpg',type:'jpeg'});
ok('never loaded again',!loads);await b.close();process.exit(bad?1:0)})().catch(e=>{console.log(e);process.exit(1)});
