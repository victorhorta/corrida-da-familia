const{chromium}=require('playwright');const assert=require('assert');
(async()=>{const[,,w,h,tag]=process.argv;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({viewport:{width:+w,height:+h},hasTouch:true,isMobile:true});const p=await c.newPage();p.on('pageerror',e=>console.log(tag,'ERR',e.stack));
await p.addInitScript(()=>{if(!localStorage.corrida)localStorage.setItem('corrida',JSON.stringify({quality:'baixa',laps:1}))});
const J=async n=>{const t0=await p.evaluate(()=>corrida.race.t),w0=Date.now();await p.waitForFunction(t=>corrida.race.t>=t,t0+n,{timeout:60000,polling:50});console.log(tag,`  ${n}s de corrida em ${Date.now()-w0}ms`)};const S=n=>p.screenshot({path:`shots/${tag}-${n}.png`}),me=()=>p.evaluate(()=>{const m=corrida.race.me;return{s:m.s,d:m.d,v:m.v}}),ready=()=>p.waitForFunction(()=>corrida.state==='menu'&&document.getElementById('carregando').hidden,null,{timeout:60000});
await p.goto('http://127.0.0.1:8123/index.html');await p.waitForFunction(()=>window.corrida);await ready();await p.waitForTimeout(300);await S('menu');
await p.tap('#prox');await p.tap('#prox');assert.equal(await p.textContent('#carro-nome'),'Pimenta');await p.tap('#cores button:nth-child(3)');
await p.tap('#bt-op');await S('op');await p.tap('#op-rivals-3');await p.tap('#fechar');
await p.tap('#pista-serra');await p.waitForFunction(()=>corrida.world?.id===1);await ready();await p.tap('#jogar');
assert.equal(await p.evaluate(()=>corrida.race.cars.length),8);assert.equal(await p.textContent('#h-pos'),'8º');
await p.waitForFunction(()=>corrida.race.go,null,{timeout:60000});const cdp=await c.newCDPSession(p),T=(t,x,y)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y}]});
await p.waitForFunction(()=>corrida.race.me.v>12,null,{timeout:60000});let a=await me();await T('touchStart',w*.1,h*.8);await J(1.3);let z=await me();console.log(tag,'esquerda',a.d.toFixed(2),'->',z.d.toFixed(2));assert(z.d<a.d-.3);await S('esq');z=await me();
await T('touchMove',w*.9,h*.8);await J(1.9);let y=await me();console.log(tag,'direita ->',y.d.toFixed(2));assert(y.d>z.d+.2);await T('touchEnd');
await p.tap('#autobt');await J(1.2);let v1=(await me()).v;await S('manual');const g=await p.locator('#c-gas').boundingBox(),f=await p.locator('#c-freio').boundingBox();
await T('touchStart',f.x+f.width/2,f.y+f.height/2);await J(1.5);const v2=(await me()).v;await T('touchEnd');await T('touchStart',g.x+g.width/2,g.y+g.height/2);await J(1.5);const v3=(await me()).v;await T('touchEnd');console.log(tag,'freio',v1.toFixed(1),'->',v2.toFixed(1),'pedal ->',v3.toFixed(1));assert(v2<v1&&v3>v2);
await p.tap('#bt-pausa');const q=await me();await p.waitForTimeout(500);assert.equal((await me()).s,q.s);await S('pausa');await p.tap('#p-cont');
await p.evaluate(()=>{const r=corrida.race;r.opt.auto=true;for(let i=0;i<60*400&&r.me.end===null;i++)r.step(1/60,{steer:0})});await p.waitForFunction(()=>corrida.state==='fim',null,{timeout:60000});await S('fim');assert.equal(await p.locator('#rank li').count(),8);
await p.tap('#f-prox');await p.waitForFunction(()=>corrida.state==='race'&&corrida.world?.id===2,null,{timeout:60000});await p.tap('#bt-pausa');await p.tap('#p-menu');await ready();
const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(o<=0);console.log(tag,'OK');await b.close()})().catch(e=>{console.log(process.argv[4],'FALHOU',e.message);process.exit(1)})
