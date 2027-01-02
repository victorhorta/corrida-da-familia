const{chromium}=require('playwright');const fs=require('fs');
(async()=>{const[,,track='0',car='0',mode='auto',w='844',h='390']=process.argv;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({viewport:{width:+w,height:+h},hasTouch:true,isMobile:true});const p=await c.newPage();p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GL Driver|ERR_|fonts/.test(m.text()))console.log(m.type(),m.text().slice(0,600))});p.on('pageerror',e=>{console.log('ERR',e.message,e.stack);process.exit(1)});
await p.addInitScript(o=>localStorage.setItem('corrida',JSON.stringify(o)),{track:+track,car:+car,quality:process.env.Q||'media',auto:mode==='auto',laps:+(process.env.LAPS||1),rivals:+(process.env.RIV||5)});
const S=n=>p.screenshot({path:`shots/${n}-${track}.png`});let t=Date.now();
await p.goto('http://127.0.0.1:8123/index.html');await p.waitForFunction(()=>window.corrida?.state==='menu'&&document.getElementById('carregando').hidden,null,{timeout:120000});console.log('load ms',Date.now()-t);
await p.waitForTimeout(600);await S('menu');if(process.env.ONLY==='menu')return b.close();
await p.tap('#jogar');await p.waitForTimeout(1500);await S('grid');
console.log(await p.evaluate(()=>{const r=corrida.renderer.info.render;return[r.calls,r.triangles]}));
// avança a simulação sem depender da velocidade do renderizador por software
await p.evaluate(()=>{const c=corrida;window.ff=(s,inp)=>{c.race.go=true;for(let i=0;i<s*60;i++)c.race.step(1/60,inp||{steer:0,gas:true,brake:false})}});
await p.waitForFunction(()=>corrida.race.go,null,{timeout:120000});
for(const[n,s]of(process.env.FAST?[['a',6],['b',5]]:[['a',6],['b',5],['c',6],['d',6]])){await p.evaluate(s=>ff(s),s);await p.waitForTimeout(900);await S(n);console.log(n,await p.evaluate(()=>{const m=corrida.race.me;return[m.s|0,m.d.toFixed(1),m.v.toFixed(1),corrida.race.rank().indexOf(m)+1,corrida.world.track.L|0].join(' ')}));}
if(process.env.FAST)return b.close();await p.evaluate(()=>{const r=corrida.race;for(let i=0;i<60*400&&r.me.end===null;i++)r.step(1/60,{steer:0,gas:true})});await p.waitForTimeout(800);await S('chegada');
await p.waitForFunction(()=>corrida.state==='aerea',null,{timeout:60000});await p.tap('#cena-1');await p.waitForFunction(()=>corrida.state==='podio',null,{timeout:30000});await p.waitForTimeout(1500);await S('podio');await p.tap('#cena-1');await p.waitForFunction(()=>corrida.state==='fim',null,{timeout:30000});await p.waitForTimeout(400);await S('fim');await b.close()})()
