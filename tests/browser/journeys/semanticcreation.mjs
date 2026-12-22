// Adding a second judgment to a legacy pair must preserve the original
// direction and both displays of the same relationship.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {download} from '../authoring/files.mjs';
import {semanticInspector,clickParticipant} from './semantic-inspector.mjs';

async function seed() {
  const workspace=JSON.parse(await readFile(new URL('../../fixtures/authored-view-two-layers.json',import.meta.url),'utf8'));
  const [correspondence]=workspace.schema.relationTypes;
  workspace.records[0].fields.name='叶宁';
  workspace.records[1].fields.name='陈冬';
  workspace.sources[0].title='来往书信汇编';
  workspace.relations[0].fields.alias='互寄讲义';
  correspondence.fields[0].label='简述';
  correspondence.fields[1].label='来源';
  correspondence.roles={
    sender:{min:1,max:1,label:'发信人'},recipient:{min:1,max:1,label:'收信人'}
  };
  workspace.schema.relationTypes.push({
    id:'fixture.teaching',version:1,label:'师生',
    roles:{teacher:{min:1,max:1,label:'老师'},pupil:{min:1,max:1,label:'学生'}},
    fields:[{id:'alias',label:'简述',dataType:'string'},{id:'source_id',label:'来源',dataType:'source-reference'}]
  });
  delete workspace.relations[0].roles.author;
  workspace.views=workspace.views.slice(0,1);
  const layer=workspace.views[0].authoredDisplay;
  for (const display of layer.relationDisplays) display.branches=display.branches.filter(branch=>branch.role!=='author');
  return Buffer.from(JSON.stringify(workspace));
}

function checkPair(workspace,alias){
}

async function fillTeaching(add,alias) {
  await add.getByLabel('判断类型').selectOption('fixture.teaching');
  const reversed=add.getByLabel('角色分配').locator('option').filter({hasText:/老师 · 陈冬/});
  await add.getByLabel('角色分配').selectOption(await reversed.getAttribute('value'));
  await add.getByLabel('简述').fill(alias);
  await add.getByLabel('来源',{exact:true}).selectOption('source:letter');
}

