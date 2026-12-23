// Separate runs only. GC and reading PSS can both interfere with frame timing.
import {readFile} from 'node:fs/promises';

// Sum the processes attributed to this browser by CDP. Short-lived
// processes can exit between the process list and the sample.
async function browserPss(host) {
  if (process.platform !== 'linux') return null;
  const {processInfo} = await host.send('SystemInfo.getProcessInfo');
  let bytes = 0, count = 0;
  for (const {id} of processInfo) {
    try {
      const memory = await readFile('/proc/' + id + '/smaps_rollup', 'utf8');
      const match = memory.match(/^Pss:\s+(\d+)/m);
      if (!match) return null;
      bytes += Number(match[1]) * 1024;
      count++;
    } catch (error) {
      if (!['ENOENT', 'ESRCH'].includes(error.code)) throw error;
    }
  }
  return count ? {bytes, count, listed:processInfo.length} : null;
}

export async function observeMemory(browser, page, report) {
  const host = await browser.newBrowserCDPSession();
  const renderer = await page.context().newCDPSession(page);
  report.memory = [];
  return async name => {
    if (!['open','rename3','redo','node2','link','firstNode'].includes(name)) return;
    const before = await renderer.send('Runtime.getHeapUsage');
    const pss = await browserPss(host);
    await renderer.send('HeapProfiler.collectGarbage');
    const live = await renderer.send('Runtime.getHeapUsage');
    const dom = await renderer.send('Memory.getDOMCounters');
    report.memory.push({name, before, live, dom, pss});
  };
}
