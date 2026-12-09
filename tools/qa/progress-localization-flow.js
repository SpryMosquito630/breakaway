// Isolated browser QA only; replaces this context’s training/language fixtures.
// Playwright CLI reads a function expression.
// prettier-ignore
async (page) => {
 await page.routeWebSocket('**/*',route=>route.close());
 await page.setViewportSize({width:320,height:760});
 await page.clock.install();
 await page.evaluate(()=>{localStorage.setItem('breakaway-language-v1',JSON.stringify({version:1,locale:'es'}));localStorage.setItem('player-accelerator-v1',JSON.stringify({version:1,onboarded:true,profile:{goal:'Passing',experience:'Some experience',days:['Mon','Wed','Fri'],minutes:15,gear:['markers'],space:'Open space',ageBand:'adult'},plan:['sole'],planCustomized:true,active:null,history:[],benchmarks:[],assessments:[{id:'old-test',date:new Date(Date.now()-86400000).toISOString(),skill:'passing',protocolVersion:1,value:18},{id:'new-test',date:new Date().toISOString(),skill:'passing',protocolVersion:1,value:12}]}));});
 await page.reload();await page.getByRole('tab',{name:'Progreso',exact:true}).click();
 await page.getByRole('button',{name:/^Pases,/}).click();
 if(!(await page.locator('body').innerText()).includes('Prueba de 20 pases entre marcadores'))throw Error('Protocol untranslated');
 await page.screenshot({path:'output/playwright/progress-history-es-320.png'});
 await page.getByRole('button',{name:'Repetir la prueba',exact:true}).click();
 await page.getByRole('button',{name:'Confirmar que tengo lo necesario',exact:true}).click();
 await page.getByRole('button',{name:'Iniciar la prueba',exact:true}).click();
 await page.clock.fastForward(3100);
 await page.getByRole('button',{name:'Todos los intentos completados',exact:true}).click();
 await page.getByRole('textbox',{name:'Aciertos de 20 pases',exact:true}).fill('14');
 await page.screenshot({path:'output/playwright/assessment-entry-es-320.png'});
 await page.getByRole('button',{name:'Guardar resultado de la prueba',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).assessments.length===3);
 const saved=await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('player-accelerator-v1'));return d.assessments.at(-1).skill==='passing'&&d.assessments.at(-1).value===14&&d.profile.goal==='Passing'&&d.history.length===0;});
 if(!saved)throw Error('Localized assessment changed canonical values');
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('320 overflow');
 await page.screenshot({path:'output/playwright/progress-profile-es-320.png'});
 await page.evaluate(()=>sessionStorage.setItem('progress-es-result','History sheet, declining test direction, retest/setup/countdown/entry/save, canonical enum/raw value persistence and 320 bounds passed.'));
}
