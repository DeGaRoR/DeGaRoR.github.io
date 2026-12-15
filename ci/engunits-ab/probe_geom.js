// the drawn aeroplane's fingerprint: every mesh's positions, index and place, per name (a function body, in the page's context)
var H=function(h,a){for(var i=0;i<a.length;i++){h^=a[i]&0xffff;h=Math.imul(h,16777619);h^=a[i]>>>16;h=Math.imul(h,16777619)}return h>>>0};
var f1=new Float32Array(16),u1=new Uint32Array(f1.buffer),n=0,tri=0,by={};
window.__scene.updateMatrixWorld(true);
window.__scene.traverse(function(o){var g=o.geometry,p=g&&g.attributes&&g.attributes.position;if(!p)return;
 var h=2166136261,a=p.array;h=H(h,new Uint32Array(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength-(a.byteLength%4))));
 if(g.index){h=H(h,Uint32Array.from(g.index.array));tri+=g.index.count/3}else tri+=p.count/3;
 for(var i=0;i<16;i++)f1[i]=o.matrixWorld.elements[i];h=H(h,u1);
 if(o.instanceMatrix)h=H(h,new Uint32Array(Float32Array.from(o.instanceMatrix.array).buffer));
 var v=true,k='',q=o;while(q){if(q.visible===false)v=false;if(!k&&q.name)k=q.name;q=q.parent}
 k=k||'(no name)';h=H(h,[v?1:0]);by[k]=by[k]||[0,2166136261];by[k][0]++;by[k][1]=H(by[k][1],[h]);n++});
return {n:n,tri:tri,by:by};
