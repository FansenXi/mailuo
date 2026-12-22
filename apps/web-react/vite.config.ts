import {defineConfig,type Plugin} from 'vite';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
// Use a single allowlist for the built site and the desktop client.
function bundledExamples():Plugin {
  const folder=path.resolve(dir,'../../examples');
  const samples:string[]=JSON.parse(readFileSync(path.join(folder,'index.json'),'utf8'));
  if(!samples.length||new Set(samples).size!==samples.length||
      samples.some(name=>typeof name!=='string'||!/^[^/\\]+\.mlproj$/.test(name))){
    throw Error('Invalid examples/index.json');
  }
  return {
    name:'mailuo-examples',apply:'build',
    generateBundle(){
      for(const [index,name] of samples.entries()){
        this.emitFile({type:'asset',fileName:'samples/'+index+'.mlproj',source:readFileSync(path.join(folder,name))});
      }
    },
    transformIndexHtml(html){
      const names=JSON.stringify(samples).replaceAll('<','\\u003c');
      return html.replace('</head>','<script type="application/json" id="mailuo-samples">'+names+'</script></head>');
    }
  };
}

// Emit a second entry in the SAME Rollup graph. Both environments then
// import one copy of the solver. Neither entry depends on the other.
function layoutWorker():Plugin{
  const urlModule=path.join(dir,'src/layout-worker-url.ts');
  return {
    name:'mailuo-layout-worker',apply:'build',enforce:'pre',
    load(id){
      if(path.resolve(id)!==urlModule)return;
      const ref=this.emitFile({type:'chunk',id:path.join(dir,'src/canvas-layout.worker.ts'),
        name:'canvas-layout.worker',preserveSignature:'strict'});
      return 'export function layoutWorkerUrl(){return import.meta.ROLLUP_FILE_URL_'+ref+';}';
    },
    generateBundle(_,bundle){
      const chunks=Object.values(bundle).filter(file=>file.type==='chunk');
      const solver=chunks.filter(chunk=>Object.keys(chunk.modules).some(id=>id.includes('/elkjs/lib/elk.bundled.js')));
      if(solver.length!==1||!chunks.some(c=>c.isEntry&&c.name==='canvas-layout.worker'))
        this.error('Expected a single shared ELK module and a standalone layout worker');
    }
  };
}

function productRoutes(){
  const guard=(req:import('node:http').IncomingMessage,res:import('node:http').ServerResponse,next:()=>void)=>{
    let pathname:string;
    try{
      pathname=new URL(req.url??'/', 'http://localhost').pathname;
      for(let i=0;i<5;i++){
        const decoded=decodeURIComponent(pathname);
        if(decoded===pathname)break;
        pathname=decoded;
        if(i===4)throw Error('invalid path encoding');
      }
      pathname=path.posix.normalize(pathname.replace(/\\/g,'/')).toLowerCase();
    }
    catch{res.statusCode=400;res.end();return;}
    const segments=pathname.split('/').filter(Boolean);
    const privateResearch=segments.includes('public')||segments.includes('domain-packs')||segments[0]==='packs';
    const prototypePage=pathname.endsWith('.html')&&pathname!=='/index.html';
    const prototypeModule=/\/src\/spatial\/(preview\.tsx|motion-lab\.ts)$/.test(pathname);
    if(privateResearch||prototypePage||prototypeModule){res.statusCode=404;res.end('Not found');return;}
    next();
  };
  return {name:'product-routes',configureServer(server:import('vite').ViteDevServer){server.middlewares.use(guard);},
    configurePreviewServer(server:import('vite').PreviewServer){server.middlewares.use(guard);}};
}
// Never let a URL or a runtime setting opt a distributed app into test instrumentation.
function productBoundary():Plugin {
  return {
    name:'mailuo-product-boundary',
    apply:'build',
    generateBundle(_,bundle){
      for(const file of Object.values(bundle)){
        if(file.type==='chunk' && /__spatialDebug|simulateContextLoss|canvas-debug-toggle/.test(file.code)){
          this.error('Acceptance instrumentation in product bundle: '+file.fileName);
        }
      }
    },
  };
}

export default defineConfig(({mode})=>({
  publicDir:false,
  plugins:[layoutWorker(),productRoutes(),bundledExamples(),mode!=='acceptance'&&productBoundary()],
  server:{
    fs:{allow:[path.resolve(dir,'../..')]},
    port:5173,
    watch:{
      // Windows file watching of atomic editor temp files can crash the dev server with EBUSY.
      // Polling avoids the native watcher entirely at this small project size.
      usePolling:true,
      interval:400,
      ignored:[
        '**/.*.tmpdir/**',
        '**/*.tmpdir/**',
        '**/*.tmp',
        '**/*.swp',
        '**/.vite/**',
      ],
    },
  },
  build:{
    target:'es2022',
    // Dynamic imports on the shared solver path run in a worker too.
    // The browser preload helper needs a DOM. Native module resolution
    // already loads the solver's only dependency (the CJS interop shim).
    modulePreload:{resolveDependencies:(file,deps)=>file.includes('local-layout-')?[]:deps},
    outDir:mode==='acceptance'?'dist-acceptance':'dist',
    rollupOptions:{
      input:path.resolve(dir,'index.html'),
    },
  },
}));
