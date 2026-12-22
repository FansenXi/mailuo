import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),ts=require('typescript');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const ui=path.join(root,'apps/web-react/src');
const banned=new Set(['BrowserProjectBinding','createBrowserWorkspaceHistoryStore','createWorkspaceHistoryApi',
  'saveWorkspaceCache','saveLocal','publishWorkspaceHistoryCache','executeGraphBatch','updateView',
  'createImportedProjectCache','createWorkspaceCache','prepareProjectOpenCache','restoreLocalSnapshot',
  'previewLocalSnapshotRestore','createLocalSnapshot']);
const files=[];
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else if(p.endsWith('.tsx')||p.endsWith('.ts'))files.push(p);}}
walk(ui);
const dialogs=path.join(ui,'workbench/project/ProjectDialogs.tsx');
let fileControls=0,projectDialogs=0;
const historyOwners=new Map(['edit','activateHistory'].map(method=>[method,new Set()]));
for(const file of files){
  const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  function visit(node){
    if(ts.isJsxSelfClosingElement(node)&&node.tagName.getText(source)==='ProjectDialogs'){
      assert.equal(file,path.join(ui,'workbench','Workbench.tsx'),'Only the workbench mounts project dialogs');
      projectDialogs++;
    }
    if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&node.tagName.getText(source)==='ProjectFileControls'){
      const props=node.attributes.properties;
      const services=props.filter(p=>ts.isJsxAttribute(p)&&p.name.getText(source)==='service');
      assert.equal(services.length,1,'ProjectFileControls must receive the application service exactly once');
      const value=services[0].initializer;
      assert.ok(value&&ts.isJsxExpression(value)&&value.expression&&ts.isIdentifier(value.expression)&&
        value.expression.text==='projectService','File controls must use projectService');
      assert.ok(!props.slice(props.indexOf(services[0])+1).some(ts.isJsxSpreadAttribute),'A spread must not override the service');
      assert.equal(file,dialogs,'Only project dialogs may bind the project file controls');
      fileControls++;
    }
    if(ts.isImportSpecifier(node)&&banned.has((node.propertyName??node.name).text))throw Error(`${file}: forbidden UI import ${(node.propertyName??node.name).text}`);
    if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)){
      const access=node.expression,owner=access.expression;
      if(['service','projectService'].includes(owner.getText(source)))historyOwners.get(access.name.text)?.add(file);
      if(['transact','undo','redo'].includes(access.name.text)&&ts.isPropertyAccessExpression(owner)&&['editor','viewEditor'].includes(owner.name.text))
        throw Error(`${file}: UI calls active editor mutator ${access.getText(source)}`);
    }
    ts.forEachChild(node,visit);
  }
  visit(source);
}
const controls=fs.readFileSync(path.join(ui,'ProjectFileControls.tsx'),'utf8');
const component=ts.createSourceFile('controls.tsx',controls,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),calls=new Set();
function collect(node){if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.expression.getText(component)==='service')calls.add(node.expression.name.text);ts.forEachChild(node,collect);}
collect(component);
for(const method of ['open','save','download','downloadBackup'])assert.ok(calls.has(method),`file controls must call service.${method}`);
assert.equal(fileControls,1,'File controls need one binding');
assert.equal(projectDialogs,1,'App must mount project dialogs once');
for(const [method,owners] of historyOwners)
  assert.deepEqual([...owners],[path.join(ui,'useWorkspaceHistory.ts')],method+' must be owned by the workspace history controller');
const source=fs.readFileSync(path.join(ui,'project-service.ts'),'utf8');
for(const field of ['remote','fileGeneration','mutation'])assert.match(source,new RegExp(`#${field}\\b`));
assert.ok(!/\b(stage|replaceWorkspace)\s*\(/.test(source.replace(/file\.stage\(/g,'')),'service must not expose snapshot staging');
assert.match(source,/async download\(choice:ProjectChoice,filename:string\)/);
assert.match(source,/async downloadBackup\(filename:string\)/);
assert.match(source,/async restoreCheckpoint\(preview:ProjectCheckpointPreview\)/);
assert.match(source,/checkpoint-restore/);
assert.doesNotMatch(source,/#backup\b/,'Backups must not be shared by different source files');
assert.match(source,/type SourceBinding\s*=\s*\{[^}]*\bbackup\?:string/);
assert.match(source,/#remote\?\.file\?\.backup/);
assert.match(source,/readProjectBackup\(/);
assert.ok(!/\bdownloadNew\b|\bdownloadRecovery\b/.test(source),'service must not keep retired recovery download paths');
console.log(`PASS UI write boundary: ${files.length} UI modules, project file and history calls, private service ownership`);
