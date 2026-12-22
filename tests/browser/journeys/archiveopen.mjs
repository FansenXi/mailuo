import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decodeZipBytes,encodeZipBytes} from '../../../dist/archive-engine/src/index.js';
import {decodeProject} from '../../../dist/project-files/src/index.js';
import {download} from '../authoring/files.mjs';

export async function run(ctx){
  const {page,step,button,openProject}=ctx;
  const original=await readFile(new URL('../../fixtures/projects/semantic-demo.mlproj',import.meta.url));
  const entries=decodeZipBytes(original);
  const name=[...entries.keys()].find(path=>path.endsWith('workspace.json'));
  assert.ok(name);
  // Keep the ZIP valid but break the manifest digest of the workspace.
  const body=entries.get(name);
  entries.set(name,Buffer.concat([body,Buffer.from(' ')]));
  const mismatched=Buffer.from(encodeZipBytes(entries));
  const home=page.url();
  const recent=page.getByRole('link',{name:/^打开项目/});
  for(const [label,buffer] of [['截断的项目',original.subarray(0,128)],['校验不符的项目',mismatched]]){
    await step('打开'+label+'，不建立半成品会话',async()=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),button('打开项目').click()]);
      await picker.setFiles({name:label+'.mlproj',mimeType:'application/zip',buffer});
      await page.getByRole('alert').filter({hasText:'无法打开项目'}).waitFor();
      assert.equal(page.url(),home);
      assert.equal(await recent.count(),0);
      assert.ok(await button('打开项目').isEnabled());
    });
  }
  await openProject('demo');
  await step('从同一首页重试完整项目，核对全部工作区内容',async()=>{
    assert.deepEqual(await download(ctx,'完整项目'),(await decodeProject(original)).workspace);
  });
}
