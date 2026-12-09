'use strict';
const {spawnSync}=require('node:child_process');const fs=require('node:fs');const path=require('node:path');
const image=process.argv[2]||'nexus-sample-app:local';const namespace=process.argv[3]||'default';
if(!/^nexus-sample-app:[a-zA-Z0-9_.-]+$/.test(image)||!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(namespace))throw new Error('Invalid image or namespace');
function run(cmd,args,input){const r=spawnSync(cmd,args,{input,stdio:[input?'pipe':'inherit','inherit','inherit'],encoding:'utf8'});if(r.error||r.status!==0)throw r.error||new Error(`${cmd} exited ${r.status}`);}
run('minikube',['-p','minikube','image','load',image]);
const yaml=fs.readFileSync(path.join(__dirname,'../k8s/app.yaml'),'utf8').replace('image: nexus-sample-app:local',`image: ${image}`);
run('kubectl',['--context','minikube','-n',namespace,'apply','-f','-'],yaml);
run('kubectl',['--context','minikube','-n',namespace,'rollout','status','deployment/nexus-sample-app','--timeout=120s']);
