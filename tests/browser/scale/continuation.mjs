// Run against a production checkout. Never wait for an acknowledgement between
// two inputs. A field counts only if the page accepted the following character.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {startTestSite} from './test-site.mjs';
import {chromium} from 'playwright-core';
import {decodeProject} from '../../../dist/project-files/src/index.js';
import {surveyProject} from './project.mjs';

const [out,checkout='.',n='3000',v='10',shape='chain']=process.argv.slice(2);
const {buffer,workspace}=await surveyProject(+n,+v,{topology:shape});
await mkdir(out,{recursive:true});
const writes=[],errors=[];
const info={size:+n,visible:+v,shape,writes,errors};
let browser,page,server,profiler;
// Only profile diagnostic runs. Retain timing and target classes, never text
// or service tokens. The normal performance matrix keeps the same observer.
function observeCosts(){
  const marks=window.marks=[],frames=window.framesSeen=[];
  for(const kind of ['pointerdown','pointerup','click','focusin','keydown','input']){
    document.addEventListener(kind,event=>{
      if(event.isTrusted)marks.push([kind,event.timeStamp,performance.now(),event.target.tagName,event.target.className?.toString().slice(0,45),event.clientX,event.clientY]);
    },true);
  }
  if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
    new PerformanceObserver(list=>{
      for(const frame of list.getEntries())frames.push(frame.toJSON());
    }).observe({type:'long-animation-frame'});
  }
}
function observe({probe,early}){
  const events=early?(window.nextEvents=[]):undefined;
  const times=window.trace=[];
  const log=(name,start,via)=>times.push({name,start,at:performance.now(),ms:performance.now()-start,via});
  // The next task cannot run while the current input handler still holds
  // the main thread. Include that tail rather than timing a capture listener.
  const channel=new MessageChannel();
  // Browsers may process real input ahead of a posted message. Count
  // the earlier observation only when a *subsequent* trusted input arrived
  // after the previous editor was ready. Keep the actual observation type.
  const waiting=new Map();
  let sequence=0;
  function ready(id,via){
    const entry=waiting.get(id);
    if(entry){waiting.delete(id);log(entry.name,entry.start,via);}
  }
  channel.port1.onmessage=({data})=>ready(data,'task');
  function next(name,start){
    // The DOM can be ready before the thread is free. Retain that earlier
    // milestone separately, without changing the measured release time.
    if(probe)(window.available??=[]).push({name,start,at:performance.now()});
    waiting.set(++sequence,{name,start});
    channel.port2.postMessage(sequence);
  }
  for(const event of ['input','pointerdown','keydown'])document.addEventListener(event,e=>{
    if(e.isTrusted)for(const id of waiting.keys())ready(id,event);
  },true);
  const form='input[aria-label="节点名称"]';
  const canvas='.spatial-canvas-host';
  function observeChange(name,event,until){
    const start=event.timeStamp;
    const watch=new MutationObserver(()=>{
      if(until()){
        watch.disconnect();
        next(name,start);
      }
    });
    watch.observe(document.body,{childList:true,subtree:true,attributes:true});
  }
  document.addEventListener('input',event=>{
    if(!event.isTrusted||event.target.id!=='field-name')return;
    const field=event.target;
    queueMicrotask(()=>{if(field===document.activeElement&&!field.disabled&&!field.readOnly)next('input',event.timeStamp);});
  },true);
  let place;
  document.addEventListener('pointerdown',e=>{
    if(!e.isTrusted||!e.target.closest(canvas))return;
    place=e.timeStamp;
    events?.push({event:'down',stamp:place,handler:performance.now(),trusted:e.isTrusted});
  },true);
  document.addEventListener('focusin',e=>{
    if(e.target.matches(form)&&place!=null&&!e.target.disabled){
      events?.push({event:'focus',at:performance.now()});
      next('place',place);place=null;
    }
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||!event.target.matches(form)||!event.isTrusted)return;
    events?.push({event:'enter',stamp:event.timeStamp,handler:performance.now(),trusted:event.isTrusted});
    const field=event.target;
    observeChange('continue',event,()=>!field.isConnected&&document.querySelector(canvas+':not([inert])')&&!document.querySelector('.canvas-frame[inert]'));
  },true);
  const tasks=window.tasks=[];
  new PerformanceObserver(list=>{for(const e of list.getEntries())tasks.push([e.startTime,e.duration]);}).observe({type:'longtask'});
}
// The driver's clock only schedules the attempt. Browser event timestamps
// include input queuing and keep the observed gap independent of that timer.
function nextClicks(events,count){
  const times=[];
  assert.equal(events.length,3*count+2);
  for(let i=0;i<events.length;i+=3){
    const down=events[i],focus=events[i+1];
    assert.ok(down.event==='down'&&down.trusted);
    assert.equal(focus.event,'focus');
    if(!i)continue;
    const enter=events[i-1];
    assert.ok(enter.event==='enter'&&enter.trusted);
    times.push({gap:down.stamp-enter.stamp,handled:down.handler-enter.stamp,
      focused:focus.at-enter.stamp,accept:focus.at-down.stamp,queued:down.handler-down.stamp});
  }
  return times;
}

