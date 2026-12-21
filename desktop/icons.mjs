import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Data} from 'resedit';

// The OS can place the same bitmap on light or dark wallpaper. Keep a warm
// backing here only; the web SVGs adapt to the surrounding color scheme.
function render(size){
  const variant=size<24?'micro':size<64?'compact':'mark';
  const mark=readFileSync(new URL('../apps/web-react/src/brand/'+variant+'.svg',import.meta.url),'utf8');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg"
      width="${size}" height="${size}" viewBox="0 0 100 100">
    <rect width="100" height="100" rx="22" fill="#fcf7ee"/>
    <g transform="translate(5 5) scale(.9)">${mark}</g>
  </svg>`;
  return execFileSync('rsvg-convert',[],{input:svg});
}

export function writeIcons(app,windows){
  const large=render(256);
  writeFileSync(join(app,'icon.png'),large);
  if(!windows)return;
  const file=new Data.IconFile();
  // Include native title-bar and taskbar sizes at 100%, 125%, 150% and 200%.
  for(const size of [16,20,24,32,40,48,64,96,128,256]){
    const data=new Data.RawIconItem(size===256?large:render(size),size,size,32);
    file.icons.push({data});
  }
  writeFileSync(join(app,'icon.ico'),Buffer.from(file.generate()));
  return file.icons.map(item=>item.data);
}
