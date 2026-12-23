// The hand-positioned author grid owns its coordinates. A pending marker,
// worker result, history change or service write cannot reframe its peers.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {config,download,settle} from '../authoring/files.mjs';
import {surveyProject} from '../scale/project.mjs';

export async function run(ctx){
  const {page,button,dir,openProject,step}=ctx;
  const {buffer,workspace}=await surveyProject(3000,12,{topology:'dense'});
  const source=join(dir,'分层调查.mlproj');
  await writeFile(source,buffer);
  const names=['清晨','晚霞','山色'];
  const measurements=[];
  async function measure(stage,added){
    await page.waitForFunction(()=>!document.querySelector('.pending-node,.canvas-frame[data-projection-pending]'));
    await settle(page);
    const nodes=await page.evaluate(()=>window.__spatialDebug.diagnose().nodes
      .filter(n=>n.kind==='record'&&n.frame?.visible)
      .map(({entityId,renderId,screen})=>({entityId,renderId,x:screen.x,y:screen.y})));
    const original=measurements[0]?.nodes??nodes;
    const byId=new Map(nodes.map(n=>[n.renderId,n]));
    const shifts=original.map(n=>{
      const p=byId.get(n.renderId);
      assert.equal(p?.entityId,n.entityId);
      return Math.hypot(p.x-n.x,p.y-n.y);
    });
    const maxShift=Math.max(...shifts);
    measurements.push({stage,nodes,maxShift});
    await writeFile(join(dir,'positions.json'),JSON.stringify(measurements,null,2));
    assert.equal(nodes.length,12+added);
    assert.ok(maxShift<1,stage+'后原有节点位移达到 '+maxShift+' px');
  }
  const label=name=>page.locator('.spatial-label[data-visible="true"]').filter({has:page.getByText(name,{exact:true})}).first();
  await openProject(source);
  await step('进入画布建点，记录可见节点的屏幕位置',async()=>{
    await button('画布建点').click();
    await measure('原图',0);
  });
  await step('连续输入三个新节点，核对原有点击目标与屏幕位置',async()=>{
    const box=await page.locator('.spatial-canvas-host canvas:visible').first().boundingBox();
    const field=page.getByRole('textbox',{name:'节点名称'});
    for(const [i,name] of names.entries()){
      await page.mouse.click(box.x+box.width*(.26+.24*i),box.y+box.height*.16);
      await field.waitFor();
      await page.keyboard.insertText(name);
      assert.equal(await field.inputValue(),name);
      await page.keyboard.press('Enter');
    }
    await label(names[2]).waitFor();
    await measure('连续追加',3);
  });
  await step('撤销最后一个节点，检查其他位置不变',async()=>{
    await page.keyboard.press('Escape');
    await button('撤销').click();
    await label(names[2]).waitFor({state:'hidden'});
    await measure('撤销',2);
  });
  await step('重做并下载，逐项核对原有显示和关系',async()=>{
    await button('重做').click();
    await label(names[2]).waitFor();
    await measure('重做',3);
    const result=await download(ctx,'重做后');
    assert.deepEqual(result.records.slice(workspace.records.length).map(r=>r.fields.name),names);
    assert.deepEqual(config(result).nodeDisplays.slice(0,workspace.records.length),config(workspace).nodeDisplays);
    assert.deepEqual(config(result).relationDisplays,config(workspace).relationDisplays);
    assert.deepEqual(result.relations,workspace.relations);
  });
}
