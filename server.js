'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
function createApp({ allowDemoErrors = process.env.ENABLE_DEMO_ERRORS === 'true', log = console.log } = {}) {
  const tasks = new Map();
  const counts = new Map();
  const started = Date.now();
  const files = { '/': ['index.html','text/html; charset=utf-8'], '/app.js': ['app.js','text/javascript; charset=utf-8'], '/style.css': ['style.css','text/css; charset=utf-8'] };
  function write(res, status, body, type = 'application/json; charset=utf-8') {
    res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
  }
  async function body(req) {
    let size = 0; const chunks=[];
    for await (const chunk of req) { size += chunk.length; if(size>8192) throw Object.assign(new Error('Request too large'),{status:413}); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { throw Object.assign(new Error('Invalid JSON'),{status:400}); }
  }
  return http.createServer(async (req,res) => {
    const start=performance.now(); const id=randomUUID();
    let route='unknown'; let errorMessage;
    res.setHeader('X-Request-Id',id);
    res.on('finish',()=>{
      const status=res.statusCode; const key=`${req.method}|${route}|${status}`;
      counts.set(key,(counts.get(key)||0)+1);
      if(route!=='/health' && route!=='/ready' && route!=='/metrics') log(JSON.stringify({timestamp:new Date().toISOString(),level:status>=500?'ERROR':status>=400?'WARNING':'INFO',service:'nexus-sample-app',message:errorMessage||`${req.method} ${route} returned ${status}`,request_id:id,method:req.method,route,status,duration_ms:Math.round(performance.now()-start)}));
    });
    try {
      const p=new URL(req.url,'http://localhost').pathname; const m=req.method;
      if(m==='GET' && files[p]) {route=p; const [file,type]=files[p]; return write(res,200,fs.readFileSync(path.join(__dirname,'public',file)),type);}
      if(m==='GET' && ['/health','/ready'].includes(p)){route=p;return write(res,200,{status:'ok',service:'nexus-sample-app',version:'1.0.0'});}
      if(m==='GET' && p==='/metrics') {route=p; const lines=['# HELP sample_http_requests_total Completed HTTP requests.','# TYPE sample_http_requests_total counter']; for(const [key,n] of counts){const [method,r,status]=key.split('|');lines.push(`sample_http_requests_total{method="${method}",route="${r}",status="${status}"} ${n}`);} lines.push('# TYPE sample_tasks gauge',`sample_tasks ${tasks.size}`,'# TYPE sample_uptime_seconds gauge',`sample_uptime_seconds ${(Date.now()-started)/1000}`);return write(res,200,lines.join('\n')+'\n','text/plain; version=0.0.4; charset=utf-8');}
      if(p==='/api/tasks'){route=p;if(m==='GET')return write(res,200,[...tasks.values()]);if(m==='POST'){const data=await body(req);if(!data||typeof data.title!=='string'||!data.title.trim()||data.title.trim().length>120)return write(res,400,{error:'Title must contain 1–120 characters'});if(tasks.size>=500)return write(res,409,{error:'Demo task limit reached'});const task={id:randomUUID(),title:data.title.trim(),done:false};tasks.set(task.id,task);return write(res,201,task);}}
      const match=p.match(/^\/api\/tasks\/([a-f0-9-]+)$/);if(match&&['PATCH','DELETE'].includes(m)){route='/api/tasks/:id';const task=tasks.get(match[1]);if(!task)return write(res,404,{error:'Task not found'});if(m==='DELETE'){tasks.delete(task.id);return write(res,200,{deleted:true});}const data=await body(req);if(!data||typeof data.done!=='boolean')return write(res,400,{error:'done must be boolean'});task.done=data.done;return write(res,200,task);}
      if(m==='POST'&&p==='/api/demo/error'){route=p;if(!allowDemoErrors)return write(res,403,{error:'Demo errors disabled'});errorMessage='DEMO_DATABASE_CONNECTION_FAILED: simulated database connection timeout';return write(res,500,{error:errorMessage,request_id:id,simulated:true});}
      return write(res,404,{error:'Not found'});
    } catch(e) {errorMessage=e.status?e.message:'Unexpected server error';if(!res.headersSent)write(res,e.status||500,{error:errorMessage});else res.end();}
  });
}
if(require.main===module){const port=Number(process.env.PORT||3000);const server=createApp();server.listen(port,'0.0.0.0',()=>console.log(JSON.stringify({timestamp:new Date().toISOString(),level:'INFO',service:'nexus-sample-app',message:`Server started on port ${port}`})));for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),5000).unref();});}
module.exports={createApp};
