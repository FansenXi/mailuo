import type {DigestJob,DigestReply} from './workspace-digest';

type Pending={id:number;finish:(digest?:string)=>void};

// Session-local mirror. Its only authority is the identity of the immutable
// tree from which the worker was seeded. An interrupted chain falls back to
// hashing the renderer's own tree until the next complete snapshot.
export class WorkspaceDigestChannel {
  #port?:Worker;
  #base?:WeakRef<object>;
  #pending?:Pending;
  #sequence=0;
  open(base:object,text:string){
    this.close();
    // For small documents direct encoding costs less than a worker startup.
    if(text.length<256*1024||typeof Worker==='undefined'||!globalThis.crypto?.subtle)return;
    try{
      const port=this.#port=new Worker(new URL('./workspace-digest.worker.ts',import.meta.url),{type:'module'});
      port.onerror=port.onmessageerror=()=>{if(this.#port===port)this.close();};
      port.onmessage=({data}:MessageEvent<DigestReply>)=>{
        if(this.#port!==port)return;
        if(typeof data?.digest!=='string'||!/^[a-f0-9]{64}$/.test(data.digest)||data.id!==this.#pending?.id){
          this.close();return;
        }
        this.#pending.finish(data.digest);
      };
      return this.#run({id:++this.#sequence,text},base);
    }catch{this.close();}
  }

  advance(base:object,changes:unknown,next:object){
    if(!this.#port||this.#base?.deref()!==base||this.#pending)return;
    return this.#run({id:++this.#sequence,changes},next);
  }

  #run(job:DigestJob,next:object){
    this.#base=undefined;
    return new Promise<string|undefined>(resolve=>{
      const timeout=setTimeout(()=>this.close(),15000);
      this.#pending={id:job.id,finish:digest=>{
        clearTimeout(timeout);
        this.#pending=undefined;
        if(digest)this.#base=new WeakRef(next);
        resolve(digest);
      }};
      try{this.#port!.postMessage(job);}catch{this.close();}
    });
  }

  close(){
    this.#port?.terminate();
    this.#port=undefined;
    this.#pending?.finish();
    this.#base=undefined;
  }
}
