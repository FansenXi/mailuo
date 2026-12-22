import assert from 'node:assert/strict';
import {checkDiagnostics} from './diagnostics.mjs';

export const product=true;
export const run=ctx=>checkDiagnostics(ctx,async({step,trigger,page,panel,button})=>{
  await step('正式版忽略调试参数，保留画布诊断和正常阅读',async()=>{
    await trigger.click();
    await panel.waitFor();
    assert.equal(await button('调试',panel).count(),0);
    assert.equal(await button('诊断模式').count(),0);
    assert.equal(await page.getByLabel('三维调试面板').count(),0);
    assert.equal(await button('模拟 WebGL 上下文丢失').count(),0);
    assert.equal(await page.evaluate(()=>'__spatialDebug' in window),false);
    await button('关闭画布诊断').click();
    await button('俯视').click();
    await button('逐层展开').click();
  });
});
