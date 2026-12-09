// Isolated local preview only: all service traffic is mocked or blocked.
// Verifies Spanish raw question transport and verbatim English private provider output.
// prettier-ignore
async (page) => {
 await page.routeWebSocket('**/*', route => route.close());
 await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
 await page.route('**/index.ts.bundle?*', route => { const url=new URL(route.request().url());url.searchParams.set('lazy','false');return route.continue({url:url.toString()}); });
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(() => {
   localStorage.setItem('breakaway-language-v1',JSON.stringify({version:1,locale:'es'}));
   localStorage.setItem('player-accelerator-v1',JSON.stringify({version:1,onboarded:true,planCustomized:true,profile:{goal:'Ball control',experience:'New to training',days:['Mon','Wed','Fri'],minutes:15,gear:[],space:'Small space'},plan:['inside'],active:null,history:[],benchmarks:[],assessments:[]}));
 });

 let mockedChats=0;let realServiceCalls=0;let rawQuestion='';
 await page.route('**/api/replay/**',route=>{realServiceCalls++;return route.abort()});
 await page.route('**/api/replay/health',route=>route.fulfill({json:{available:true,chatAvailable:true,chatProvider:'gemini',chatDevAllowed:true,chatPairRequired:false,chatMemoryAvailable:false}}));
 const privateText='Here’s a good place to start. Private provider phrase α';
 await page.route('**/api/replay/chat',route=>{
  mockedChats++;rawQuestion=route.request().postData();
  return route.fulfill({json:{source:'gemini',reply:privateText,drillIds:[]}});
 });
 await page.reload();
 await page.getByRole('tab',{name:'Entrenador',exact:true}).click();
 await page.getByRole('textbox',{name:'Mensaje al entrenador',exact:true}).fill('Mi propia pregunta α');
 await page.getByRole('button',{name:'Enviar pregunta',exact:true}).and(page.locator(':not([disabled])')).click();
 await page.getByText('Antes de usar la IA',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Enviar pregunta',exact:true}).and(page.locator(':not([disabled])')).click();
 await page.getByText(privateText,{exact:true}).waitFor();
 if(!await page.getByText('Mi propia pregunta α',{exact:true}).isVisible())throw Error('Raw Spanish question changed');
 if(!JSON.stringify(JSON.parse(rawQuestion)).includes('Mi propia pregunta α'))throw Error('Remote payload changed question');
 if(mockedChats!==1||realServiceCalls!==0)throw Error('Unexpected service dispatch');
 await page.screenshot({path:'output/playwright/analysis-es-private-provider-390.png'});
 await page.evaluate(result=>sessionStorage.setItem('analysis-es-private-result',JSON.stringify(result)),{mockedChats,realServiceCalls,rawQuestionPreserved:true,privateEnglishProviderReplyPreserved:true});
}
