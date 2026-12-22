import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {dirname, join, normalize, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const ui = fileURLToPath(new URL('../../apps/web-react/src/', import.meta.url));
const paths = ['App.tsx', 'AuthoredLayerEditor.tsx', 'project-service.ts', 'project-client.ts',
  ...readdirSync(ui).filter(file => /^project-edit-.*\.ts$/.test(file))];
for (const dir of ['workbench', 'spatial/interaction']) {
  paths.push(...readdirSync(join(ui,dir), {recursive:true})
    .filter(file => /\.tsx?$/.test(file)).map(file => join(dir, file)));
}

const files = new Map(paths.map(file => [file,
  ts.createSourceFile(file, readFileSync(resolve(ui,file), 'utf8'), ts.ScriptTarget.Latest, true)]));

function localDependencies(file, source) {
  const deps = [];
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const spec = statement.moduleSpecifier?.text;
    if (!spec?.startsWith('.')) continue;
    const id = normalize(join(dirname(file), spec)).replace(/\.[jt]sx?$/, '');
    const target = [id+'.ts', id+'.tsx', join(id, 'index.ts'), join(id, 'index.tsx')].find(path => files.has(path));
    if (target) deps.push(target);
  }
  return deps;
}

test('workbench, project edits and spatial features form an acyclic graph, including type dependencies', () => {
  const checked = new Set();
  function visit(file, stack) {
    if (checked.has(file)) return;
    assert.ok(!stack.includes(file), 'Circular dependency: '+[...stack,file].join(' -> '));
    for (const target of localDependencies(file,files.get(file))) visit(target, [...stack,file]);
    checked.add(file);
  }
  for (const file of files.keys()) visit(file, []);
});

test('the composition root mounts features without local editor state or project connections', () => {
  const owners = [];
  for (const [file, source] of files) {
    function inspect(node) {
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'ProjectService') owners.push(file);
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText(source).split('.').at(-1);
        if (file === 'App.tsx' || file === join('workbench','Workbench.tsx')) {
          assert.ok(!['useState','useRef','useReducer','useEffect','useLayoutEffect'].includes(name),
            'Move '+name+' to the feature owning its lifetime');
        }
        if (/^use[A-Z]/.test(name)) {
          const owner = ts.findAncestor(node,ts.isFunctionLike);
          if (owner && ts.isFunctionDeclaration(owner))
            assert.match(owner.name?.text ?? '', /^(use[A-Z]|[A-Z])/, file+' has a hook in '+owner.name?.text);
        }
      }
      ts.forEachChild(node, inspect);
    }
    inspect(source);
  }
  assert.deepEqual(owners,[join('workbench','project','useHistory.ts')]);
});
