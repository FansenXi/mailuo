import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const root=fileURLToPath(new URL('../../',import.meta.url));
const web=join(root,'apps/web-react'),src=join(web,'src');
function sources(dir){
  return readdirSync(dir,{recursive:true})
    .filter(name=>/\.(?:[cm]?js|tsx?)$/.test(name)&&!name.endsWith('.d.ts'))
    .map(name=>join(dir,name));
}

// Resolve browser imports inside page.evaluate as well as static and type-only imports.
// Resolve dist back to its source so a stale local build cannot hide a deleted module.
function resolveLocal(file,spec){
  spec=spec.split(/[?#]/,1)[0];
  const path=spec.startsWith('/src/')?join(web,spec):resolve(dirname(file),spec);
  const base=path.startsWith(join(root,'dist')+sep)
    ? join(root,'packages',relative(join(root,'dist'),path)).replace(/\.js$/,'.ts') : path;
  const stem=base.replace(/\.js$/,'');
  return [base,stem+'.ts',stem+'.tsx',join(stem,'index.ts'),join(stem,'index.tsx')].find(existsSync);
}
function imports(file){
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest);
  const paths=[];
  function inspect(node){
    const spec=ts.isImportDeclaration(node)||ts.isExportDeclaration(node)?node.moduleSpecifier:
      ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||node.expression.text==='require')?
        node.arguments[0]:
      ts.isNewExpression(node)&&node.expression.text==='URL'&&node.arguments?.length===2&&
        node.arguments[1].getText(source)==='import.meta.url'?node.arguments[0]:undefined;
    if(spec&&ts.isStringLiteralLike(spec))paths.push(spec.text);
    ts.forEachChild(node,inspect);
  }
  inspect(source);
  return paths;
}

test('local imports in browser scenarios and test harnesses still resolve',()=>{
  const missing=[];
  for(const file of sources(join(root,'tests'))){
    for(const spec of imports(file)){
      if((spec.startsWith('.')||spec.startsWith('/src/'))&&!resolveLocal(file,spec))
        missing.push(relative(root,file)+' → '+spec);
    }
  }
  assert.deepEqual(missing,[]);
});

test('the editor and its worker reach every UI source module and declared runtime dependency',()=>{
  const pending=[join(src,'main.tsx')],seen=new Set(),uses=new Set();
  while(pending.length){
    const file=pending.pop();
    if(seen.has(file)||!/[.](?:tsx?|js)$/.test(file))continue;
    seen.add(file);
    for(const spec of imports(file)){
      if(spec.startsWith('.')){
        const path=resolveLocal(file,spec);
        if(path)pending.push(path);
      }else{
        uses.add(spec.split('/').slice(0,spec.startsWith('@')?2:1).join('/'));
      }
    }
  }
  const {dependencies}=JSON.parse(readFileSync(join(web,'package.json'),'utf8'));
  assert.deepEqual(sources(src).filter(file=>!seen.has(file)).map(file=>relative(src,file)),[]);
  assert.deepEqual(Object.keys(dependencies).filter(name=>!uses.has(name)),[]);
});
