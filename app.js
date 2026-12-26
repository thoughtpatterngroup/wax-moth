const $=id=>document.getElementById(id);
const LABELS='https://raw.githubusercontent.com/birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL_Labels.csv';
const STICKERS='https://cdn.jsdelivr.net/gh/alchaincyf/huashu-bird-sticker@a425bee367d725fca97bf81b0dd25856dc1774cb/';
const THRESHOLD=.35;
const samples={
 sparrow:{name:'House sparrow · reference recording',url:'https://upload.wikimedia.org/wikipedia/commons/0/01/House_Sparrow.ogg',credit:'Audio: Gypsypkd · public domain',fallback:'https://upload.wikimedia.org/wikipedia/commons/transcoded/0/01/House_Sparrow.ogg/House_Sparrow.ogg.mp3',source:'https://commons.wikimedia.org/wiki/File:House_Sparrow.ogg'},
 frog:{name:'Banded bullfrog · reference recording',url:'https://upload.wikimedia.org/wikipedia/commons/c/c5/Banded_Bull_Frog_Call.ogg',credit:'Audio: Inspector · CC BY-SA 3.0',fallback:'https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c5/Banded_Bull_Frog_Call.ogg/Banded_Bull_Frog_Call.ogg.mp3',source:'https://commons.wikimedia.org/wiki/File:Banded_Bull_Frog_Call.ogg'},
 quiet:{name:'Quiet control · synthetic digital silence',credit:'Generated silence · negative control'}
};
let choice,worker,busy=false,labelsPromise,stickersPromise,objectUrl;
function status(t){$('status').textContent=t}
function select(c){if(busy)return;choice=c;$('selection').hidden=false;$('filename').textContent=c.name;$('clip-credit').textContent=c.credit||'';$('clip-credit').href=c.source||'#';$('clip-credit').hidden=!c.source;$('player').src=c.url||'';$('player').hidden=!c.url;$('analyze').disabled=false;$('detection').hidden=true;$('placeholder').hidden=false;$('placeholder').querySelector('strong').textContent='Ready to listen';$('placeholder').querySelector('p').textContent='Select Identify sound to run the model.';status('Recording selected.');}
document.querySelector('.upload').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!busy)$('file').click()}};
document.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-sample]').forEach(x=>x.classList.toggle('active',x===b));select(samples[b.dataset.sample])});
$('file').onchange=e=>{let file=e.target.files[0];if(!file||busy)return;if(file.size>50*1024*1024){status('File too large. Choose a recording under 50 MB.');return}if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);document.querySelectorAll('[data-sample]').forEach(x=>x.classList.remove('active'));select({name:file.name,file,url:objectUrl});};
async function get(url){const r=await fetch(url);if(!r.ok)throw new Error('Could not load '+url.split('/').pop()+' ('+r.status+')');return r}
async function loadLabels(){const s=await (await get(LABELS)).text();const rows=s.trim().split(/\r?\n/).slice(1).map(x=>{let [index,id,scientific,common,group]=x.split(';');return {index:+index,id,scientific,common,group}});if(rows.length!==10064||rows.some((r,i)=>r.index!==i))throw new Error('Label count mismatch');return rows}
async function decode(c){
 if(c===samples.quiet)return new Float32Array(96000);
 const data=c.file?await c.file.arrayBuffer():await (await get(c.url)).arrayBuffer();
 const AudioCtx=window.AudioContext||window.webkitAudioContext;const ac=new AudioCtx();let decoded;
 try{try{decoded=await ac.decodeAudioData(data)}catch(e){if(!c.fallback)throw e;decoded=await ac.decodeAudioData(await (await get(c.fallback)).arrayBuffer());$('player').src=c.fallback;status('Using compatible MP3 reference audio…')}}finally{await ac.close().catch(()=>{})}
 if(decoded.duration>60)throw new Error('Please choose a recording of 60 seconds or less.');
 const mono=new Float32Array(decoded.length);for(let ch=0;ch<decoded.numberOfChannels;ch++){const a=decoded.getChannelData(ch);for(let i=0;i<a.length;i++)mono[i]+=a[i]/decoded.numberOfChannels;}
 const size=Math.max(1,Math.round(mono.length*32000/decoded.sampleRate)),ac2=new OfflineAudioContext(1,size,32000),buf=ac2.createBuffer(1,mono.length,decoded.sampleRate);buf.copyToChannel(mono,0);const src=ac2.createBufferSource();src.buffer=buf;src.connect(ac2.destination);src.start();return (await ac2.startRendering()).getChannelData(0);
}
function resetUI(done){busy=!done;$('analyze').disabled=!done;$('file').disabled=!done;document.querySelectorAll('[data-sample]').forEach(b=>b.disabled=!done);$('progress').hidden=done;}
function noMatch(){ $('detection').hidden=true;$('placeholder').hidden=false;$('placeholder').querySelector('strong').textContent='No confident bird or frog match';$('placeholder').querySelector('p').textContent='Try a clear recording, closer to the calling animal. No species has been assigned.';status('Analysis complete. No candidate met the score threshold.');}
async function imageFor(spec){
 let image=$('species-image'),credit=$('image-credit'),missing=$('missing-image');
 image.hidden=true;missing.hidden=false;missing.textContent='Image not available';credit.hidden=true;
 let url,link,label;
 if(spec.scientific==='Kaloula pulchra'){url='https://upload.wikimedia.org/wikipedia/commons/6/63/Kaloula_pulchra_1.jpg';link='https://commons.wikimedia.org/wiki/File:Kaloula_pulchra_1.jpg';label='Photo: HAH · CC BY 2.5';}
 else if(spec.group==='Aves'){try{stickersPromise??=get(STICKERS+'data/stickers.json').then(r=>r.json()).catch(e=>{stickersPromise=null;throw e});let idx=await stickersPromise;let match=idx.stickers.find(x=>x.scientificName.toLowerCase()===spec.scientific.toLowerCase());if(match){url=STICKERS+match.file;link=match.page;label='AI illustration: Huashu Bird Sticker · CC BY 4.0'}}catch(e){}}
 if(url){image.alt=spec.common+' reference image';image.onload=()=>{image.hidden=false;missing.hidden=true;credit.href=link;credit.textContent=label;credit.hidden=false};image.onerror=()=>{image.hidden=true;missing.hidden=false;credit.hidden=true};image.src=url;}
}
async function render(data){
 const labels=await labelsPromise;
 const valid=labels.filter(l=>['Aves','Amphibia'].includes(l.group)).map(l=>({...l,score:data.scores[l.index]})).filter(l=>Number.isFinite(l.score)&&l.score>=THRESHOLD).sort((a,b)=>b.score-a.score);
 if(!valid.length){noMatch();return}
 let top=valid[0];$('placeholder').hidden=true;$('detection').hidden=false;$('group').textContent=top.group==='Aves'?'BIRD':'AMPHIBIAN';$('common').textContent=top.common;$('scientific').textContent=top.scientific;$('score').textContent=Math.round(top.score*100)+'%';
 $('candidates').replaceChildren();for(let c of valid.slice(1,5)){let li=document.createElement('li'),n=document.createElement('span'),s=document.createElement('strong');n.textContent=c.common;s.textContent=Math.round(c.score*100)+'%';li.append(n,s);$('candidates').append(li)}if(valid.length===1){let li=document.createElement('li');li.textContent='No other candidate reached the threshold.';$('candidates').append(li);}status('Analysis complete · '+data.active+' sound windows analysed.');await imageFor(top);
}
$('analyze').onclick=async()=>{
 if(!choice||busy)return;
 resetUI(false);$('progress').value=0;$('detection').hidden=true;$('placeholder').hidden=false;status('Preparing audio…');
 try{
 labelsPromise??=loadLabels().catch(e=>{labelsPromise=null;throw e});await labelsPromise;
 const audio=await decode(choice);worker??=new Worker('worker.js',{type:'module'});
 worker.onmessage=async({data})=>{if(data.type==='status')status(data.text);if(data.type==='progress'){status('Analysing recording · '+data.count+' of '+data.total+' windows');$('progress').value=100*data.count/data.total}if(data.type==='error'){status('Analysis failed: '+data.text);worker.terminate();worker=null;resetUI(true)}if(data.type==='result'){try{await render(data)}catch(e){status('Result error: '+e.message)}finally{resetUI(true)}}};
 worker.onerror=e=>{status('Model could not run: '+e.message);worker.terminate();worker=null;resetUI(true)};
 worker.postMessage({audio},[audio.buffer]);
 }catch(e){status('Unable to analyse: '+e.message);resetUI(true)}
};
