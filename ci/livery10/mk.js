// the stills' builds: the garage's Cessna 172R (five layers of its own, saved), with layers 6-10 added, then the panel's whole offer
const fs=require('fs'),path=require('path'),out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const src=fs.readFileSync(path.join(__dirname,'../../flyDiy/builds/cessna172r_2026-11-08.json'),'utf8');
const make=(name,o)=>{const b=JSON.parse(src);b.name=name;Object.assign(b.spec.finish.decals,o);fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(b));};
const K=0x1c1e22,RED=13111342,W=16053488;
const ten={ m6On:1,m6Pat:2,m6A:K,m6B:K,m6D:W,m6L:-0.925,m6C:-0.28,m6W:9.45,m6H:1.6,m6P:0.62,m6Q:0.26,m6Mode:1,
 m7On:1,m7Pat:4,m7A:K,m7B:W,m7D:RED,m7P:12,m7Q:2,m7Tgt:6,m7Mode:1,m7L:2.75,m7C:1.5,m7W:1.6,m7H:0.22,m7Rot:-0.3,
 m8On:1,m8Pat:8,m8A:RED,m8B:W,m8D:K,m8Mode:1,m8L:2.2,m8C:0.1,m8W:0.42,m8H:0.42,
 m9On:1,m9Pat:4,m9A:K,m9B:W,m9D:RED,m9P:40,m9Q:2,m9Tgt:4,m9Mode:2,m9L:0,m9C:-1.2,m9W:0.3,m9H:10.4,m9Rot:1.5708,
 m10On:1,m10Pat:14,m10A:K,m10B:W,m10D:9344414,m10Mode:1,m10L:1.6,m10C:-0.42,m10W:3.0,m10H:0.34 };
const t=(i,txt,l,c,h,x)=>({['t'+i+'On']:1,['t'+i+'Txt']:txt,['t'+i+'L']:l,['t'+i+'C']:c,['t'+i+'H']:h,['t'+i+'Mode']:1,...x});
make('c172_today',{}); make('c172_ten',ten);
make('c172_full',{...ten,...t(1,'Skyhawk',-0.9,0.02,0.1,{t1Col:W}),...t(2,'North Coast Air',3.3,0.3,0.1,{t2Col:K}),...t(3,'NO STEP',0.2,-0.5,0.05,{t3Col:K}),...t(4,'172',2.9,0.75,0.16,{t4Tgt:6,t4Col:W}),
 regShd:1,vn1On:1,vn1Mk:1,vn1L:3.9,vn1C:0.05,vn1H:0.3,vn1Mode:1,vn2On:1,vn2Mk:6,vn2L:-0.4,vn2C:0.1,vn2H:0.22,vn2Mode:1});
