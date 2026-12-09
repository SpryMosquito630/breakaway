// Isolated local browser QA. Replaces training data in this test context only.
// Run: playwright-cli -s=measurement run-code --filename tools/qa/measurement-flow.js
// prettier-ignore
async (page) => {
  const checks=[];
  const check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
  const button=(name)=>page.getByRole('button',{name,exact:true});
  const counts=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1')));
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    localStorage.clear();
    localStorage.setItem('player-accelerator-v1',JSON.stringify({version:1,onboarded:true,profile:{goal:'Ball control',experience:'New to training',days:['Mon','Wed','Fri'],minutes:15,gear:[],space:'Small space'},plan:['sole'],planCustomized:true,active:null,history:[],benchmarks:[],assessments:[]}));
  });
  await page.reload();
  await button('Settings').click();
  await button('Offline library').click();
  check(await counts()===null,'Default-off library visit creates no diagnostics disk data');
  await page.getByRole('link',{name:'Settings, back',exact:true}).click();
  await button('Local diagnostics').click();
  await page.getByRole('switch').check();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1'))?.enabled===true);
  await page.getByRole('link',{name:'Settings, back',exact:true}).click();
  await page.getByRole('link',{name:'Main, back',exact:true}).click();
  await button('Train now').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1')).days.some(d=>d.counts['practice.started']===1));
  check((await counts()).days.length===1,'Accepted real practice start counts once');
  await button('Warm-up done').click();
  await page.getByRole('button',{name:/^Start Sole rolls,/}).click();
  await page.waitForTimeout(2100);
  await page.evaluate(()=>{window.confirm=()=>true;});
  await button('End session').click();
  await button('Done').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1')).days.some(d=>d.counts['practice.ended_early']===1));
  check((await counts()).days[0].counts['practice.started']===1,'Practice completion creates no duplicate start');
  await page.reload();
  await button('Settings').click();
  await button('Local diagnostics').click();
  check((await counts()).days[0].counts['practice.ended_early']===1,'Reload does not recount saved practice');
  const [download]=await Promise.all([page.waitForEvent('download'),button('Export counts').click()]);
  await download.saveAs('output/playwright/measurement-real-practice-export.json');
  check(download.suggestedFilename()==='breakaway-local-diagnostics.json','Explicit local JSON export succeeds');
  await page.screenshot({path:'output/playwright/measurement-real-practice-390.png'});
  await page.evaluate(()=>{window.confirm=()=>true;});
  await button('Clear counts').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1')).days.length===0);
  check((await counts()).enabled,'Clear preserves opt-in');
  await page.getByRole('switch').uncheck();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('breakaway-local-diagnostics-v1')).enabled===false);
  check((await counts()).days.length===0,'Disable erases all counts');
  await page.evaluate(checks=>sessionStorage.setItem('measurement-flow-result',JSON.stringify(checks)),checks);
  return {checks};
}
