// Run after build:acceptance, with a new evidence directory and optional group name.
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const original=['extend','reading','explore','create','semantics'];
const followup=['roles','inspect','compare','temporary','copy'];
const reading=['readingactions','editfocus','readingviews','panorama','alllayers','focus','diagnostics','properties','fulltext'];
const linked=['pyramid','pyramidwheel','pyramidedit','pyramidviews','pyramidcurve','space','spacewheel','linked','investigate','lookuphistory','observations','inspections'];
// Keep one list of user journeys for the local command and the CI matrix.
// Each run starts a fresh service and browser and leaves its own evidence.
const suites = new Map([
  ['continuity', [
    'archiveopen', 'sessionupdates', 'writeback', 'writefailures', 'writeconflict',
    'historydepth', 'snapshots', 'contextrestore', 'viewcycle', 'layoutreview', 'solvertransfer',
  ]],
  ['authoring', [
    'canvaskeys', 'searchtitles', 'searchscope', 'styleroundtrip', 'importdata',
    'branchpartial', 'fusionchoices', 'roleallocation', 'removal', 'quickdirection', 'layerreuse',
  ]],
  ['sources', [
    'recordcitation', 'quoteplaces', 'sourcepriority', 'sourcepages', 'pinrestore', 'semanticroundtrip', 'semanticcreation',
  ]],
  ['projects', [
    'outlinereuse', 'agentreview', 'readingexport', 'projectnaming', 'firstopen', 'productdiagnostics', 'diagnostics',
    'projectexit', 'chapterscope', 'displaycompat', 'outlineappend',
  ]],
  ['recovery', [
    'topicreplay', 'topicstale', 'topicremoved', 'topicguard', 'topiccontinue',
    'outlinereplay', 'immediaterecovery', 'pinreplay', 'sourcereplay',
    'writingreplay', 'visibilityreplay', 'fieldreject',
  ]],
  ['editing', [
    'fieldpreviewrace', 'fieldsequence', 'fieldenter', 'existingrecord',
    'fusioncycle', 'crossviewcut', 'layercycle', 'editactivity',
    'blankcanvas', 'semanticpending', 'linkpairs', 'positions',
  ]],
  ['space', [
    'pyramidwheel', 'spacewheel', 'pyramidedit', 'opticalreading', 'sharedmarksmove',
    'camerareturn', 'selectdrag', 'readfocusreturn', 'directselect', 'linkstability', 'stablescene',
  ]],
]);
const narrow = new Set(['outlinereuse', 'agentreview', 'readingexport']);

// The exploratory collections still run at both widths. The release checks
// pick one width per case and use the same process and evidence handling.
const collections=new Map([['linked',linked],['reading',reading],['followup',followup],['original',original]]);
const args=process.argv.slice(2);
const regression=args[0]==='--regression';
if(regression)args.shift();
const [output,...requested]=args;
if(!output)throw Error('Specify a new evidence directory');
const groups=regression?suites:collections;
const chosen=!requested.length||!regression&&requested[0]==='all'?[...groups.keys()]:requested;
if(chosen.some(key=>!groups.has(key)))throw Error('Unknown group. Choose '+[...groups.keys()].join(', '));
const names=[...new Set(chosen.flatMap(key=>groups.get(key)))];
const dir=resolve(output);
await mkdir(dir,{recursive:true});
const lanes=[1440,1024].map(width=>names.filter(name=>!regression||width===(narrow.has(name)?1024:1440))
  .map(name=>({name,width})));
for(const {name,width} of lanes.flat()){
  const path=join(dir,name+'-'+width);
  if(existsSync(path)||existsSync(path+'.log'))throw Error('Refusing to overwrite evidence in '+path);
}
const summary=join(dir,'runs.json');
if(existsSync(summary))throw Error('Refusing to overwrite evidence in '+dir);
const run=fileURLToPath(new URL('./run.mjs',import.meta.url));
const results=[];
async function runLane(cases){
  for(const {name,width} of cases){
    console.log('Running',name,width);
    const code=await new Promise((done,reject)=>{
      const proc=spawn(process.execPath,[run,name,dir,String(width)],{stdio:['ignore','pipe','pipe']});
      const chunks=[];
      for(const stream of [proc.stdout,proc.stderr])stream.on('data',chunk=>chunks.push(chunk));
      proc.once('error',reject);
      proc.once('close',code=>{
        const log=Buffer.concat(chunks);
        if(code!==0)process.stderr.write(log);
        writeFile(join(dir,name+'-'+width+'.log'),log,{flag:'wx'}).then(()=>done(code),reject);
      });
    });
    console.log(name,width,code===0?'passed':'failed');
    results.push({name,width,code});
  }
}
if(regression)await runLane(lanes.flat());
else await Promise.all(lanes.map(runLane));
await writeFile(summary,JSON.stringify(results,null,2),{flag:'wx'});
const failed=results.filter(test=>test.code!==0);
console.log('Browser journeys passed',results.length-failed.length,'of',results.length);
if(failed.length)process.exitCode=1;
