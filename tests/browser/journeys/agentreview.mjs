import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {download,settle} from '../authoring/files.mjs';

export async function run(ctx){
  const {page,step,button,serviceEnv}=ctx;
  const client=new Client({name:'mailuo-review-test',version:'1.0.0'});
  await client.connect(new StdioClientTransport({command:process.execPath,args:['tools/project-client/mcp.mjs'],env:serviceEnv}));
  const call=(method,args)=>client.callTool({name:'project_'+method,arguments:args});
  const invoke=async(method,args)=>{
    const result=await call(method,args);
    assert.ok(!result.isError,JSON.stringify(result.content));
    return JSON.parse(result.content[0].text);
  };
  const title='整理口述史访谈',body='采访日期待核实',review=page.getByRole('dialog',{name:title});
  const prompt=button('审阅 Agent 提案');
  let before,actor,request,after;
  const propose=()=>invoke('change_preview',{...request,reviewTitle:title});
  try{
    await step('作者建图，Agent 通过 MCP 连接同一工作会话',async()=>{
      await button('新建项目').click();await button('新建节点').click();
      const field=page.getByLabel('名称',{exact:true});await field.fill('采访对象');await field.press('Enter');
      await button('关闭编辑面板').click();await settle(page);
      before=await download(ctx,'作者原稿');
      const [{sessionId}]=await invoke('list',{});
      actor={sessionId,clientId:(await invoke('connect',{sessionId})).clientId};
      const {workspace,revision}=await invoke('snapshot',actor);
      const view=workspace.views[0],r=workspace.records[0];
      request={...actor,expectedRevision:revision,requestId:randomUUID(),operations:[
        {type:'source.create',id:'source:oral',title:'访谈录音',locator:'archive_id',location:'A-23'},
        {type:'record.create',id:'record:guest',typeId:r.typeId,fields:{name:'受访者甲'},
          fieldSources:[{fieldId:'name',sourceIds:['source:oral']}]},
        {type:'node-display.add',id:'node:guest',recordId:'record:guest',viewId:view.id,layerId:view.authoredDisplay.layers[0].id},
        {type:'record.fields.set',recordId:r.id,fields:{name:'访谈提纲'}},
        {type:'record.note.set',recordId:r.id,note:body}
      ]};
    });
    await step('提案不改原稿，提交方不能自行确认同一提案',async()=>{
      const proposed=await propose();
      assert.equal(proposed.status,'awaiting-review');
      assert.ok((await call('change_commit',{...actor,expectedRevision:request.expectedRevision,
        requestId:request.requestId,previewId:proposed.previewId})).isError);
      await prompt.click();await review.waitFor();
      await review.getByText(body,{exact:true}).waitFor();
      await review.getByText(/采访对象 → 访谈提纲/).waitFor();
      // Keyboard history belongs to the foreground dialog while it is open.
      await page.keyboard.press('Control+z');await settle(page);
      assert.ok(await review.isVisible(),'审阅期间撤销快捷键不应改动原稿');
      assert.deepEqual((await invoke('snapshot',actor)).workspace,before);
    });
    await step('拒绝后无写入，也无残留提案',async()=>{
      await button('拒绝',review).click();
      await prompt.waitFor({state:'hidden'});
      assert.deepEqual(await download(ctx,'拒绝后'),before);
    });
    await step('再次提案，用户在编辑器中接受',async()=>{
      request.requestId=randomUUID();await propose();await prompt.click();await review.waitFor();
      await button('接受全部修改',review).click();await review.waitFor({state:'hidden'});await settle(page);
      after=await download(ctx,'接受后');
      assert.equal(after.records.length,2);
      assert.equal(after.records.find(r=>r.id===before.records[0].id).fields.name,'访谈提纲');
      assert.equal(after.records.find(r=>r.id==='record:guest').mailuoFieldSources.fields[0].sourceIds[0],'source:oral');
      assert.equal(after.records.find(r=>r.id===before.records[0].id).mailuoNote,body);
      assert.equal(after.views[0].authoredDisplay.nodeDisplays.length,2);
      assert.equal(after.sources[0].title,'访谈录音');
    });
    await step('整批撤销，作者和 Agent 看到同一份原稿',async()=>{
      await button('撤销').click();await settle(page);
      assert.deepEqual((await invoke('snapshot',actor)).workspace,before);
      assert.deepEqual(await download(ctx,'撤销后'),before);
    });
    await step('本地修改使过时提案失效',async()=>{
      request.requestId=randomUUID();request.expectedRevision=(await invoke('snapshot',actor)).revision;
      await propose();await prompt.waitFor();
      await button('重做').click();await settle(page);
      await prompt.waitFor({state:'hidden'});
      assert.deepEqual(await download(ctx,'重做'),after);
    });
  }finally{await client.close();}
}
