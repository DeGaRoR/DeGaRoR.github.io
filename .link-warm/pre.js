(() => {
  const P = WebGL2RenderingContext.prototype, shaders = new WeakMap(), programs = new Map(), events = [];
  let next = 0, draw = null, rendering = null, current = null;
  const hash = s => { let h = 2166136261; for (let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619)>>>0; return h.toString(16); };
  const ctx = () => {
    const a=draw, r=rendering, m=a&&a[3], o=a&&a[4], sc=a&&a[1];
    let rt=null; try { rt=(window.FLYDIY_RENDERER||window.WORLD?.renderer)?.getRenderTarget(); } catch(e){}
    return {boot:window.BOOT?.state,phase:document.getElementById('phName')?.textContent,object:o?.name||o?.type,ancestors:(()=>{let z=o,a=[];for(let i=0;z&&i<7;i++,z=z.parent)a.push(z.name||z.type);return a})(),objectData:o?Object.keys(o.userData||{}):[],material:m?.name||m?.type,materialId:m?.uuid,scene:sc?.name||sc?.type,sceneId:sc?.uuid,override:sc?.overrideMaterial?.type,originalMaterial:o?.material?.name||o?.material?.type,camera:a?.[0]?.type,cameraMask:a?.[0]?.layers?.mask,holds:window.FLYDIY_HOLDS?.(),rollanim:window.ROLLANIM?.busy?.(),target:rt?{name:rt.texture?.name,w:rt.width,h:rt.height,color:rt.texture?.colorSpace}:'canvas',renderScene:r?.[0]?.name||r?.[0]?.type,keys:m&&Object.keys(m.userData||{}),lights:sc?.children?.filter(o=>o.isLight).map(o=>[o.type,o.name,o.intensity])};
  };
  for(const name of ['shaderSource','attachShader','linkProgram','getProgramInfoLog','getProgramParameter','getUniformLocation','useProgram','drawElements','drawArrays','drawRangeElements','drawElementsInstanced','drawArraysInstanced','bufferData','bufferSubData','texImage2D','texImage3D','texSubImage2D','texSubImage3D','generateMipmap','readPixels','getError','clientWaitSync','finish','flush','deleteProgram']) {
    const orig=P[name]; if(typeof orig!=='function')continue; P[name]=function(...a){ if(name==='useProgram')current=a[0];
      if(name==='shaderSource') shaders.set(a[0],a[1]);
      let p=programs.get(a[0]); if(!p&&!['attachShader','linkProgram','getProgramInfoLog','getProgramParameter'].includes(name))p=programs.get(current);
      if(name==='attachShader'){if(!p)programs.set(a[0],p={id:++next,sh:[]});p.sh.push(a[1]);}
      if(name==='linkProgram'&&p){p.t=performance.now();p.sources=p.sh.map(sh=>{const s=shaders.get(sh)||'';return {len:s.length,hash:hash(s),type:(s.match(/#define SHADER_TYPE (\w+)/)||[])[1],name:(s.match(/#define SHADER_NAME (\w+)/)||[])[1],lights:s.match(/#define NUM_(?:DIR|POINT|SPOT|HEMI)_LIGHTS \d+/g)}});p.linkContext=ctx();p.stack=new Error().stack;}
      if(name==='deleteProgram'&&p)p.deletedT=performance.now(); const t=performance.now();const result=orig.apply(this,a);const dt=performance.now()-t; if(name==='getProgramParameter'&&a[1]===37297&&result&&p&&p.readyT==null)p.readyT=performance.now();
      if(dt>80||name==='getProgramInfoLog')events.push({t,dt,call:name,param:name==='getProgramParameter'?a[1]:undefined,id:p?.id,context:ctx(),stack:dt>80?new Error().stack:undefined});
      return result;
    };
  }
  const hooked = new WeakSet();
  setInterval(()=>{for(const R of [window.FLYDIY_RENDERER,window.WORLD?.renderer])if(R&&!hooked.has(R)){
    hooked.add(R);const f=R.renderBufferDirect;R.renderBufferDirect=function(...a){const was=draw;draw=a;try{return f.apply(this,a)}finally{draw=was}};
    const rr=R.render;R.render=function(...a){const was=rendering;rendering=a;try{return rr.apply(this,a)}finally{rendering=was}};
  }},20);
  window.__LINK_EXPORT=()=>{const owners=[],R=window.WORLD?.renderer;window.WORLD?.scene?.traverse(o=>{for(const m of(o.material?[].concat(o.material):[])){const pr=R?.properties.get(m);if(pr?.programs)for(const p of pr.programs.values()){const q=programs.get(p.program);if(q)owners.push({id:q.id,object:o.name||o.type,objectType:o.type,material:m.name||m.type,keys:Object.keys(m.userData||{}),objectKeys:Object.keys(o.userData||{}),parents:(()=>{let a=[],z=o;for(let i=0;z&&i<5;i++,z=z.parent)a.push(z.name||z.type);return a})()});}}});return {at:performance.now(),lastFrame:window.__RP?.fr?.at(-1),owners,events,programs:[...programs.values()].map(({sh,...p})=>p),guard:window.FLYDIY_GUARD?.stats};};
})();
