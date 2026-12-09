// Run only in an isolated Playwright session on the local 8086 preview.
// Replaces ONLY that browser context's local fixture; sends no chat or video request.
// Captures results in sessionStorage["analysis-es-result"].
// prettier-ignore
async (page) => {
  await page.routeWebSocket('**/*', route => route.close());
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.evaluate(() => {
    localStorage.setItem('breakaway-language-v1', JSON.stringify({version:1,locale:'es'}));
    localStorage.setItem('player-accelerator-v1', JSON.stringify({version:1,onboarded:true,planCustomized:true,profile:{goal:'Ball control',experience:'New to training',days:['Mon','Wed','Fri'],minutes:15,gear:[],space:'Small space'},plan:['sole','inside'],active:null,history:[],benchmarks:[],assessments:[]}));
  });
  await page.setViewportSize({width:320,height:844});
  await page.route('**/index.ts.bundle?*', route => {
    const url = new URL(route.request().url());
    url.searchParams.set('lazy', 'false');
    return route.continue({url: url.toString()});
  });
  await page.reload();

 const checks=[];
 const check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
 for(const width of [320,390]) {
  await page.setViewportSize({width,height:844});
  await page.getByRole('tab',{name:'Entrenador',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Mensaje al entrenador',exact:true});
  await input.waitFor();
  await page.getByRole('button',{name:'Nuevo chat',exact:true}).click();
  check(await page.getByRole('button',{name:'Enviar pregunta',exact:true}).isDisabled(),`Empty composer disabled ${width}`);
  await page.getByRole('button',{name:'¿Cómo debería abordar mi plan actual?',exact:true}).click();
  check(await input.inputValue()==='¿Cómo debería abordar mi plan actual?',`Spanish authored suggestion fills composer ${width}`);
  const own='My own question — no traducir α';await input.fill(own);
  check(await input.inputValue()===own,`User question unchanged ${width}`);
  check(await page.getByRole('button',{name:'Enviar pregunta',exact:true}).isEnabled(),`Composer available without sending ${width}`);
  await page.screenshot({path:`output/playwright/analysis-es-composer-${width}.png`});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Coach no horizontal overflow ${width}`);
  await page.getByRole('button',{name:'Nuevo chat',exact:true}).click();
  await page.getByRole('tab',{name:'Analizar',exact:true}).click();
  await page.getByRole('button',{name:'Subir vídeo y analizar',exact:true}).waitFor();
  check(await page.getByRole('button',{name:'Grabar y analizar',exact:true}).isVisible(),`Upload/record localized ${width}`);
  check(await page.getByRole('heading',{name:'Biblioteca de repeticiones',exact:true}).isVisible(),`Library localized ${width}`);
  check(await page.getByRole('textbox',{name:'Buscar títulos y etiquetas de repeticiones',exact:true}).isVisible(),`Library search localized ${width}`);
  check(await page.getByText('Tus vídeos guardados aparecerán aquí. Sube o graba un vídeo corto para empezar.',{exact:true}).isVisible(),`Empty library localized ${width}`);
  await page.getByRole('button',{name:'Copia y restauración de repeticiones',exact:true}).click();
  check(await page.getByRole('button',{name:'Elegir archivo de repeticiones',exact:true}).isVisible(),`Archive panel localized ${width}`);
  await page.screenshot({path:`output/playwright/analysis-es-library-${width}.png`});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Analyze no horizontal overflow ${width}`);
  await page.getByRole('button',{name:'Copia y restauración de repeticiones',exact:true}).click();
 }
 await page.evaluate(checks=>sessionStorage.setItem('analysis-es-result',JSON.stringify({checks,widths:[320,390],noSend:true,noUpload:true})),checks);
}
