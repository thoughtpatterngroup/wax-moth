import * as ort from '../.test-assets/vendor/ort.wasm.min.mjs';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))),'.test-assets');
ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=path.join(root,'vendor')+'/';
const m=fs.readFileSync(root+'/models/birdnet.onnx');if(createHash('sha256').update(m).digest('hex')!=='fa5611f56f8f84c0f36d6a40aed1e21e3abcf67340779dca084f4cccab8d1231')throw Error('hash mismatch');
const session=await ort.InferenceSession.create(new Uint8Array(m),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
console.log('Model ready',session.inputNames,session.outputNames);
let labels=fs.readFileSync(root+'/models/labels.csv','utf8').trim().split(/\r?\n/).slice(1).map(x=>{let [i,id,scientific,common,group]=x.split(';');return {i:+i,id,scientific,common,group}});
let results=[];
for(const sample of ['house-sparrow.ogg','banded-bullfrog.ogg','quiet']){
 const buf=sample==='quiet'?null:execFileSync('ffmpeg',['-v','error','-i',root+'/samples/'+sample,'-ac','1','-ar','32000','-f','f32le','-'],{maxBuffer:20e6});
 const audio=buf?new Float32Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)):new Float32Array(96000);
 const maxScores=new Float32Array(10064),chunk=96000,hop=48000,windows=Math.max(1,Math.ceil((audio.length-chunk)/hop)+1);
 let active=0;
 for(let i=0;i<windows;i++){
 const x=new Float32Array(chunk);x.set(audio.subarray(i*hop,i*hop+chunk));
 let energy=0;for(const v of x)energy+=v*v;if(Math.sqrt(energy/chunk)<=.00015)continue;
 let out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',x,[1,chunk])},['predictions']);
 let scores=out.predictions.data;if(scores.length!==10064)throw Error('label mismatch');for(let k=0;k<scores.length;k++)if(Number.isFinite(scores[k])&&scores[k]>maxScores[k])maxScores[k]=scores[k];active++;
 }
 const candidates=labels.filter(l=>['Aves','Amphibia'].includes(l.group)).map(l=>({...l,score:maxScores[l.i]})).filter(l=>l.score>=.35).sort((a,b)=>b.score-a.score).slice(0,5);
 let res={sample,windows,active,candidates};results.push(res);console.log(JSON.stringify(res));
}
fs.writeFileSync(root+'/inference-results.json',JSON.stringify(results,null,2));
