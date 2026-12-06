(() => {
  const P=WebGL2RenderingContext.prototype,L=window.__CX_LINKS=[],W=window.__CX_WAITS=[];
  for(const [name,out] of [['linkProgram',L],['getProgramInfoLog',W]]) {
    const f=P[name]; P[name]=function(){const t=performance.now();const r=f.apply(this,arguments),dt=performance.now()-t;if(name==='linkProgram'||dt>1)out.push([+t.toFixed(3),+dt.toFixed(3)]);return r;};
  }
})();
