'use strict';
const dir='/ai-v1/';
importScripts(dir+'ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.wasm.wasmPaths=location.origin+dir;
const sessions={};
let queue=Promise.resolve();
async function infer({id,pixels,pose}){
 try{
  const name=pose?'pose':'vision',n=pose?192:224;
  if(!sessions[name])sessions[name]=await ort.InferenceSession.create(dir+name+'.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  const input=pose?new Int32Array(n*n*3):new Float32Array(n*n*3);
  const mean=[.48145466,.4578275,.40821073],sd=[.26862954,.26130258,.27577711];
  for(let j=0;j<n*n;j++)for(let ch=0;ch<3;ch++){
   if(pose)input[j*3+ch]=pixels[j*4+ch];
   else input[ch*n*n+j]=(pixels[j*4+ch]/255-mean[ch])/sd[ch]
  }
  const data=pose?{input:new ort.Tensor('int32',input,[1,n,n,3])}:{pixel_values:new ort.Tensor('float32',input,[1,3,n,n])};
  const out=await sessions[name].run(data);
  postMessage({id,result:(pose?out.output_0:out.image_embeds).data})
 }catch(e){postMessage({id,error:String(e.message).slice(0,200)})}
}
onmessage=e=>{queue=queue.then(()=>infer(e.data))};
