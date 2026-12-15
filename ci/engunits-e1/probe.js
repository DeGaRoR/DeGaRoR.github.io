var out=[],sh=window.CAGE_COWL_SHELLS||[],T=window.THREE;
sh.forEach(function(c){c.updateWorldMatrix(true,true);var b=new T.Box3().setFromObject(c);out.push({min:b.min.toArray().map(function(v){return +v.toFixed(3)}),max:b.max.toArray().map(function(v){return +v.toFixed(3)}),scale:c.scale.toArray().map(function(v){return +v.toFixed(3)}),n:c.children.length})});
return {shells:out,cool:window.CAGE_COOL_OPEN,lost:window.CAGE_ENG_LOST};
