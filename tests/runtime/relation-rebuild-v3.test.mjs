import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {rebuildPortablePackRelations,decodeWorkspaceV3} from '../../dist/package-io/src/index.js';

const fixture=JSON.parse(await readFile(new URL('../fixtures/record-fusion-independent-v3.json',import.meta.url),'utf8'));
fixture.relations.push({id:'rel:pair-duplicate',typeId:'t:pair',schemaVersion:1,
 roles:{left:['b'],right:['a']},fields:{witness:'a'}});
const rebuilt=await rebuildPortablePackRelations(fixture,20261211);
assert.equal(rebuilt.formatVersion,'0.5.3');
assert.equal(rebuilt.relations.filter(relation=>['rel:pair','rel:pair-duplicate'].includes(relation.id)).length,1);
assert.ok(rebuilt.relations.some(relation=>relation.id==='rel:pair'));
assert.equal(rebuilt.relations.find(relation=>relation.id==='rel:pair').mailuoSemantics.items.length,2);
assert.equal(rebuilt.mailuoRelationFusion.seed,20261211);
const decoded=await decodeWorkspaceV3(JSON.stringify(rebuilt));
assert.equal(decoded.editor.snapshot.relations.size,3);
assert.equal(rebuilt.sourceVersions.length,fixture.sourceVersions.length);
console.log('PASS V3 workspace relation rebuild and full V3 decode validation');

// The same relation can also occur on a damaged legacy layer. Preserve
// those original bindings for repair without cloning them to new judgments.
const damaged=structuredClone(fixture);
const config=damaged.views[0].authoredDisplay;
const valid=config.relationDisplays.find(d=>d.id==='disp:pair');
for(const [suffix,target] of [['wrong-layer','db2'],['wrong-record','dc'],['missing','gone']]){
  const occurrence={...structuredClone(valid),id:'copy:'+suffix};
  occurrence.branches[1].nodeDisplayId=target;
  config.relationDisplays.push(occurrence);
}
const migrated=await rebuildPortablePackRelations(damaged,42);
const drawings=migrated.views[0].authoredDisplay.relationDisplays;
assert.equal(drawings.find(d=>d.id===valid.id).branches.length,4);
for(const prior of config.relationDisplays.filter(d=>d.id.startsWith('copy:'))){
  const result=drawings.find(d=>d.id===prior.id);
  assert.deepEqual(result.branches.map(({semanticId,...branch})=>branch),prior.branches);
  assert.ok(result.branches.every(branch=>branch.semanticId==='legacy-relation:rel:pair'));
}
assert.deepEqual(await rebuildPortablePackRelations(migrated,42),migrated);
