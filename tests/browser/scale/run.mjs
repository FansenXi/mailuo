// node tests/browser/scale/run.mjs OUTPUT RECORDS VISIBLE [CHECKOUT]
// Use 'blank' instead of RECORDS for immediate creation on a cold home.
// Both checkouts use this exact driver. Build the production site and core first.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {decodeProject} from '../../../dist/project-files/src/index.js';
import {surveyProject} from './project.mjs';
const [out,n='1000',show='12',checkout='.']=process.argv.slice(2),blank=n==='blank',size=blank?0:Number(n),visible=blank?0:Number(show);
const dir=resolve(out),site=resolve(checkout,'apps/web-react/dist');
const {createProjectServer}=await import(pathToFileURL(resolve(checkout,'tools/local-project-server.mjs')).href);
const {workspace,buffer}=blank?{workspace:{relations:[]},buffer:Buffer.alloc(0)}:await surveyProject(size,visible);
await mkdir(dir);
const input=join(dir,'调查.mlproj');
if(!blank)await writeFile(input,buffer);
const root=await mkdtemp(join(tmpdir(),'mailuo-scale-'));
const server=await createProjectServer({root,site,token:randomUUID()});
const hash=b=>createHash('sha256').update(b).digest('hex');
const report={mode:blank?'blank':'survey',inputHash:hash(buffer),size,visible,relations:workspace.relations.length,bytes:buffer.length,siteHash:hash(await readFile(join(site,'index.html'))),samples:[],errors:[]};
let browser,page;
const save=()=>writeFile(join(dir,'results.json'),JSON.stringify(report,null,2));
function watch(spec){
  const label=value=>[...document.querySelectorAll('.spatial-label[data-visible="true"] .spatial-label-text')].some(el=>el.textContent===value&&el.getClientRects().length);
  const button=text=>[...document.querySelectorAll('button')].find(el=>el.getClientRects().length&&el.textContent.trim()===text);
  const ready=()=>button('下载副本')?.disabled===false&&!document.querySelector('.canvas-frame[data-projection-pending="true"],.spatial-loading,.spatial-presentation-wait');
  const sample=window.scaleTiming={};
  if(spec.kind==='chooser')document.addEventListener('click',function picked(e){
    if(e.target instanceof HTMLInputElement&&e.target.type==='file'){
      sample.chooser=true;document.removeEventListener('click',picked,true);
    }
  },true);
  function start(event){
    if(event&&!event.isTrusted)return;
    const t=event?.timeStamp??0;
    function frame(){
      const ms=performance.now()-t;
      if(spec.kind==='link'){
        if(document.querySelector('[aria-label="命名连线"]'))sample.dialog??=ms;
        if(ready()&&ms>100)sample.ready??=ms;
      }
      const match=spec.kind==='home'?button('新建项目')?.disabled===false:
        spec.kind==='chooser'?sample.chooser:
        spec.kind==='empty'?button('新建节点')?.disabled===false:
        spec.kind==='form'?button('创建节点')&&document.querySelector('input[placeholder="未命名节点"]')?.getClientRects().length:
        spec.kind==='open'?label(spec.title)&&ready():
        spec.kind==='select'?document.querySelector('.spatial-label[data-selected="true"]'):
        spec.kind==='inspect'?document.querySelector('#field-name')?.getClientRects().length:
        spec.kind==='link'?document.querySelector('dialog[open][aria-label="命名连线"]')&&button('暂不命名')?.disabled===false&&!document.querySelector('.canvas-frame[data-projection-pending="true"]'):
        spec.kind==='new'?label(spec.title)&&!document.querySelector('form[aria-label="新建节点"]')&&ready():
        label(spec.title)&&ready();
      if(match){
        sample.ms=ms;sample.start=t;
        sample.requests=performance.getEntriesByType('resource').filter(e=>e.startTime>=t&&e.initiatorType==='fetch')
          .map(e=>({op:e.name.split('/').at(-1),start:e.startTime-t,end:e.responseEnd-t,bytes:e.decodedBodySize}));
        return;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if(spec.event)addEventListener(spec.event,start,{once:true,capture:true});else start();
}
try{
  await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
  browser=await chromium.launch({headless:true,executablePath:process.env.MAILUO_EDGE,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-blink-features=FileSystemAccessLocal']});
  report.browser=browser.version();
  page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
  page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(90000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const shot=key=>page.screenshot({path:join(dir,key+'.png')});
  const clickLabel=async title=>{
    const el=page.locator('.spatial-label[data-visible="true"]').filter({has:page.getByText(title,{exact:true})}).locator('.spatial-label-text').first();
    const box=await el.boundingBox();
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  };
  async function record(name){
    await page.waitForFunction(()=>window.scaleTiming?.ms>0);
    const value=await page.evaluate(()=>window.scaleTiming);
    if(/^(rename|undo|redo|node|link|firstNode)/.test(name)){
      assert.ok(value.requests.some(r=>r.op.startsWith('commit')&&r.end>0&&r.end<=value.ms),name+' did not observe a completed write');
    }
    report.samples.push({name,...value});console.log(name,Math.round(value.ms));await save();
  }
  async function measure(name,kind,action,title,event='pointerdown'){
    await page.evaluate(watch,{kind,event,title});await action();await record(name);
  }
  await page.addInitScript(watch,{kind:'home'});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit'});
  await record('home');
  if(blank){
    await measure('newProject','empty',()=>button('新建项目').click());
    await measure('firstForm','form',()=>button('新建节点').click());
    await page.getByLabel('名称',{exact:true}).fill('首条记录');
    await measure('firstNode','new',()=>button('创建节点').click(),'首条记录');
    await shot('01-first');
    await button('关闭编辑面板').click();
  }else{
    let chooser;
    await measure('openPicker','chooser',async()=>{
      [chooser]=await Promise.all([page.waitForEvent('filechooser'),button('打开项目').click()]);
    });
    const title='站点'+Math.floor(visible/2);
    await measure('open','open',()=>chooser.setFiles(input),title,'change');
    await measure('select','select',()=>clickLabel(title));
    await measure('firstEditor','inspect',()=>button('编辑记录').click());
    await shot('01-edit');
    const field=page.locator('#field-name');
    for(const [i,value] of ['新站甲','新站乙','新站丙'].entries()){
      await field.click();await field.press('Control+a');
      await measure('rename'+(i+1),'rename',()=>page.keyboard.insertText(value),value,'input');
      await field.press('Tab');
    }
    await button('关闭编辑面板').click();
    await measure('undo','history',()=>button('撤销').click(),'新站乙');
    await measure('redo','history',()=>button('重做').click(),'新站丙');
    await shot('02-redo');
    await button('画布建点').click();
    const canvas=page.locator('.spatial-canvas-host canvas:visible').first();
    for(const [i,value] of ['追加甲','追加乙'].entries()){
      const box=await canvas.boundingBox();
      await page.mouse.click(box.x+box.width*(i?.69:.31),box.y+box.height*.16);
      const entry=page.getByRole('textbox',{name:'节点名称'});
      await entry.fill(value);
      await measure('node'+(i+1),'new',()=>entry.press('Enter'),value,'keydown');
    }
    await page.keyboard.press('Escape');await shot('03-nodes');
    await button('连线').click();await clickLabel('追加甲');
    await page.getByText(/起点：追加甲/).first().waitFor();
    await measure('link','link',()=>clickLabel('追加乙'));
    await shot('04-link');await button('暂不命名').click();
    await button('退出连线').click();
  }
  const [download]=await Promise.all([page.waitForEvent('download'),button('下载副本').click()]);
  const result=(await decodeProject(await readFile(await download.path()))).workspace;
  if(blank){
    assert.deepEqual(result.records.map(r=>r.fields.name),['首条记录']);
    assert.equal(result.views[0].authoredDisplay.nodeDisplays.length,1);
  }else{
    assert.equal(result.records.length,size+2);
    assert.equal(result.relations.length,workspace.relations.length+1);
    assert.equal(result.records.find(r=>r.id==='observation-'+Math.floor(visible/2)).fields.name,'新站丙');
    const byName=name=>result.records.find(r=>r.fields.name===name).id;
    assert.deepEqual(result.relations.at(-1).roles,{source:[byName('追加甲')],target:[byName('追加乙')]});
    assert.deepEqual(result.relations.slice(0,-1),workspace.relations);
    const unchanged=r=>r.id!=='observation-'+Math.floor(visible/2);
    assert.deepEqual(result.records.slice(0,size).filter(unchanged),workspace.records.filter(unchanged));
    const original=workspace.views[0].authoredDisplay,saved=result.views[0].authoredDisplay;
    assert.deepEqual(saved.layers,original.layers);
    assert.deepEqual(saved.nodeDisplays.slice(0,size),original.nodeDisplays);
    assert.deepEqual(saved.relationDisplays.slice(0,-1),original.relationDisplays);
    assert.equal(saved.relationDisplays.at(-1).relationId,result.relations.at(-1).id);
  }
  assert.deepEqual(report.errors,[]);
  report.assets=await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/')).map(e=>({name:e.name.split('/').at(-1),start:e.startTime,end:e.responseEnd,bytes:e.decodedBodySize})));
  const warm=report.assets.find(r=>r.name.startsWith('Workbench-'));
  if(warm)assert.ok(warm.start<report.samples[1].start,'The first click must not initiate the editor import');
  report.passed=true;
}catch(error){
  if(page){console.error((await page.locator('body').innerText().catch(()=>'' )).slice(-800));await page.screenshot({path:join(dir,'failed.png')}).catch(()=>{});}
  throw error;
}finally{
  await save();await rm(input,{force:true});await browser?.close();server.closeAllConnections();server.close();await rm(root,{recursive:true,force:true});
}
