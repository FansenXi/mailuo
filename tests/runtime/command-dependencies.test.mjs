import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import ts from 'typescript';

test('command implementations form an acyclic graph below the public API',()=>{
  // Only emitted imports matter here. Type-only references cannot induce
  // partial module initialization or execute code in the wrong order.
  const root=fileURLToPath(new URL('../../dist/workspace-commands/src/',import.meta.url));
  const imports=new Map();
  for(const name of readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.js'))){
    const path=join(root,name);
    const file=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest);
    const dependencies=[];
    for(const statement of file.statements){
      if(!ts.isImportDeclaration(statement)&&!ts.isExportDeclaration(statement))continue;
      const specifier=statement.moduleSpecifier?.text;
      if(!specifier?.startsWith('.'))continue;
      const target=relative(root,resolve(dirname(path),specifier));
      if(target.startsWith('..'))continue;
      assert.notEqual(target,'index.js',name+' must import the owner of a command directly');
      dependencies.push(target);
    }
    imports.set(name,dependencies);
  }
  assert.ok(imports.has('index.js'));
  const visited=new Set(),stack=new Set();
  function visit(name){
    if(visited.has(name))return;
    assert.ok(!stack.has(name),[...stack,name].join(' → '));
    stack.add(name);
    for(const dep of imports.get(name))visit(dep);
    stack.delete(name);
    visited.add(name);
  }
  for(const name of imports.keys())visit(name);
});
