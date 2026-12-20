const fs=require('node:fs'),crypto=require('node:crypto');
const folder='public/ai-v1/';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function model(name,url,expected){
 let bytes;
 if(process.argv.includes('--local'))bytes=fs.readFileSync('../'+name+'.onnx');
 else{
  for(let trial=0;trial<3;trial++){
   try{
    const r=await fetch('https://huggingface.co/'+url,{signal:AbortSignal.timeout(60000)});
    if(!r.ok)throw Error('Model fetch status '+r.status);
    bytes=Buffer.from(await r.arrayBuffer());break
   }catch(e){if(trial===2)throw e}
  }
 }
 if(hash(bytes)!==expected)throw Error('Unexpected model version: '+name);
 return bytes
}
async function build(){
 fs.mkdirSync(folder,{recursive:true});
 const shell=['index.html','drape.js','privacy.html','vision-worker.js','ai-notices.txt','mobile.css','app.webmanifest',...fs.readdirSync('icons').sort().map(name=>'icons/'+name)];
 fs.mkdirSync('public/icons',{recursive:true});
 fs.mkdirSync('public/.well-known',{recursive:true});
 fs.copyFileSync('.well-known/assetlinks.json','public/.well-known/assetlinks.json');
 const revision=crypto.createHash('sha256');
 for(const name of shell){
  const data=fs.readFileSync(name);
  revision.update(name).update(data);
  fs.writeFileSync('public/'+name,data);
 }
 const sw=fs.readFileSync('sw.js','utf8');
 fs.writeFileSync('public/sw.js',sw.replace('__SHELL_VERSION__',revision.update(sw).digest('hex').slice(0,16)));
 for(const name of ['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])fs.copyFileSync('node_modules/onnxruntime-web/dist/'+name,folder+name);
 const [tiny,pose]=await Promise.all([
 model('tiny','onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/resolve/9463a9c508a344c837ffefe9d724f3827bf2dc79/onnx/model_quantized.onnx','10921310ddef06557ec1598d1260470a0a4db53f70ffe0deb60b946dcad6d27a'),
 model('pose','Xenova/movenet-singlepose-lightning/resolve/ed0f314bb7356fd1dbf1e4f52c2d40791bf6534f/onnx/model.onnx','1ad4f8d6c2f776a9967db3993c9ca740bc350104f9d37c151dc183fc29a464ad')
 ]);
 const vision=Buffer.concat(require('./vision-parts.json').map(p=>typeof p==='string'?Buffer.from(p,'base64'):tiny.subarray(p[0],p[0]+p[1])));
 if(hash(vision)!=='6754f6fa9e4fe4d636c8071b1093c1858e59240af43020d1e2be79fe0d87ee11')throw Error('Model conversion failed: '+hash(vision));
 fs.writeFileSync(folder+'vision.onnx',vision);fs.writeFileSync(folder+'pose.onnx',pose);
}
build().catch(e=>{console.error(e.message);process.exitCode=1});

