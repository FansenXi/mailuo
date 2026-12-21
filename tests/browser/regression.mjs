import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Keep one list of user journeys for the local command and the CI matrix.
// Each run starts a fresh service and browser and leaves its own evidence.
const suites = new Map([
  ['projects', [
    'outlinereuse', 'agentreview', 'readingexport', 'projectnaming',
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
    'pyramidwheel', 'pyramidedit', 'opticalreading', 'sharedmarksmove',
    'camerareturn', 'selectdrag', 'readfocusreturn', 'directselect', 'linkstability',
  ]],
]);
const narrow = new Set(['outlinereuse', 'agentreview', 'readingexport']);
const [output, ...requested] = process.argv.slice(2);
if (!output || requested.some(name => !suites.has(name))) {
  console.error('Usage: npm run test:browser -- <new evidence directory> [' + [...suites.keys()].join('|') + ' ...]');
  process.exit(2);
}
const names = [...new Set((requested.length ? requested : [...suites.keys()]).flatMap(key => suites.get(key)))];
const runner = fileURLToPath(new URL('./journeys/run.mjs', import.meta.url));
const cases = names.map(name => [name, narrow.has(name) ? '1024' : '1440']);
for (const [name, width] of cases) {
  const path = resolve(output, name + '-' + width);
  if (existsSync(path)) throw Error('Refusing to overwrite evidence in ' + path);
}
const failed = [];
for (const [name, width] of cases) {
  console.log('Running', name, width);
  const result = spawnSync(process.execPath, [runner, name, output, width], {stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) failed.push(name);
}
console.log('Browser journeys passed', cases.length - failed.length, 'of', cases.length);
if (failed.length) {
  console.error('Failed journeys', failed.join(', '));
  process.exitCode = 1;
}
