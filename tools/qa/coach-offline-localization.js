// Isolated 8086 browser fixture only; mocks health, blocks all chat/pair/provider requests.
// Does exercise actual Spanish chip sends, offline answers and plan addition/undo.
// Run: playwright-cli -s=analysis-es run-code --filename tools/qa/coach-offline-localization.js
// prettier-ignore
async (page) => {
 await page.routeWebSocket('**/*', route => route.close());
 await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
 await page.route('**/index.ts.bundle?*', route => { const url = new URL(route.request().url()); url.searchParams.set('lazy','false'); return route.continue({url:url.toString()}); });
 await page.evaluate(() => {
   localStorage.setItem('breakaway-language-v1',JSON.stringify({version:1,locale:'es'}));
   localStorage.setItem('player-accelerator-v1',JSON.stringify({version:1,onboarded:true,planCustomized:true,profile:{goal:'Ball control',experience:'New to training',days:['Mon','Wed','Fri'],minutes:15,gear:[],space:'Small space'},plan:['inside'],active:null,history:[],benchmarks:[],assessments:[]}));
 });

 const checks=[];let providerCalls=0;
 const check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
 await page.route('**/api/replay/**',route=>{providerCalls++;return route.abort()});
 await page.route('**/api/replay/health',route=>route.fulfill({json:{available:true,chatAvailable:true,chatProvider:'gemini',chatDevAllowed:true,chatPairRequired:true}}));
 await page.evaluate(()=>{
   const data=JSON.parse(localStorage.getItem('player-accelerator-v1'));data.plan=['inside'];
   localStorage.setItem('player-accelerator-v1',JSON.stringify(data));
 });
 await page.reload();
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  await page.getByRole('tab',{name:'Entrenador',exact:true}).click();
  await page.getByRole('button',{name:'Nuevo chat',exact:true}).click();
  for(const [index,question] of ['¿Cómo debería abordar mi plan actual?','¿Cómo puedo crear una rutina de práctica constante?','¿Cómo debería registrar una prueba inicial?'].entries()){
   if(index)await page.getByRole('button',{name:'Nuevo chat',exact:true}).click();
   await page.getByRole('button',{name:question,exact:true}).click();
   const input=page.getByRole('textbox');
   check(await input.inputValue()===question,`Spanish composer before send ${width}/${index}`);
   const offline=await page.getByRole('button',{name:'Preguntar a la guía sin conexión',exact:true}).count();
   await page.getByRole('button',{name:offline?'Preguntar a la guía sin conexión':'Enviar pregunta',exact:true}).click();
   if(!offline){
    await page.getByRole('button',{name:'Seguir con la guía sin conexión',exact:true}).waitFor();
    await page.getByRole('button',{name:'Seguir con la guía sin conexión',exact:true}).click();
   }
   await page.getByText('Guía sin conexión · reglas fijas',{exact:true}).waitFor();
   check(await page.getByText(question,{exact:true}).isVisible(),`Spanish question bubble preserved ${width}/${index}`);
   if(index===0)check(await page.getByText(/Tu plan de Control del balón incluye Toques con el interior/).isVisible(),`Spanish plan chip uses actual plan ${width}`);
   if(index===1){
    check(await page.getByRole('button',{name:'Abrir el ejercicio Rodadas con la planta y el temporizador de práctica',exact:true}).isVisible(),`Spanish routine chip returns catalog drill ${width}`);
    const add=page.getByRole('button',{name:'Añadir Rodadas con la planta a mi plan',exact:true});
    if(await add.count()){
     await add.click();
     check(await page.evaluate(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).plan.includes('sole')),`Offline returned drill adds canonical ID to plan ${width}`);
     await page.getByRole('button',{name:'Deshacer la adición de Rodadas con la planta',exact:true}).click();
     check(await page.evaluate(()=>!JSON.parse(localStorage.getItem('player-accelerator-v1')).plan.includes('sole')),`Offline plan addition undo preserves raw plan ${width}`);
    }
   }
   if(index===2)check(await page.getByText(/Aún no tienes pruebas de habilidad guardadas/).isVisible(),`Spanish baseline chip opens actual test summary ${width}`);
   check(!/Here’s a good place|Your Ball control plan|Sole rolls|You have no saved skill/.test(await page.locator('body').innerText()),`New offline reply uses Spanish authored guidance ${width}/${index}`);
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Offline response no horizontal overflow ${width}/${index}`);
   await page.screenshot({path:`output/playwright/analysis-es-offline-${width}-${index}.png`});
  }
 }
 check(providerCalls===0,'No chat/pair/provider request reached any service');
 await page.evaluate(result=>sessionStorage.setItem('analysis-es-offline-result',JSON.stringify(result)),{checks,providerCalls});
}
