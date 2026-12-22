// Serve a development build via MAILUO_SERVICE_SITE. Never send a report externally.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function run({page, step, button, openProject, dir}) {
  await openProject('demo');
  const panel = page.getByRole('complementary', {name: '画布诊断'});
  const contents = page.getByRole('region', {name: '「通信」的节点和关系'});
  const reproduction = '展开通信图层，选择叶宁。';
  async function save(label, name) {
    const [download] = await Promise.all([page.waitForEvent('download'), button(label, panel).click()]);
    const file = join(dir, name);
    await download.saveAs(file);
    return readFile(file);
  }
  await step('打开开发诊断，选中叶宁在通信层的显示', async () => {
    await button('诊断模式').click();
    await panel.getByText('选择画布上的节点或关系线。').waitFor();
    await button('展开「通信」的内容').click();
    await button('叶宁', contents).click();
    await panel.getByText('person:a', {exact: true}).waitFor();
  });
  await step('记录复现步骤，核对下载的视图、坐标、相机和来源', async () => {
    await panel.getByRole('combobox').selectOption({label: '布局或跨层位置'});
    await panel.getByLabel('观察到的现象', {exact: true}).fill('左侧的节点靠近连线。');
    await panel.getByLabel('复现操作', {exact: true}).fill(reproduction);
    const payload = JSON.parse(await save('下载诊断 JSON', 'report.json'));
    assert.equal(payload.recordId, 'person:a');
    assert.equal(payload.nodeDisplayId, 'node:a:letters');
    assert.equal(payload.viewId, 'view:layers');
    assert.equal(payload.layout.layer, '通信');
    assert.deepEqual(payload.layout.position, {x: 10, y: 20});
    assert.equal(payload.renderer, '3d');
    assert.equal(payload.reproduction, reproduction);
    assert.ok(Number.isFinite(payload.zoom) && payload.zoom > 0);
    assert.ok(payload.camera);
    assert.deepEqual(
      payload.relations.map((item) => item.sourceIds),
      [['source:letter']],
    );
  });
  await step('下载实际画布，检查 PNG 不是空白图', async () => {
    const bytes = await save('下载画布截图', 'canvas.png');
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok(
      await page.evaluate(async (encoded) => {
        const frame = new Image();
        frame.src = 'data:image/png;base64,' + encoded;
        await frame.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 90;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(frame, 0, 0, 160, 90);
        const {data} = ctx.getImageData(0, 0, 160, 90);
        return new Set(Array.from({length: data.length / 4}, (_, i) => data[i * 4])).size > 4;
      }, bytes.toString('base64')),
      'capture contains actual scene pixels',
    );
  });
  await step('拦截并核对问题草稿地址和复现步骤', async () => {
    await page.evaluate(() => {
      window.open = (url) => {
        window.__inspectDraft = url;
        return null;
      };
    });
    await button('打开 GitHub 草稿', panel).click();
    const url = new URL(await page.evaluate(() => window.__inspectDraft));
    assert.equal(url.origin, 'https://github.com');
    assert.equal(url.pathname, '/FansenXi/mailuo/issues/new');
    assert.ok(url.searchParams.get('body').includes(reproduction));
  });
}
