import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function run({page,step,button,dir,width,height}){
  const dialog=page.getByRole('dialog');
  const preview=page.frameLocator('iframe[title="离线阅读页"]');
  const stage=preview.getByRole('region',{name:'关系图'});
  const panel=preview.getByRole('complementary',{name:'阅读详情'});
  const title='光学 </script><img src=x> & 答辩';
  await step('打开分层示例，从项目文件进入分享',async()=>{
    await page.getByRole('combobox',{name:'打开示例副本'}).selectOption('0');
    await button('进入编辑').waitFor({timeout:30000});
    await button('项目文件').click();
    await button('分享交互图').click();
    await dialog.getByLabel('标题').fill(title);
    assert.equal(await dialog.getByRole('checkbox',{name:'笔记'}).isChecked(),false);
    assert.equal(await dialog.getByRole('checkbox',{name:'记录说明'}).isChecked(),false);
  });
  await step('公开两个下层，在开卷排除引力节点',async()=>{
    for(const name of [/分享图层「白光与颜色/,/分享图层「光学讨论/])await dialog.getByRole('checkbox',{name}).check();
    await dialog.getByText('选择节点',{exact:true}).first().click();
    await dialog.getByRole('checkbox',{name:'用引力解释天体运动'}).uncheck();
  });
  await step('预览所选内容，核对被排除节点',async()=>{
    await button('预览分享',dialog).click();
    await button('白光由不同色光组成',stage).waitFor();
    assert.equal(await button('用引力解释天体运动',stage).count(),0);
    assert.equal(await preview.locator('img').count(),0);
    assert.equal(await preview.locator('#title').textContent(),title);
  });
  await step('由白光进入实验层，再沿讨论进入答复层',async()=>{
    await button('白光由不同色光组成',stage).click();
    await panel.getByRole('button',{name:/↓ 白光与颜色/}).click();
    await button('光学主张如何经受质疑',stage).click();
    await panel.getByRole('button',{name:/↓ 光学讨论/}).click();
    await button('牛顿答帕尔迪斯',stage).click();
    await panel.getByRole('heading',{name:'牛顿答帕尔迪斯'}).waitFor();
  });
  await step('沿来路返回、跨层搜索，在下载前返回修改范围',async()=>{
    await button('← 返回',preview).click();
    await button('← 返回',preview).click();
    await panel.getByRole('button',{name:/↓ 光学讨论/}).waitFor();
    await preview.getByLabel('搜索节点').fill('回归');
    await panel.getByRole('button',{name:/预言彗星/}).click();
    await panel.getByRole('heading',{name:'预言彗星再次回归'}).waitFor();
    await button('修改范围',dialog).click();
    await dialog.getByLabel('标题').fill('牛顿的光学实验与争论');
    await dialog.getByRole('checkbox',{name:'记录说明'}).check();
    await button('预览分享',dialog).click();
    await button('白光由不同色光组成',stage).waitFor();
  });
  await step('下载同一份预览，断网并在独立浏览器上下文核读',async()=>{
    const [download]=await Promise.all([page.waitForEvent('download'),button('下载 HTML',dialog).click()]);
    const path=join(dir,'offline.html');
    await download.saveAs(path);
    const html=await readFile(path,'utf8');
    assert.equal(html,await page.locator('iframe[title="离线阅读页"]').getAttribute('srcdoc'));
    assert.doesNotMatch(html,/r:optreply|guide:light|用引力解释天体运动|mailuo-project|<img src=x>/);
    const other=await page.context().browser().newContext({offline:true,viewport:{width,height}});
    try{
      const p=await other.newPage(),requests=[],errors=[];
      p.on('request',req=>requests.push(req.url()));
      p.on('pageerror',e=>errors.push(e.message));
      await p.setContent(html);
      const data=JSON.parse(await p.locator('#data').textContent());
      assert.equal(data.layers.length,3);
      assert.equal(data.layers.flatMap(l=>l.nodes).length,15);
      assert.ok(data.layers[0].nodes.some(n=>n.body));
      assert.ok(data.layers.every(l=>l.nodes.every(n=>!('note' in n))));
      assert.equal(data.layers[0].links.length,2);
      await button('白光由不同色光组成',p.locator('#stage')).click();
      await p.locator('#panel').getByRole('button',{name:/↓ 白光与颜色/}).click();
      await p.locator('#panel p').first().waitFor();
      const overlap=await p.locator('#scene').evaluate(el=>{
        const rect=node=>node.getBoundingClientRect();
        const cards=[...el.querySelectorAll('.node')].map(rect);
        return [...el.querySelectorAll('.link')].map(rect).some(l=>cards.some(n=>
          l.x<n.right&&l.right>n.x&&l.y<n.bottom&&l.bottom>n.y));
      });
      assert.equal(overlap,false);
      await p.screenshot({path:join(dir,'offline.png')});
      assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    }finally{await other.close();}
  });
  await step('回到首页，分享书页案例的两层',async()=>{
    await button('关闭分享').click();
    await button('返回工作区首页').click();
    const leave=button('返回首页');
    await leave.or(button('新建项目')).first().waitFor();
    if(await leave.isVisible())await leave.click();
    await page.getByRole('combobox',{name:'打开示例副本'}).selectOption('2');
    await page.locator('canvas:visible').first().waitFor();
    await button('项目文件').click();await button('分享交互图').click();
    if(await button('全选',dialog).isVisible())await button('全选',dialog).click();
    await button('预览分享',dialog).click();
    await button('克虏伯公司',stage).click();
    await panel.getByRole('heading',{name:/授予总代理权/}).waitFor();
  });
  await step('沿跨层关系跳到指定的满德商行，返回后排除目标层',async()=>{
    await panel.getByRole('button',{name:/满德商行 ↗ 仿制与交流/}).click();
    await panel.getByRole('heading',{name:'满德商行',exact:true}).waitFor();
    assert.equal(await preview.getByLabel('切换图层').inputValue(),'1');
    await button('← 返回',preview).click();
    assert.equal(await preview.getByLabel('切换图层').inputValue(),'0');
    await button('修改范围').click();
    await dialog.getByRole('checkbox',{name:/分享图层「仿制与交流/}).uncheck();
    await button('预览分享').click();
    await button('克虏伯公司',stage).click();
    assert.doesNotMatch(await preview.locator('#data').textContent(),/授予总代理权|仿制与交流/);
    assert.equal(await button('满德商行',stage).count(),1);
  });
}