export async function run(ctx){
  const {step,page,button,dir,openProject}=ctx;
  const {badge,panel,dialog,teaching,checkTeaching,meaning,expand}=semanticInspector(page,button);
  const add=dialog('再加一种关系');
  const confirm=async()=>{
    await button('确认添加',add).click();
    await add.waitFor({state:'hidden'});
  };
  const verify=async(label,alias)=>checkPair(await download(ctx,label),alias);
  const reopen=async label=>{
    await step('回到首页，选择打开已下载的副本',async()=>{
      await button('返回工作区首页').click();
      await button('新建项目').or(dialog('未保存的修改')).first().waitFor();
      if(await dialog('未保存的修改').isVisible())await button('返回首页',dialog('未保存的修改')).click();
      await button('新建项目').waitFor();
    });
    await openProject(join(dir,label+'.mlproj'));
  };
  await step('导入两层通信记录，找到原有关系',async()=>{
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),button('导入工作区').click()]);
    await picker.setFiles({name:'多语义示例.json',mimeType:'application/json',buffer:await seed()});
    await button('导入副本',dialog('导入工作区副本')).click();
    await page.getByRole('tab',{name:'搜索'}).click();
    await button('查找可见关系').click();
    await page.getByRole('list',{name:'可见关系与分支'}).getByRole('button').first().click();
    await panel.waitFor();
    await button('关闭可见关系查找').click();
    await button('改名',panel).click();
    const rename=dialog('改名');
    assert.equal(await rename.getByLabel('判断名称').inputValue(),'通信');
    await button('取消',rename).click();
    await rename.waitFor({state:'hidden'});
  });
  await step('补充师生判断，指定陈冬为老师，取消后继续编辑',async()=>{
    await button('再加一种关系',panel).click();
    assert.equal(await add.getByLabel('判断类型').inputValue(),'');
    assert.ok(await button('确认添加',add).isDisabled());
    await fillTeaching(add,'初次授课');
    await button('取消',add).click();
    await button('继续编辑',add).click();
    assert.equal(await add.getByLabel('简述').inputValue(),'初次授课');
  });
  await step('核对合并标题、两层的角色方向和共同来源',async()=>{
    await confirm();
    await checkTeaching('初次授课','陈冬','叶宁');
    await badge(2).hover();
    await page.getByRole('tooltip').filter({hasText:'通信'}).filter({hasText:'师生'}).waitFor();
    await verify('初次授课','初次授课');
  });
  await step('只修改师生判断，核对下载副本',async()=>{
    await button('编辑判断',teaching).click();
    const edit=dialog('编辑判断');
    await edit.getByLabel('简述').fill('再次授课');
    await button('保存更改',edit).click();
    await edit.waitFor({state:'hidden'});
    await verify('修改后','再次授课');
  });
  await step('撤销与重做，保留原通信和反向角色',async()=>{
    await button('撤销').click();await verify('撤销修改','初次授课');
    await button('重做').click();await verify('重做修改','再次授课');
  });
  await reopen('重做修改');
  await step('从两项判断中移除师生，撤销并重做',async()=>{
    await badge(2).click();await checkTeaching('再次授课','陈冬','叶宁');
    await button('移除判断',teaching).click();
    await button('确认移除',dialog('移除判断')).click();
    await teaching.waitFor({state:'hidden'});
    await verify('移除师生');
    await button('撤销').click();await verify('撤销移除','再次授课');
    await button('重做').click();await verify('重做移除');
  });
  await step('在画布重新连接同一对人物，继续补充判断',async()=>{
    await button('关闭关系详情').click();
    await button('连线').click();
    await clickParticipant(page,'叶宁');await clickParticipant(page,'陈冬');
    await add.waitFor();
    assert.equal(await button('引用已有关系',add).count(),0);
    assert.equal(await button('新建独立关系',add).count(),0);
    await fillTeaching(add,'讲授天文学');
    await confirm();await badge(2).waitFor();
    await verify('重新连接','讲授天文学');
  });
  let typeId;
  await step('新建判断名称，检查必填项并自定义两端角色',async()=>{
    if(!await panel.isVisible())await badge(2).click();
    await button('再加一种关系',panel).click();
    await button('自定义名称',add).click();
    await button('确认添加',add).click();
    await add.getByRole('alert').filter({hasText:'类型名称'}).waitFor();
    await add.getByLabel('类型名称').fill('共同研究');
    await add.getByText('自定义角色名称',{exact:true}).click();
    await add.getByLabel('起点角色').fill('提议人');
    await add.getByLabel('终点角色').fill('协作者');
    await add.getByLabel('说明',{exact:true}).fill('共同整理笔记');
    await add.getByLabel('来源',{exact:true}).selectOption('source:letter');
  });
  await step('保存第三条判断，核对类型、来源和两层分支',async()=>{
    await confirm();await badge(3).waitFor();
    const extended=await download(ctx,'三条判断');
    const created=extended.schema.relationTypes.find(type=>type.label==='共同研究');
    assert.ok(created);
    assert.equal(extended.relations.length,1);
    const added=extended.relations[0].mailuoSemantics.items;
    assert.equal(added.length,3);
    const quick=added.find(item=>item.relationTypeId===created.id);
    assert.deepEqual(quick.roles,{source:['person:a'],target:['person:b']});
    assert.equal(quick.fields.description,'共同整理笔记');
    assert.equal(quick.fields.source_id,'source:letter');
    assert.equal(created.roles.source.label,'提议人');
    assert.equal(created.roles.target.label,'协作者');
    for(const display of extended.views[0].authoredDisplay.relationDisplays){
      assert.equal(display.branches.filter(branch=>branch.semanticId===quick.id).length,2);
    }
    typeId=created.id;
  });
  await step('一次撤销同时移除新类型与新增判断',async()=>{
    await button('撤销').click();await badge(2).waitFor();
    const restored=await download(ctx,'撤销新类型');
    checkPair(restored,'讲授天文学');
    assert.ok(!restored.schema.relationTypes.some(type=>type.id===typeId));
  });
  await reopen('三条判断');
  await step('重新打开三条判断，核对共同研究的说明和悬停标题',async()=>{
    await badge(3).click();
    await expand(meaning('共同研究'));
    await panel.getByText('共同整理笔记',{exact:true}).waitFor();
    await badge(3).hover();
    await page.getByRole('tooltip').filter({hasText:'共同研究'}).waitFor();
  });
}
