// Portable, dependency-free reader. This code runs identically in the
// sandboxed preview and in the downloaded document without a local server.
(()=>{
  'use strict';
  const get=id=>document.getElementById(id);
  const book=JSON.parse(get('data').textContent);
  const {layers,routes}=book;
  const stage=get('stage'),scene=get('scene'),panel=get('panel'),picker=get('layers'),search=get('search');
  const nodes=new Map(),copies=new Map(),children=new Map(),links=new Map(),down=new Map(),trail=[];
  const append=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
  function add(parent,tag,text){
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    parent.append(el);return el;
  }
  document.title=get('title').textContent=book.title;
  layers.forEach((layer,index)=>{
    add(picker,'option',layer.name).value=String(index);
    for(const n of layer.nodes){
      nodes.set(n.id,{...n,layer:index});
      append(copies,n.also??n.id,n.id);
      if(n.parent!==undefined)append(children,n.parent,n.id);
    }
  });
  // Index by occurrence. A complete relationship can span layers, even
  // when both records have separate occurrences on the current layer.
  const across=new Set();
  for(const page of layers)for(const edge of page.links){
    const first=nodes.get(edge.ends[0].node).layer;
    const cross=edge.ends.some(e=>nodes.get(e.node).layer!==first);
    for(const id of new Set(edge.ends.map(e=>e.node))){
      append(links,id,edge);
      if(cross)across.add(id);
    }
  }
  for(const [from,to] of routes)append(down,from,to);
  let layer=0,current,scale=1,x=0,y=0,drag,points=new Map();
  function paint(){scene.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';}
  function center(id){
    const p=points.get(id);
    x=stage.clientWidth/2-p.x*scale;y=stage.clientHeight/2-p.y*scale;paint();
  }
  function fit(){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const p of points.values()){
      left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);
    }
    scale=Math.min(1.16,stage.clientWidth/(right-left+218),stage.clientHeight/(bottom-top+164));
    x=(stage.clientWidth-(right+left)*scale)/2;y=(stage.clientHeight-(bottom+top)*scale)/2;paint();
  }
  function zoom(factor,px=stage.clientWidth/2,py=stage.clientHeight/2){
    const s=Math.min(3,Math.max(.025,scale*factor));
    x=px+(x-px)*s/scale;y=py+(y-py)*s/scale;scale=s;paint();
  }
  function visit(index,id,focus=false){
    if(index===layer&&id===current&&!search.value){if(focus)center(id);return;}
    trail.push({layer,current,x,y,scale});
    const changed=index!==layer;
    layer=index;current=id;search.value='';render();
    if(changed)fit();
    if(focus&&id!==undefined){scale=Math.max(.85,scale);center(id);}
  }
  function locate(id,caption,route=false){
    const n=nodes.get(id);
    const b=add(panel,'button',caption||n.name);
    if(route)b.className='route';
    b.onclick=()=>visit(n.layer,id,true);
  }
  function details(){
    panel.replaceChildren();panel.scrollTop=0;
    const query=search.value.trim().toLocaleLowerCase();
    if(query){
      const found=[...nodes.values()].filter(n=>n.name.toLocaleLowerCase().includes(query));
      add(panel,'h2',found.length+' 个结果');
      for(const n of found)locate(n.id,n.name+' · '+layers[n.layer].name);
      return;
    }
    const n=nodes.get(current);
    if(!n){
      add(panel,'h2',layers[layer].name);
      for(const row of layers[layer].nodes)locate(row.id);
      return;
    }
    add(panel,'h2',n.name);
    const targets=new Set(down.get(n.id));
    for(const id of targets){
      const dest=nodes.get(id);
      locate(id,'↓ '+layers[dest.layer].name+(dest.name===n.name?'':' · '+dest.name),true);
    }
    if(n.body)add(panel,'p',n.body);
    if(n.note){add(panel,'h3','笔记');add(panel,'p',n.note);}
    if(n.parent!==undefined)locate(n.parent,'↑ '+nodes.get(n.parent).name);
    if(children.has(n.id)){
      add(panel,'h3','子主题');
      for(const child of children.get(n.id))locate(child);
    }
    for(const edge of links.get(n.id)||[]){
      const roles=edge.ends.filter(e=>e.node===n.id).map(e=>e.role);
      add(panel,'h3',edge.name+' · '+roles.join('、'));
      for(const e of edge.ends)if(e.node!==n.id){
        const dest=nodes.get(e.node),cross=dest.layer!==n.layer;
        locate(e.node,e.role+' · '+dest.name+(cross?' ↗ '+layers[dest.layer].name:''),cross);
      }
    }
    const others=copies.get(n.also??n.id).filter(id=>id!==current&&!targets.has(id));
    if(others.length){
      add(panel,'h3','其他位置');
      for(const id of others)locate(id,layers[nodes.get(id).layer].name);
    }
  }
  // A layer can use metres or pixels, with an arbitrary offset in the project.
  // Quantise relative to its own typical gaps, so the same diagram stays legible
  // after translation or uniform resizing. Never stack two cards in one slot.
  const dx=240,dy=134;
  function slots(rows,key){
    const values=[...new Set(rows.map(n=>n[key]))].sort((a,b)=>a-b);
    const gaps=values.slice(1).map((v,i)=>v-values[i]).sort((a,b)=>a-b);
    const pitch=gaps[Math.floor(gaps.length*.65)]||1;
    return v=>Math.round((v-values[0])/pitch);
  }
  function draw(){
    const data=layers[layer];
    scene.replaceChildren();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');scene.append(svg);
    const active=new Set([current]),occupied=new Set();
    const position=(el,p)=>{el.style.left=p.x+'px';el.style.top=p.y+'px';};
    const line=(a,b,focus)=>{
      const el=document.createElementNS(svg.namespaceURI,'line');
      for(const [key,v] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))el.setAttribute(key,v);
      if(focus)el.classList.add('focus');svg.append(el);
    };
    points.clear();
    const colOf=slots(data.nodes,'x'),rowOf=slots(data.nodes,'y');
    const nextRow=new Map();
    for(const n of data.nodes){
      const col=colOf(n.x),base=rowOf(n.y),key=col+','+base;
      let row=nextRow.get(key)??base;
      while(occupied.has(col+','+row))row++;
      nextRow.set(key,row+1);
      occupied.add(col+','+row);points.set(n.id,{x:col*dx,y:row*dy});
    }
    // Labels live between card rows. Occupied slots are shared by concurrent
    // assertions. The details pane always lists every assertion in full.
    const labels=new Set();
    function caption(name,hub){
      const col=Math.round(hub.x/(dx/2)),row=Math.floor(hub.y/dy);
      for(const r of [row,row-1]){
        if(r<0)continue;
        const key=col+','+r;
        if(labels.has(key))continue;
        labels.add(key);
        const label=add(scene,'span',name);label.className='link';
        hub.x=col*dx/2;hub.y=(r+.5)*dy;position(label,hub);return;
      }
    }
    for(const n of data.nodes)if(points.has(n.parent)){
      const focus=n.parent===current||n.id===current;
      if(focus){active.add(n.id);active.add(n.parent);}
      line(points.get(n.id),points.get(n.parent),focus);
    }
    for(const link of data.links){
      // Never draw a partial line between just the local participants.
      if(link.ends.some(e=>!points.has(e.node)))continue;
      const list=link.ends.map(e=>points.get(e.node));
      const hub={x:0,y:0};
      for(const p of list){hub.x+=p.x/list.length;hub.y+=p.y/list.length;}
      const focus=link.ends.some(e=>e.node===current);
      if(focus)for(const e of link.ends)active.add(e.node);
      if(focus||current===undefined)caption(link.name,hub);
      for(const p of list)line(p,hub,focus);
    }
    for(const n of data.nodes){
      const el=add(scene,'button');el.className='node';el.title=n.name;
      el.setAttribute('aria-label',n.name);el.setAttribute('aria-pressed',String(n.id===current));
      if(current!==undefined&&!active.has(n.id))el.classList.add('dim');
      add(el,'span',n.name);
      const mark=(down.has(n.id)?'↓':'')+(across.has(n.id)?'↗':'');
      if(mark)add(el,'i',mark);
      position(el,points.get(n.id));
      el.onclick=()=>visit(layer,n.id);
      el.ondblclick=()=>{scale=Math.max(scale,.85);center(n.id);};
    }
  }
  function render(){
    picker.value=String(layer);get('back').disabled=!trail.length;
    draw();details();paint();
  }
  picker.onchange=()=>visit(Number(picker.value));
  search.oninput=details;
  get('back').onclick=()=>{
    if(!trail.length)return;
    ({layer,current,x,y,scale}=trail.pop());search.value='';render();
  };
  get('in').onclick=()=>zoom(1.25);get('out').onclick=()=>zoom(.8);get('fit').onclick=fit;
  stage.onwheel=e=>{
    e.preventDefault();const rect=stage.getBoundingClientRect();
    zoom(e.deltaY<0?1.15:1/1.15,e.clientX-rect.left,e.clientY-rect.top);
  };
  stage.onpointerdown=e=>{
    if(e.target.closest('button,nav'))return;
    stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
  };
  stage.onpointermove=e=>{
    if(drag?.id===e.pointerId){x=e.clientX-drag.x;y=e.clientY-drag.y;paint();}
  };
  stage.onlostpointercapture=()=>{drag=undefined;};
  new ResizeObserver(fit).observe(stage);
  render();fit();
})();
