// The production worker and main-thread fallback must be able to import
// the same ELK file. Compare what a reader sees and what an author exports.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {surveyProject} from '../scale/project.mjs';
import {download} from '../authoring/files.mjs';

export const product=true;
export async function run(ctx){
  const {page,button,dir,openProject,step}=ctx;
  const {buffer,workspace}=await surveyProject(320,8,{automatic:true});
  const file=join(dir,'自动排布.mlproj');
  await writeFile(file,buffer);
  const workerPattern=/\/assets\/canvas-layout[.]worker-[^/]+[.]js$/;
  const solver=()=>performance.getEntriesByType('resource').map(r=>r.name).find(url=>url.includes('/assets/local-layout-'));
  async function positions(){
    const labels=page.locator('.spatial-label[data-visible="true"] .spatial-label-text');
    await labels.first().waitFor();
    const items=await labels.evaluateAll(all=>all.map(label=>{
      const {x,y}=label.getBoundingClientRect();
      return {title:label.textContent,x,y};
    }).sort((a,b)=>a.title.localeCompare(b.title)));
    assert.ok(items.length>1);
    return items;
  }
  let original,url;
  await openProject(file);
  await step('核对布局线程单独加载的求解器及可见节点',async()=>{
    original=await positions();
    const worker=page.workers().find(w=>workerPattern.test(w.url()));
    assert.ok(worker);
    url=await worker.evaluate(solver);
    assert.ok(url);
    assert.equal(await page.evaluate(solver),undefined);
  });
  await step('返回工作区首页',async()=>{
    await button('返回工作区首页').click();
    const unsaved=page.getByRole('dialog',{name:'未保存的修改'});
    await unsaved.or(button('新建项目')).first().waitFor();
    if(await unsaved.isVisible())await button('返回首页',unsaved).click();
    await button('新建项目').waitFor();
  });
  let interrupted=false;
  await page.route(workerPattern,route=>{interrupted=true;return route.abort();});
  await openProject(file);
  await step('阻断布局线程后核对主线程排布、节点位置和项目内容',async()=>{
    const fallback=await positions();
    assert.ok(interrupted);
    assert.equal(await page.evaluate(solver),url);
    assert.deepEqual(fallback.map(p=>p.title),original.map(p=>p.title));
    for(const [i,p] of fallback.entries())assert.ok(Math.hypot(p.x-original[i].x,p.y-original[i].y)<2,p.title);
    const saved=await download(ctx,'回退后的项目');
    for(const key of ['records','relations','views'])assert.deepEqual(saved[key],workspace[key]);
    await writeFile(join(dir,'placement.json'),JSON.stringify({url:new URL(url).pathname,original,fallback},null,2));
  });
}
