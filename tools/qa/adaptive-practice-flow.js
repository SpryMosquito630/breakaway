// Isolated browser QA only. Replaces this context's training fixture.
// Playwright CLI reads a function expression.
// prettier-ignore
async (page) => {
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>localStorage.setItem('player-accelerator-v1',JSON.stringify({version:1,onboarded:true,profile:{goal:'Passing',experience:'Some experience',days:['Mon','Wed','Fri'],minutes:15,gear:['markers'],space:'Open space',ageBand:'adult'},plan:['sole'],planCustomized:true,active:null,history:[],benchmarks:[],assessments:[{id:'adaptive-one',date:new Date(Date.now()-86400000).toISOString(),skill:'passing',protocolVersion:1,value:18},{id:'adaptive-two',date:new Date().toISOString(),skill:'passing',protocolVersion:1,value:12}]})));
 await page.reload();await page.getByRole('tab',{name:'Progress',exact:true}).click();
 await page.getByRole('button',{name:'Practice from a recent test',exact:true}).click();
 if(!(await page.locator('body').innerText()).includes('12 · previous 18'))throw Error('Raw results missing');
 await page.getByRole('button',{name:/^Add .+ to My plan$/}).first().click();
 await page.getByRole('button',{name:'Undo addition',exact:true}).waitFor();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).plan.length===2);
 const preserved=await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('player-accelerator-v1'));return d.profile.minutes===15&&d.active===null&&d.history.length===0&&d.assessments.length===2;});
 if(!preserved)throw Error('Practice suggestion modified unrelated training');
 await page.getByRole('button',{name:'Undo addition',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).plan.join(',')==='sole');
 await page.screenshot({path:'output/playwright/adaptive-practice-390.png'});
 await page.setViewportSize({width:320,height:760});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Narrow overflow');
 await page.screenshot({path:'output/playwright/adaptive-practice-320.png'});
 await page.evaluate(()=>sessionStorage.setItem('adaptive-practice-result','Raw test results, real Add, persistent Undo, no workload/history changes and 320 bounds passed.'));
}
