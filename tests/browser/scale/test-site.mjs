import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

// Synchronous history validation must not block the driver that sends
// the next keystroke. Only the browser waits for project HTTP responses.
export async function startTestSite(checkout){
  const root=await mkdtemp(join(tmpdir(),'mailuo-scale-'));
  let worker;
  async function close(){
    await worker?.terminate();
    await rm(root,{recursive:true,force:true});
  }
  try{
    worker=new Worker(new URL(import.meta.url),{workerData:{scaleSite:true,checkout:resolve(checkout),root}});
    const [url]=await once(worker,'message');
    return {url,close};
  }catch(error){
    await close();
    throw error;
  }
}

if(!isMainThread&&workerData?.scaleSite){
  const {checkout,root}=workerData;
  const {createProjectServer}=await import(pathToFileURL(resolve(checkout,'tools/local-project-server.mjs')));
  const site=resolve(checkout,'apps/web-react/dist');
  const server=await createProjectServer({root,site,token:randomUUID()});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  parentPort.postMessage('http://127.0.0.1:'+server.address().port);
}
