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
// All candidates remain visible as illustrated, selectable cards.
const carouselStyle=document.createElement('style');
carouselStyle.textContent=`
#detection .specimen{grid-template-columns:minmax(0, .9fr) minmax(0,1.1fr)}
#detection .image-box{width:100%;max-width:224px;justify-self:center}
.candidate-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:24px 0 10px}
.candidate-toolbar h4{margin:0;font-size:15px}
.candidate-controls{display:flex;gap:6px}
.candidate-controls button{width:34px;height:34px;border:1px solid var(--line);background:var(--panel);border-radius:5px;color:var(--green);font-size:18px;cursor:pointer}
.candidate-controls button:disabled{opacity:.4;cursor:default}
#candidates{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 16px)/3);gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:thin;padding:2px 2px 10px;overscroll-behavior-inline:contain}
#candidates li{display:block;padding:0;border:0;min-width:0;scroll-snap-align:start}
.candidate-card{display:flex;flex-direction:column;gap:7px;text-align:left;width:100%;height:100%;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink);font:inherit;cursor:pointer}
.candidate-card[aria-pressed="true"]{border-color:var(--green);box-shadow:inset 0 0 0 1px var(--green);background:#edf3ec}
.candidate-thumb{aspect-ratio:4/3;display:grid;place-items:center;overflow:hidden;border-radius:5px;background:#edf0e5;color:var(--muted);font-size:11px;text-align:center}
.candidate-thumb img{width:100%;height:100%;object-fit:contain}
.candidate-name{font-size:13px;line-height:1.35;font-weight:650;overflow-wrap:anywhere}
.candidate-score{font-size:15px;font-weight:800;color:var(--green);margin-top:auto}
@media(max-width:520px){#candidates{grid-auto-columns:calc((100% - 8px)/2)}#detection .specimen{grid-template-columns:1fr 1fr}#detection .image-box{max-width:170px}}
@media(max-width:350px){#detection .specimen{grid-template-columns:1fr}}
`;
document.head.append(carouselStyle);
const oldHeading=$('candidates').previousElementSibling;
const toolbar=document.createElement('div');toolbar.className='candidate-toolbar';
const title=document.createElement('h4');title.id='candidate-title';title.textContent='Likely species';toolbar.append(title);
const nav=document.createElement('div');nav.className='candidate-controls';
const prev=document.createElement('button'),next=document.createElement('button');
for(const [btn,text,label] of [[prev,'‹','Previous species'],[next,'›','Next species']]){btn.type='button';btn.textContent=text;btn.setAttribute('aria-label',label);nav.append(btn)}
toolbar.append(nav);oldHeading.replaceWith(toolbar);
const track=$('candidates');track.setAttribute('aria-labelledby','candidate-title');
const imageRequests=new WeakMap();
let selectedSpecies=[],activeIndex=0;
async function resolveImage(spec){
 if(spec.scientific==='Kaloula pulchra')return {url:'https://upload.wikimedia.org/wikipedia/commons/6/63/Kaloula_pulchra_1.jpg',link:'https://commons.wikimedia.org/wiki/File:Kaloula_pulchra_1.jpg',label:'Photo: HAH · CC BY 2.5'};
 if(spec.group!=='Aves')return null;
 try{stickersPromise??=get(STICKERS+'data/stickers.json').then(r=>r.json()).catch(e=>{stickersPromise=null;throw e});let idx=await stickersPromise;let match=idx.stickers.find(x=>x.scientificName.toLowerCase()===spec.scientific.toLowerCase());if(match)return {url:STICKERS+match.file,link:match.page,label:'AI illustration: Huashu Bird Sticker · CC BY 4.0'}}catch(e){}
 return null;
}
async function imageFor(spec,image,missing,credit){
 const token={};imageRequests.set(image,token);
 image.hidden=true;image.removeAttribute('src');missing.hidden=false;missing.textContent='Loading image…';if(credit)credit.hidden=true;
 const asset=await resolveImage(spec);if(imageRequests.get(image)!==token)return;
 if(!asset){missing.textContent='Image not available';return}
 image.alt=credit?spec.common+' reference image':'';
 image.onload=()=>{if(imageRequests.get(image)!==token)return;image.hidden=false;missing.hidden=true;if(credit){credit.href=asset.link;credit.textContent=asset.label;credit.hidden=false}};
 image.onerror=()=>{if(imageRequests.get(image)!==token)return;image.hidden=true;missing.hidden=false;missing.textContent='Image not available';if(credit)credit.hidden=true};
 image.src=asset.url;
}
function showCandidate(index,scroll=false){
 if(index<0||index>=selectedSpecies.length)return;
 activeIndex=index;const spec=selectedSpecies[index];
 $('group').textContent=(spec.group==='Aves'?'BIRD':'AMPHIBIAN')+(index===0?' · TOP MATCH':' · CANDIDATE');
 $('common').textContent=spec.common;$('scientific').textContent=spec.scientific;$('score').textContent=Math.round(spec.score*100)+'%';
 const cards=track.querySelectorAll('.candidate-card');cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(i===index)));
 prev.disabled=index===0;next.disabled=index===selectedSpecies.length-1;
 if(scroll&&cards[index])cards[index].scrollIntoView({behavior:'smooth',block:'nearest',inline:'nearest'});
 void imageFor(spec,$('species-image'),$('missing-image'),$('image-credit'));
}
prev.onclick=()=>showCandidate(activeIndex-1,true);next.onclick=()=>showCandidate(activeIndex+1,true);
async function render(data){
 const labels=await labelsPromise;
 const valid=labels.filter(l=>['Aves','Amphibia'].includes(l.group)).map(l=>({...l,score:data.scores[l.index]})).filter(l=>Number.isFinite(l.score)&&l.score>=THRESHOLD).sort((a,b)=>b.score-a.score);
 if(!valid.length){selectedSpecies=[];track.replaceChildren();noMatch();return}
 selectedSpecies=valid;track.replaceChildren();track.scrollLeft=0;
 title.textContent=valid.length+' candidate'+(valid.length===1?'':'s')+' · select to explore';nav.hidden=valid.length===1;
 valid.forEach((spec,index)=>{
  const li=document.createElement('li'),card=document.createElement('button');card.className='candidate-card';card.type='button';
  card.setAttribute('aria-label',spec.common+', '+Math.round(spec.score*100)+' percent model score');card.setAttribute('aria-pressed','false');
  const thumb=document.createElement('span');thumb.className='candidate-thumb';const img=document.createElement('img');img.loading='eager';img.decoding='async';const missing=document.createElement('span');thumb.append(img,missing);
  const name=document.createElement('span');name.className='candidate-name';name.textContent=spec.common;
  const score=document.createElement('span');score.className='candidate-score';score.textContent=Math.round(spec.score*100)+'%';
  card.append(thumb,name,score);li.append(card);track.append(li);card.onclick=()=>showCandidate(index);
  void imageFor(spec,img,missing);
 });
 $('placeholder').hidden=true;$('detection').hidden=false;showCandidate(0);
 status('Analysis complete · '+data.active+' sound windows analysed · '+valid.length+' candidate'+(valid.length===1?'':'s')+'.');
}
$('analyze').onclick=async()=>{
 if(!choice||busy)return;
 resetUI(false);$('progress').value=0;$('detection').hidden=true;$('placeholder').hidden=false;status('Preparing audio…');
 try{
 labelsPromise??=loadLabels().catch(e=>{labelsPromise=null;throw e});await labelsPromise;
 const audio=await decode(choice);worker??=new Worker('worker.js',{type:'module'});
 worker.onmessage=async({data})=>{if(data.type==='status')status(data.text);if(data.type==='progress'){status('Analysing recording · '+data.count+' of '+data.total+' windows');$('progress').value=100*data.count/data.total}if(data.type==='error'){status('Analysis failed: '+data.text);worker.terminate();worker=null;resetUI(true)}if(data.type==='result'){try{await render(data)}catch(e){status('Result error: '+e.message)}finally{resetUI(true)}}};
 worker.onerror=e=>{status('Model could not run: '+(e.message||'Browser runtime could not start. Try reloading the page.'));worker.terminate();worker=null;resetUI(true)};
 worker.postMessage({audio},[audio.buffer]);
 }catch(e){status('Unable to analyse: '+e.message);resetUI(true)}
};
