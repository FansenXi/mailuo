import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['apps/web-react/src/workbench/relations/createChoicePrompt.ts'],
  bundle:true,platform:'node',format:'esm',write:false});
const {createChoicePrompt}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('a semantic dialog owns its matching appearances without copying entire views',async t=>{
  const {views:[view]}=JSON.parse(await readFile(new URL('../fixtures/context-restore-refresh-v3.json',import.meta.url),'utf8'));
  const second=structuredClone(view);
  second.id='second';
  const other=structuredClone(view);
  other.id='other';
  other.authoredDisplay.relationDisplays[0].relationId='other';
  const viewEditors=[view,second,other,{id:'no-display'}].map(view=>({view}));
  const {relationLocations}=createChoicePrompt({session:{ws:{viewEditors}},drafts:{},layers:{},relations:{},tools:{},history:{},views:{}});
  const cloned=t.mock.method(globalThis,'structuredClone');
  assert.deepEqual(relationLocations('unknown'),[]);
  const locations=relationLocations('r1');
  assert.deepEqual(locations.map(row=>row.viewId),[view.id,second.id]);
  assert.notEqual(locations[0].name,locations[1].name);
  const display=view.authoredDisplay.relationDisplays[0];
  assert.deepEqual(locations[0].display,display);
  locations[0].display.branches[0].nodeDisplayId='local-only';
  assert.equal(display.branches[0].nodeDisplayId,'display1');
  assert.equal(locations[1].display.branches[0].nodeDisplayId,'display1');
  for(const {arguments:[arg]} of cloned.mock.calls){
    assert.ok(!viewEditors.some(({view})=>view.authoredDisplay===arg));
  }
});
