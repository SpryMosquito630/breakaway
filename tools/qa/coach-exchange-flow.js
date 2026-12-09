// Isolated browser QA; replaces only this context’s training fixture.
// Playwright CLI reads a function expression.
// prettier-ignore
async (page) => {
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>localStorage.setItem("player-accelerator-v1",JSON.stringify({version:1,onboarded:true,profile:{goal:"Passing",experience:"Some experience",days:["Mon","Wed","Fri"],minutes:15,gear:["markers"],space:"Open space",ageBand:"adult"},plan:["sole"],planCustomized:true,active:null,history:[],benchmarks:[],assessments:[]})));
 await page.reload();
 await page.getByRole("button",{name:"Settings",exact:true}).click();
 await page.getByRole("button",{name:"Coach exchange",exact:true}).click();
 const checks=[];const check=(name,ok)=>{if(!ok)throw Error(name);checks.push(name)};
 check('Share scope initially empty',await page.getByRole('button',{name:'Preview shared file',exact:true}).isDisabled());
 await page.getByRole('switch',{name:'Share progress: Practice history',exact:true}).check();
 await page.getByRole('button',{name:'Preview shared file',exact:true}).click();
 await page.getByRole('button',{name:'View exact contents',exact:true}).click();
 check('Private data not included', !(await page.locator('body').innerText()).includes('practiceNotes'));
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export this snapshot',exact:true}).click()]);
 await download.saveAs('output/playwright/coach-exchange-progress.json');
 check('Progress file exported',download.suggestedFilename().startsWith('breakaway-progress-'));
 await page.getByRole('button',{name:'Review & plan',exact:true}).click();
 await page.getByRole('button',{name:'Choose drills (0/8)',exact:true}).click();
 await page.getByRole('button',{name:'Inside touches',exact:true}).click();
 const [session]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export session',exact:true}).click()]);
 await session.saveAs('output/playwright/coach-exchange-session.json');
 check('Session file exported',session.suggestedFilename().startsWith('breakaway-session-'));
 await page.getByRole('button',{name:'Player',exact:true}).click();
 // Suppress OS chooser only; supply the actual exported file through File API.
 await page.evaluate(()=>{HTMLInputElement.prototype.click=function(){if(this.type==='file'){this.id='qa-exchange-file';document.body.appendChild(this);}};});
 await page.getByRole('button',{name:'Choose session file',exact:true}).click();
 await page.locator('#qa-exchange-file').setInputFiles('output/playwright/coach-exchange-session.json');
 await page.getByRole('button',{name:'Use this session',exact:true}).waitFor();
 await page.evaluate(()=>{window.confirm=()=>true;});
 await page.getByRole('button',{name:'Use this session',exact:true}).click();
 await page.getByRole('button',{name:'Undo session change',exact:true}).waitFor();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).plan[0]==='inside');
 check('Assignment saves changed plan',await page.evaluate(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).planCustomized===true));
 await page.getByRole('button',{name:'Undo session change',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('player-accelerator-v1')).plan[0]==='sole');
 check('Undo confirmed',(await page.locator('body').innerText()).includes('Previous plan restored.'));
 for(const width of [320,390,768]){await page.setViewportSize({width,height:844});check(`No overflow ${width}`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`output/playwright/coach-exchange-${width}.png`});}
 await page.evaluate(checks=>sessionStorage.setItem('coach-exchange-result',JSON.stringify(checks)),checks);
}
