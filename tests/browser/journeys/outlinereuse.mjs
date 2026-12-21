import assert from 'node:assert/strict';
import {config,download,settle} from '../authoring/files.mjs';

export async function run(ctx){
  const {page,step,button}=ctx;
  const dialog=page.getByRole('dialog',{name:'添加大纲'});
  const text=dialog.getByLabel('大纲内容');
  const choice=label=>dialog.getByRole('radio',{name:label});
  const remember=dialog.getByRole('checkbox',{name:'此项目不再提示'});
  async function open(draft,first=false){
    await button(first?'从大纲建图':'添加大纲').click();
    await text.fill(draft);
  }
  async function add(){
    await button('添加',dialog).click();
    await dialog.waitFor({state:'hidden'});
    await settle(page);
  }
  let first,second;
  await step('为同一模块在两处分层，选择复用并记住',async()=>{
    await button('新建项目').click();
    await open('系统\n  接口\n监控\n  接口',true);
    assert.equal(await choice('分别新建').isChecked(),true);
    await choice('复用记录').check();
    await remember.check();
  });
  await step('核对名称、层级和记录身份',async()=>{
    await add();
    first=await download(ctx,'新项目');
    const nodes=config(first).nodeDisplays;
    assert.equal(first.records.length,3);
    assert.equal(nodes[1].entityId,nodes[3].entityId);
    assert.notEqual(nodes[1].mailuoParentDisplayId,nodes[3].mailuoParentDisplayId);
  });
  await step('取消更改偏好，回到首页重新打开原项目',async()=>{
    await open('接口');
    await button('同名默认复用 · 更改',dialog).click();
    await choice('分别新建').check();
    await button('取消',dialog).click();
    await button('返回工作区首页').click();
    await button('返回首页',page.getByRole('dialog',{name:'未保存的修改'})).click();
    await page.getByRole('region',{name:'项目',exact:true}).getByRole('link',{name:/^打开项目/}).first().click();
    await button('添加大纲').waitFor();
  });
  await step('复用现有记录，允许单次例外',async()=>{
    await open('接口\n接口');
    await button('同名默认复用 · 更改',dialog).click();
    assert.ok(await choice('复用记录').isChecked()&&await remember.isChecked());
    await dialog.getByRole('combobox').last().selectOption('new');
    await add();
    second=await download(ctx,'混合复用');
    assert.equal(second.records.length,4);
    const nodes=config(second).nodeDisplays;
    assert.equal(nodes[1].entityId,nodes[4].entityId);
    assert.notEqual(nodes[4].entityId,nodes[5].entityId);
  });
  await step('同名歧义不自动选择，撤销重做保持绑定',async()=>{
    await open('接口');
    assert.ok(await button('添加',dialog).isDisabled());
    await dialog.getByRole('combobox').selectOption('1');
    assert.ok(await button('添加',dialog).isEnabled());
    await button('取消',dialog).click();
    await button('撤销').click();await settle(page);
    assert.deepEqual(await download(ctx,'撤销'),first);
    await button('重做').click();await settle(page);
    assert.deepEqual(await download(ctx,'重做'),second);
  });
  await step('新项目不沿用其他项目的默认值',async()=>{
    await button('返回工作区首页').click();
    await button('返回首页',page.getByRole('dialog',{name:'未保存的修改'})).click();
    await button('新建项目').click();
    await open('目录\n目录',true);
    assert.ok(await choice('分别新建').isChecked());
    assert.equal(await remember.isChecked(),false);
    await remember.check();
    await add();
    assert.equal((await download(ctx,'独立创建')).records.length,2);
    await open('目录');await button('同名默认新建 · 更改',dialog).click();
    await remember.uncheck();await add();
    await open('目录');
    assert.ok(await remember.isVisible()&&!(await remember.isChecked()));
  });
}
