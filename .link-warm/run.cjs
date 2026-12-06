const cp=require('child_process'), fs=require('fs'), path=require('path');
const root=path.resolve(__dirname,'..'), out=path.join(__dirname,process.argv[2]+'.log');
const args=JSON.parse(process.argv[3]);const log=fs.openSync(out,'a');
const bash='C:/Program Files/Git/bin/bash.exe',lock='D:/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh';
let held=false,child;
try {
 cp.execFileSync(bash,[lock,'take','gpu','CODEX1','UNTIMED fresh-row material attribution, ends by 12:30'],{timeout:300000,stdio:['ignore',log,log]});held=true;
 child=cp.spawn(process.execPath,['flyDiy/tools/rollout_perf.js',...args],{cwd:root,stdio:['ignore',log,log],windowsHide:true});
 const timer=setTimeout(()=>{fs.writeSync(log,'HARD CAP 600 seconds\n');cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true});},600000);
 child.on('exit',code=>{clearTimeout(timer);try{cp.execFileSync(bash,[lock,'drop','gpu','CODEX1'],{stdio:['ignore',log,log]});}finally{fs.closeSync(log)}process.exitCode=code||0;});
 child.on('error',err=>{fs.writeSync(log,String(err));if(held)cp.spawnSync(bash,[lock,'drop','gpu','CODEX1']);process.exitCode=1;});
} catch(e){fs.writeSync(log,String(e));if(held)cp.spawnSync(bash,[lock,'drop','gpu','CODEX1']);process.exitCode=1;}
