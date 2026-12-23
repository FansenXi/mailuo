// One algorithm serves both synchronous readers and interactive publication.
// A step only marks a safe pause. The caller owns time, scheduling and cancellation.
export type Work<T> = Generator<void,T,void>;
export type Checkpoint = () => Promise<void> | undefined;

export function finish<T>(work:Work<T>):T {
  let step=work.next();
  while(!step.done)step=work.next();
  return step.value;
}

export async function resume<T>(work:Work<T>,checkpoint:Checkpoint):Promise<T> {
  for(;;){
    const step=work.next();
    if(step.done)return step.value;
    const wait=checkpoint();
    if(wait)await wait;
  }
}
