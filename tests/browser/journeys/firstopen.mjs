import assert from 'node:assert/strict';

export const product=true;

// A cache hit must not flash the loading screen. Conversely, a reader
// who opens a project before the module arrives must keep that action.
export async function run({page,button,step}){
  const editor=/\/assets\/Workbench-[^/]+[.]js$/;
  await step('首页已加载工作台，直接进入空项目',async()=>{
    await page.waitForFunction(()=>performance.getEntriesByType('resource')
      .some(e=>e.name.includes('/assets/Workbench-')&&e.responseEnd>0));
    await page.evaluate(()=>{
      window.intermediateScreens=[];
      const observer=new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes){
          if(node.matches?.('main[role=status]'))window.intermediateScreens.push(node.textContent);
          if(node.matches?.('.workbench'))observer.disconnect();
        }
      });
      observer.observe(document.body,{subtree:true,childList:true});
    });
    await button('新建项目').click();
    await button('新建节点').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.intermediateScreens),[]);
  });
  await step('慢速加载期间点击新建，工作台就绪后保留首次操作',async()=>{
    await button('返回工作区首页').click();
    await button('返回首页').click();
    await button('新建项目').waitFor();
    let release;
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route(editor,async route=>{await gate;await route.continue();});
    const requested=page.waitForRequest(editor);
    const commits=[];
    const track=request=>{
      if(request.method()==='POST'&&new URL(request.url()).pathname.endsWith('/sessions'))commits.push(request.url());
    };
    page.on('request',track);
    try{
      await Promise.all([requested,page.reload({waitUntil:'domcontentloaded'})]);
      await button('新建项目').click();
      await page.locator('main[role=status]',{hasText:'正在打开项目…'}).waitFor();
    }finally{release();}
    await button('新建节点').click();
    await page.getByLabel('名称',{exact:true}).fill('第一次记录');
    await button('创建节点').click();
    await page.getByRole('main').getByText('第一次记录',{exact:true}).first().waitFor();
    page.off('request',track);
    assert.equal(commits.length,1);
  });
}
