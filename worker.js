const MODEL='https://media.githubusercontent.com/media/birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL.onnx';
const EXPECTED='fa5611f56f8f84c0f36d6a40aed1e21e3abcf67340779dca084f4cccab8d1231';
const ORT='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/';
let ort, session;
async function init(){
 self.postMessage({type:'status',text:'Downloading BirdNET model (65 MB, first use)…'});
 ort=await import(ORT+'ort.wasm.min.mjs');ort.env.wasm.wasmPaths=ORT;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.logLevel='error';
 const response=await fetch(MODEL);if(!response.ok)throw new Error('Model download failed: '+response.status);
 const bytes=await response.arrayBuffer();if(crypto.subtle){
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');if(digest!==EXPECTED)throw new Error('Model checksum mismatch');}
 self.postMessage({type:'status',text:'Preparing the acoustic model…'});
 session=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
self.onmessage=async({data})=>{
 try {
 if(!session)await init();
 const audio=data.audio,chunk=96000,hop=48000, maxScores=new Float32Array(10064);
 let count=0, active=0;
 const windows=Math.max(1,Math.ceil((audio.length-chunk)/hop)+1);
 for(let i=0;i<windows;i++){
 const x=new Float32Array(chunk);x.set(audio.subarray(i*hop,i*hop+chunk));
 let energy=0;for(const v of x)energy+=v*v; const rms=Math.sqrt(energy/chunk);
 if(rms>0.00015){let result=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',x,[1,chunk])},['predictions']);const scores=result.predictions.data;if(scores.length!==maxScores.length)throw new Error('Model and labels are incompatible');for(let k=0;k<scores.length;k++)if(Number.isFinite(scores[k])&&scores[k]>maxScores[k])maxScores[k]=scores[k];active++;}
 count++;self.postMessage({type:'progress',count,total:windows});
 }
 self.postMessage({type:'result',scores:maxScores,active,total:windows},[maxScores.buffer]);
 }catch(e){self.postMessage({type:'error',text:String(e.message||e)});}
};
