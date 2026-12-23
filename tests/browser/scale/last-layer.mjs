// Run against a production site. Exercise a scroll boundary by wheel, without
// letting the driver scroll the target into view before checking its position.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {startTestSite} from './test-site.mjs';
import {chromium} from 'playwright-core';
import {surveyProject} from './project.mjs';

const [out,checkout='.',n='10000',v='10',shape='chain']=process.argv.slice(2);
const {buffer,workspace}=await surveyProject(+n,+v,{topology:shape});
await mkdir(out,{recursive:true});
const writes=[],errors=[];
const info={size:+n,visible:+v,shape,writes,errors};
let browser,page,server;
try{
  server=await startTestSite(checkout);
  browser=await chromium.launch({headless:true,executablePath:process.env.MAILUO_EDGE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-blink-features=FileSystemAccessLocal']});
  info.browser=browser.version();
  page=await browser.newPage({viewport:{width:1440,height:640},locale:'zh-CN'});
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{
    if(req.url().includes('/commit')){
      const {expectedRevision,requestId}=req.postDataJSON();
      writes.push({revision:expectedRevision,requestId,op:req.url().split('/').at(-1)});
    }
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  const shot=name=>page.screenshot({path:join(out,name+'.png')});
  await page.goto(server.url);
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),button('打开项目').click()]);
  await chooser.setFiles({name:'野外调查.mlproj',mimeType:'application/octet-stream',buffer});
  await page.locator('.spatial-label[data-visible="true"]').first().waitFor();
  const panel=page.locator('.authoring-layer-list__panel');
  const box=await panel.boundingBox();
  assert.ok(box);
  const {layers,nodeDisplays,relationDisplays}=workspace.views[0].authoredDisplay;
  const {id:layerId,name:last}=layers.at(-1);
  const expected=nodeDisplays.filter(d=>d.layerId===layerId).length+relationDisplays.filter(d=>d.layerId===layerId).length;
  const hit=el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return document.elementFromPoint(x+width/2,y+height/2)?.closest('button')===el;
  };
  async function scrollList(toEnd){
    await page.mouse.move(box.x+box.width/2,box.y+box.height*.6);
    await page.mouse.wheel(0,(toEnd?1:-1)*await panel.evaluate(e=>e.scrollHeight));
    await page.waitForFunction(({el,end})=>Math.abs(el.scrollTop-(end?el.scrollHeight-el.clientHeight:0))<=1,
      {el:await panel.elementHandle(),end:toEnd},{timeout:5000});
  }
  const more=button('「'+last+'」的更多操作');
  const disclosure=button('展开「'+last+'」的内容');
  await scrollList(true);
  await shot('01-scroll');
  assert.ok(await more.evaluate(hit));
  await more.click();
  const menu=page.getByRole('menu',{name:'「'+last+'」的操作'});
  await menu.waitFor({timeout:5000});
  await shot('02-menu');
  const rect=await menu.boundingBox();
  info.menu={rect,box,last};
  info.inside=rect.y>=box.y-1&&rect.y+rect.height<=box.y+box.height+1&&rect.x>=box.x-1&&rect.x+rect.width<=box.x+box.width+1;
  info.reachable=await menu.getByRole('menuitem').first().evaluate(hit);
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'detached',timeout:5000});
  assert.ok(await more.evaluate(e=>document.activeElement===e));
  await disclosure.click();
  await scrollList(true);
  const region=page.getByRole('region',{name:'「'+last+'」的节点和关系'});
  assert.equal(await region.getByRole('button').count(),expected);
  await shot('03-expanded');
  await scrollList(false);
  await shot('04-return');
  assert.ok(await button('「工作区」的更多操作').evaluate(hit));
  assert.ok(info.inside,'Last layer menu is clipped');
  assert.ok(info.reachable,'Menu did not receive pointer hits');
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  info.passed=true;
}catch(error){
  info.failure=error.message;await page?.screenshot({path:join(out,'failed.png')}).catch(()=>{});
  throw error;
}finally{
  await writeFile(join(out,'results.json'),JSON.stringify(info,null,2));
  console.log(info.menu);
  await browser?.close();await server?.close();
}