try{
  server=await startTestSite(checkout);
  browser=await chromium.launch({headless:true,executablePath:process.env.MAILUO_EDGE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-blink-features=FileSystemAccessLocal']});
  info.browser=browser.version();
  page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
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
  const title='站点'+Math.floor(+v/2);
  const node=page.locator('.spatial-label[data-visible="true"]').filter({has:page.getByText(title,{exact:true})}).locator('.spatial-label-text').first();
  await node.waitFor();
  const center=await node.boundingBox();
  await page.mouse.click(center.x+center.width/2,center.y+center.height/2);
  await button('编辑记录').click();
  const field=page.locator('#field-name');
  await field.click();await field.press('Control+a');
  const early=process.env.MAILUO_EARLY_CLICK==='1';
  const probe=early||process.env.MAILUO_PROBE_NEXT==='1';
  await page.evaluate(observe,{probe,early});
  profiler=process.env.MAILUO_TRACE_CPU?await page.context().newCDPSession(page):null;
  if(profiler){
    await page.evaluate(observeCosts);
    await profiler.send('Performance.enable');
    await profiler.send('Profiler.enable');
    await profiler.send('Profiler.setSamplingInterval',{interval:1000});
    const {metrics}=await profiler.send('Performance.getMetrics');
    info.navigationStart=metrics.find(m=>m.name==='NavigationStart').value;
    const rate=Number(process.env.MAILUO_TRACE_SLOWDOWN??1);
    if(rate>1){
      info.rate=rate;
      await profiler.send('Emulation.setCPUThrottlingRate',{rate});
    }
    await profiler.send('Profiler.start');
  }
  const text='记录不断更新';
  for(const ch of text)await page.keyboard.insertText(ch);
  assert.equal(await field.inputValue(),text);
  await field.press('Tab');
  await page.locator('.spatial-label[data-visible="true"]').filter({has:page.getByText(text,{exact:true})}).first().waitFor();
  await shot('01-edited');
  await button('关闭编辑面板').click();
  await button('画布建点').click();
  const canvas=page.locator('.spatial-canvas-host canvas:visible').first();
  const box=await canvas.boundingBox(),entry=page.getByRole('textbox',{name:'节点名称'});
  const names=['晨雾','河湾','雪线'];
  // Separate stress run, never mixed into the ordinary matrix. Place the
  // next node at the return of the first write without intercepting, holding
  // or modifying its response. A click must work during publication too.
  const collision=process.env.MAILUO_CLICK_ON_RECEIPT==='1';
  if(collision)info.clickOnReceipt=true;
  const arrival=collision?page.waitForResponse('**/commit-canvas-node'):undefined;
  const point=i=>i===names.length?[box.x+box.width*.80,box.y+box.height*.74]:
    [box.x+box.width*(.26+i*.24),box.y+box.height*.16];
  for(const [i,name] of names.entries()){
    if(arrival&&i===1){
      await page.mouse.move(...point(i));
      await arrival;
      await page.mouse.down();
      await page.mouse.up();
    }else if(!early||!i)await page.mouse.click(...point(i));
    await entry.waitFor({timeout:6000});
    await page.keyboard.insertText(name);
    assert.equal(await entry.inputValue(),name);
    // The next click races the Enter acknowledgement. Only the receipt
    // experiment triggers its second point from a response instead.
    if(early&&!(arrival&&!i)){
      const press=page.keyboard.press('Enter');
      await new Promise(resolve=>setTimeout(resolve,12));
      await Promise.all([press,page.mouse.click(...point(i+1))]);
    }else await page.keyboard.press('Enter');
  }
  if(probe){
    if(!early)await page.mouse.click(...point(names.length));
    await entry.waitFor({timeout:6000});
    const cancelled='下一笔取消';
    await page.keyboard.insertText(cancelled);
    assert.equal(await entry.inputValue(),cancelled);
    await page.waitForFunction(count=>window.trace.length>=count,text.length+2*names.length+1);
    info.available=await page.evaluate(()=>window.available);
    await shot('02-next-input');
    await page.keyboard.press('Escape');
    await entry.waitFor({state:'detached'});
  }
  // Capturing the surface can occupy the compositor for multiple frames.
  // Wait for the final readiness observation before requesting any pixels.
  await page.waitForFunction(count=>window.trace.length>=count,text.length+2*names.length);
  await shot('02-burst');
  await page.locator('.pending-node').first().waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await shot('03-complete');
  const [file]=await Promise.all([page.waitForEvent('download'),button('下载副本').click()]);
  const saved=(await decodeProject(await readFile(await file.path()))).workspace;
  assert.deepEqual(saved.records.slice(+n).map(r=>r.fields.name),names);
  const created=saved.records.slice(+n);
  const positions=created.map(row=>{
    const display=saved.views[0].authoredDisplay.nodeDisplays.find(d=>d.entityId===row.id);
    assert.equal(display.layerId,'plane-0');
    return display.position;
  });
  assert.ok(positions.every((p,i)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&(!i||p.x>positions[i-1].x)));
  info.positions=positions;
  assert.equal(saved.records[Math.floor(+v/2)].fields.name,text);
  assert.deepEqual(saved.relations,workspace.relations);
  const original=workspace.views[0].authoredDisplay;
  assert.deepEqual(saved.views[0].authoredDisplay.nodeDisplays.slice(0,original.nodeDisplays.length),original.nodeDisplays);
  assert.deepEqual(saved.views[0].authoredDisplay.relationDisplays,original.relationDisplays);
  info.preservedDisplays=original.nodeDisplays.length;
  assert.equal(new Set(writes.map(x=>x.requestId)).size,writes.length);
  assert.deepEqual(writes.map(x=>x.revision),writes.map((_,i)=>i));
  assert.deepEqual(errors,[]);
  const trace=await page.evaluate(()=>window.trace);
  for(const [key,count] of [['input',text.length],['place',names.length+Number(probe)],['continue',names.length]]){
    assert.equal(trace.filter(t=>t.name===key).length,count,key);
  }
  if(early)info.timings=nextClicks(await page.evaluate(()=>window.nextEvents),names.length);
  info.passed=true;
}catch(error){
  info.failure=error.message;await page?.screenshot({path:join(out,'failed.png')}).catch(()=>{});
  throw error;
}finally{
  // Retain the diagnostic record even when a focus or click was lost.
  if(profiler)try{
    const {profile}=await profiler.send('Profiler.stop');
    await writeFile(join(out,'browser.cpuprofile'),JSON.stringify(profile));
    Object.assign(info,await page.evaluate(()=>({
      marks:window.marks,frames:window.framesSeen,
      resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/commit'))
        .map(e=>[e.name.split('/').at(-1),e.startTime,e.responseStart,e.responseEnd,e.encodedBodySize]),
    })));
  }catch(error){info.profileError=error.message;}
  if(page)Object.assign(info,await page.evaluate(()=>({trace:window.trace,tasks:window.tasks,events:window.nextEvents})).catch(()=>({})));
  await writeFile(join(out,'results.json'),JSON.stringify(info,null,2));
  console.log(info.trace?.map(t=>[t.name,Math.round(t.ms)]));
  await browser?.close();await server?.close();
}
