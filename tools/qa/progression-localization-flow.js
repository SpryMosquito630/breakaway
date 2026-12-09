// Isolated browser fixture only. Run with playwright-cli -s=progression-es8086.
// prettier-ignore
async (page) => {
 await page.routeWebSocket('**/*',route=>route.close());
 await page.evaluate(()=>{
  const data=JSON.parse(localStorage.getItem('player-accelerator-v1'));
  const today=new Date(); const prior=new Date(today.getFullYear(),today.getMonth()-1,10,12);
  data.history=[today,prior].map((d,i)=>({id:`progression-qa-${i}`,date:d.toISOString(),seconds:60,done:1,skipped:0,total:1,completed:true,drills:[{id:'sole',version:1,difficulty:1,status:'done',seconds:60}]}));
  data.benchmarks=[{id:'pb-before',date:prior.toISOString(),count:10},{id:'pb-now',date:today.toISOString(),count:17}];
  localStorage.setItem('player-accelerator-v1',JSON.stringify(data));
  localStorage.setItem('breakaway-language-v1',JSON.stringify({version:1,locale:'es'}));
 });
 const results=[];
 for(const width of [320,390]) {
  await page.setViewportSize({width,height:760}); await page.reload();
  await page.getByRole('tab',{name:'Progreso',exact:true}).click();
  await page.getByRole('button',{name:'Hitos de práctica',exact:true}).click();
  await page.getByText(/Mejor marca en la prueba de toques/).waitFor();
  await page.getByText(/17 toques controlados en 30 segundos/).waitFor();
  await page.screenshot({path:`output/playwright/progression-summary-es-${width}.png`});
  await page.getByRole('button',{name:/^Retos e insignias/}).click();
  await page.getByText('Práctica diaria',{exact:true}).waitFor();
  await page.getByText('Primer silbato · Ganada',{exact:true}).waitFor();
  await page.getByText('Conoce tu referencia · Bloqueado',{exact:true}).waitFor();
  await page.getByText('Cómo funcionan los XP',{exact:true}).waitFor();
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`Challenges ${width} overflow`);
  await page.screenshot({path:`output/playwright/progression-challenges-es-${width}.png`});
  await page.getByText('Cómo funcionan los XP',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`output/playwright/progression-xp-es-${width}.png`});
  await page.getByRole('button',{name:'Atrás',exact:true}).click();
  await page.getByRole('button',{name:/^Árbol de práctica/}).click();
  await page.getByText('Control del balón',{exact:true}).waitFor();
  await page.getByText('Completa 1 ejercicio',{exact:true}).first().waitFor();
  await page.getByText('Pie menos hábil',{exact:true}).waitFor();
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`Tree ${width} overflow`);
  await page.screenshot({path:`output/playwright/progression-tree-es-${width}.png`});
  await page.getByRole('button',{name:'Atrás',exact:true}).click();
  await page.getByRole('button',{name:/^Metas de temporada/}).click();
  await page.getByText('Elige tu meta de temporada',{exact:true}).waitFor();
  await page.getByText('Temporadas anteriores',{exact:true}).waitFor();
  await page.getByRole('radio',{name:'12 días de práctica',exact:true}).click();
  await page.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('breakaway-progression-v1')).goals).includes(12));
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`Seasons ${width} overflow`);
  await page.screenshot({path:`output/playwright/progression-seasons-es-${width}.png`});
  await page.getByText('Temporadas anteriores',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`output/playwright/progression-past-seasons-es-${width}.png`});
  results.push(`${width}: summary/PB, challenges/badges/XP, skill tree, season goal and past season passed`);
 }
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')));
 if(stored.history.length!==2||stored.history.some(h=>h.drills[0].id!=='sole'||h.drills[0].seconds!==60)||stored.profile.goal!=='Passing'||stored.benchmarks.at(-1).count!==17)throw Error('Canonical records changed');
 console.log(JSON.stringify({results,canonicalRecordsUnchanged:true}));
}
