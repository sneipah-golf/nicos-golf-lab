/* Local file exchange with ChatGPT. No service, credentials or network calls. */
'use strict';
const chatTransfer = (() => {
  const EXPORT = 'nicos-golf-lab-chatgpt-export', RETURN = 'nicos-golf-lab-chatgpt-return';
  const labels = {pending:'Te verwerken', exported:'Geëxporteerd', processed:'Verwerkt'};
  const uuid = () => crypto.randomUUID();
  const validMeta = m => !!m && typeof m.revision === 'string' && m.revision.length > 0 &&
    m.revision.length <= 100 && ['pending','exported','processed'].includes(m.status) &&
    (m.status === 'pending' ? m.batchId === undefined : typeof m.batchId === 'string' && m.batchId.length > 0 && m.batchId.length <= 100);
  const fields = n => ({id:n.id,date:n.date,subject:n.subject,title:n.title,text:n.text,image:n.image});
  const sameContent = (a,b) => !!a && !!b && JSON.stringify(fields(a)) === JSON.stringify(fields(b));
  const status = n => validMeta(n.chatgpt) ? n.chatgpt.status :
    (isPending(n) || (isSwing(n) && !swingData(n).result.trim()) ? 'pending' : 'processed');
  const label = n => labels[status(n)];
  const changed = (next,old) => {
    if(sameContent(next,old)) return old.chatgpt ? {...next,chatgpt:old.chatgpt} : next;
    return {...next,chatgpt:{revision:uuid(),status:'pending'}};
  };
  const prepare = (notes,batchId) => notes.map(n => ({
    ...n,chatgpt:{revision:validMeta(n.chatgpt)&&status(n)!=='processed'?n.chatgpt.revision:uuid(),status:'exported',batchId}
  }));
  const items = (notes) => notes.map(n => {
    const base={id:n.id,revision:n.chatgpt.revision,kind:isSwing(n)?'swing':'note',date:n.date};
    return isSwing(n)?{...base,analysis:swingData(n),videos:[]}:{
      ...base,note:{title:n.title,subject:n.subject,text:n.text,image:isPending(n)?null:n.image}
    };
  });
  const instructions = [
    'Verwerk alleen de aangeleverde onderdelen en hun exacte revisies. Gebruik de actuele projectbronnen als context.',
    'Vraag eerst goedkeuring voor aangepaste lesteksten en illustraties. Bij ontbrekende video: analyseer niet alsof je beelden hebt gezien.',
    'Retourneer alleen daadwerkelijk verwerkte onderdelen, met exact dezelfde batchId, id en revision; processed: true.',
    'Gebruik optioneel note: {title, subject, text, image} voor een goedgekeurde vervanging van een aantekening (image mag worden weggelaten om de bestaande te behouden).',
    'Gebruik optioneel result: "analyse..." voor een swinganalyse. Laat note/result weg voor uitsluitend een verwerkingsbevestiging.',
    'Maak chatgpt-retour.json; bij nieuwe illustraties mag dit in een ZIP met relatieve beeldpaden. Geen routines, verwijderingen of nieuwe IDs in dit retourbestand.',
    'Aanvullende nieuwe aantekeningen en routines kunnen via het bestaande golfboekje.json-importformaat worden aangeleverd.'
  ];
  const manifest = (batchId, rows) => ({format:EXPORT,version:1,batchId,exportedAt:new Date().toISOString(),items:rows,instructions,
    returnFormat:{format:RETURN,version:1,batchId,items:rows.slice(0,1).map(r=>({id:r.id,revision:r.revision,processed:true}))}});
  const readme = 'Nico’s Golf Lab — uitwisseling met ChatGPT\n\n'+instructions.map((s,i)=>(i+1)+'. '+s).join('\n')+
    '\n\nUpload chatgpt-export.json en desgewenst de video’s in je Golf-project. Als ChatGPT de ZIP-video’s niet kan lezen, voeg ze apart toe.\n';
  const checkId = v => typeof v==='string' && v.length>0 && v.length<=200;
  async function parseReturn(data,files) {
    if(!data || data.format!==RETURN || data.version!==1 || !checkId(data.batchId) ||
      !Array.isArray(data.items) || data.items.length>1000) throw Error('Ongeldig ChatGPT-retourbestand.');
    const seen=new Set(), rows=[];
    for(const row of data.items) {
      if(!row || !checkId(row.id) || !checkId(row.revision) || row.processed!==true || seen.has(row.id)) throw Error('Ontbrekende of dubbele ID/revisie, of geen verwerkingsbevestiging.');
      if(row.note!==undefined && row.result!==undefined) throw Error('Kies aantekening óf swingresultaat per ID.');
      seen.add(row.id);
      let item={id:row.id,revision:row.revision};
      if(row.note!==undefined) {
        const n=row.note;
        if(!n || typeof n.title!=='string' || !n.title.trim() || n.title===pendingLabel || n.title===swingMarker ||
          !subjects.includes(n.subject) || typeof n.text!=='string' || !n.text.trim()) throw Error('Een aangepaste aantekening is ongeldig.');
        let image=n.image;
        if(image!==undefined) {
          if(files && files.has(image)) {
            const mime=/\.png$/i.test(image)?'image/png':/\.jpe?g$/i.test(image)?'image/jpeg':/\.webp$/i.test(image)?'image/webp':/\.gif$/i.test(image)?'image/gif':'';
            if(!mime)throw Error('Onbekend beeldformaat.');
            image=await fileData(new Blob([files.get(image)],{type:mime}));
          }
          if(!imgOkay(image))throw Error('Een retourillustratie is ongeldig.');
        }
        item.note={title:n.title.trim(),subject:n.subject,text:n.text.trim(),...(image===undefined?{}:{image})};
      }
      if(row.result!==undefined) {
        if(typeof row.result!=='string'||!row.result.trim()||row.result.length>20000)throw Error('Ongeldig analyseresultaat.');
        item.result=row.result.trim();
      }
      rows.push(item);
    }
    return {batchId:data.batchId,items:rows};
  }
  function planReturn(data,current) {
    const byId=new Map(current.notes.map(n=>[n.id,n])), accepted=[], ignored=[];
    let revision=current.revision||0, contentChanged=false;
    for(const item of data.items) {
      const n=byId.get(item.id), m=n?.chatgpt;
      let reason='';
      if(!n) reason='ID niet gevonden (mogelijk verwijderd)';
      else if(!validMeta(m)||m.revision!==item.revision||m.batchId!==data.batchId)reason='Andere revisie of export; niet overschreven';
      else if(m.status==='processed')reason='Al verwerkt';
      else if(m.status!=='exported')reason='Niet geëxporteerd';
      else if((item.note&&isSwing(n))||(item.result!==undefined&&!isSwing(n)))reason='Type komt niet overeen';
      if(reason){ignored.push({id:item.id,title:n?(isSwing(n)?swingData(n).category:noteTitle(n)):item.id,reason});continue}
      let next={...n};
      if(item.note)next={...next,...item.note};
      if(item.result!==undefined)next={...next,text:JSON.stringify({...swingData(n),result:item.result})};
      if(!isSwing(n)&&!sameContent(n,next))contentChanged=true;
      next.chatgpt={...m,status:'processed'};
      byId.set(n.id,next);accepted.push({old:n,next,changed:!sameContent(n,next)});
    }
    return {next:{...current,notes:current.notes.map(n=>byId.get(n.id)),revision:revision+(contentChanged?1:0)},accepted,ignored};
  }
  // ZIP (stored entries, UTF-8 filenames, CRC32). Blobs remain local; no dependency or compression service.
  const table = Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
  async function crc32(blob) {
    let c=0xffffffff;
    for(let i=0;i<blob.size;i+=1024*1024) {
      const b=new Uint8Array(await blob.slice(i,i+1024*1024).arrayBuffer());
      for(let j=0;j<b.length;j++)c=table[(c^b[j])&255]^(c>>>8);
    }
    return (c^0xffffffff)>>>0;
  }
  async function zip(entries) {
    if(entries.length>1000||entries.reduce((s,e)=>s+e.blob.size,0)>512*1024*1024)throw Error('ZIP te groot (maximaal 512 MB). Selecteer minder analyses.');
    const chunks=[],central=[];let offset=0,centralSize=0;
    const enc=new TextEncoder();
    for(const e of entries) {
      const name=enc.encode(e.name), crc=await crc32(e.blob);
      const local=new Uint8Array(30+name.length), l=new DataView(local.buffer);
      l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x0800,true);
      l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,e.blob.size,true);l.setUint32(22,e.blob.size,true);l.setUint16(26,name.length,true);local.set(name,30);
      const dir=new Uint8Array(46+name.length), d=new DataView(dir.buffer);
      d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x0800,true);d.setUint16(14,33,true);
      d.setUint32(16,crc,true);d.setUint32(20,e.blob.size,true);d.setUint32(24,e.blob.size,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);dir.set(name,46);
      chunks.push(local,e.blob);central.push(dir);offset+=local.length+e.blob.size;centralSize+=dir.length;
    }
    const end=new Uint8Array(22), v=new DataView(end.buffer);
    v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
    return new Blob([...chunks,...central,end],{type:'application/zip'});
  }
  function pageHtml() {
    const sorted=[...state.notes].sort((a,b)=>b.date.localeCompare(a.date));
    const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,sorted.filter(n=>status(n)===k).length]));
    const section=(k)=>sorted.filter(n=>status(n)===k).map(n=>'<label class="transfer-choice"><input type="checkbox" class="transfer-item" value="'+esc(n.id)+'" '+(k==='pending'?'checked':'')+'><span>'+esc(isSwing(n)?'Swinganalyse · '+swingData(n).category:noteTitle(n))+'<small class="sub">'+esc(fmt(n.date))+'</small></span></label>').join('');
    return head('Exporteren naar ChatGPT')+'<p>Exporteer de geselecteerde onderdelen, verwerk ze in ChatGPT en importeer het retourbestand. Zonder API.</p>'+
      '<div class="notice">'+Object.keys(labels).map(k=>esc(labels[k])+': <strong>'+counts[k]+'</strong>').join(' · ')+'</div>'+
      (counts.pending?'<h3>Te verwerken</h3>'+section('pending'):'<p class="muted">Geen nieuwe of gewijzigde onderdelen.</p>')+
      (counts.exported?'<details><summary>Geëxporteerd ('+counts.exported+') – opnieuw exporteren</summary>'+section('exported')+'</details>':'')+
      (counts.processed?'<details><summary>Verwerkt ('+counts.processed+') – opnieuw laten verwerken</summary>'+section('processed')+'</details>':'')+
      '<label class="transfer-choice"><input id="transfer-videos" type="checkbox"><span>Lokale swingvideo’s meenemen (ZIP)</span></label>'+
      '<p class="muted">Zonder video’s krijg je een JSON-bestand. Video’s zijn alleen beschikbaar op het apparaat waarop ze zijn gekoppeld. Je kiest zelf wat je deelt.</p>'+
      '<button class="btn solid" id="transfer-export">Selectie exporteren</button><div id="transfer-message" role="status"></div>'+
      '<button class="btn" data-go="import">Retourbestand importeren</button>';
  }
  async function exportSelected() {
    const button=document.getElementById('transfer-export'), msg=document.getElementById('transfer-message');
    const ids=new Set([...document.querySelectorAll('.transfer-item:checked')].map(e=>e.value));
    const originals=state.notes.filter(n=>ids.has(n.id));
    if(!originals.length){msg.textContent='Selecteer minstens één onderdeel.';return}
    const include=!!document.getElementById('transfer-videos').checked;
    button.disabled=true;msg.textContent='Exportbestand voorbereiden…';
    try {
      const batchId=uuid(), prepared=prepare(originals,batchId), rows=items(prepared), attachments=[];
      let missing=0;
      for(let index=0;index<rows.length;index++){
        const row=rows[index];if(row.kind!=='swing')continue;
        if(!include){row.videos=[{status:'not-requested'}];continue}
        let clips;
        try{clips=await swingStore('get',row.id)}catch{}
        let found=0;
        for(let i=0;i<2;i++){
          const clip=clips?.[i];if(!(clip instanceof Blob)||!clip.size)continue;
          const view=i===0?'vooraanzicht':'zijaanzicht';
          const ext=(clip.name||'').match(/\.([a-zA-Z0-9]{1,6})$/)?.[1]?.toLowerCase() ||
            ({'video/quicktime':'mov','video/webm':'webm','video/mp4':'mp4'}[clip.type]||'video');
          const path='videos/'+(index+1)+'-'+view+'.'+ext;
          row.videos.push({view,path,status:'included',type:clip.type||'video/*',size:clip.size});
          attachments.push({name:path,blob:clip});found++;
        }
        if(!found){missing++;row.videos.push({status:'not-available-on-device'})}
      }
      if(missing&&!confirm('Bij '+missing+' swinganalyse(s) zijn geen lokale video’s gevonden. Toch exporteren?')) {msg.textContent='Export geannuleerd.';return}
      const json=new Blob([JSON.stringify(manifest(batchId,rows),null,2)],{type:'application/json'});
      const blob=include?await zip([{name:'chatgpt-export.json',blob:json},{name:'LEES-MIJ.txt',blob:new Blob([readme])},...attachments]):json;
      if(page!=='transfer')return;
      // Do not mark a newer revision or a deleted record as exported while ZIP creation was running.
      if(originals.some(n=>JSON.stringify(n)!==JSON.stringify(state.notes.find(v=>v.id===n.id))))throw Error('Gegevens zijn intussen gewijzigd. Vernieuw de selectie.');
      const map=new Map(prepared.map(n=>[n.id,n]));
      if(!persist({...state,notes:state.notes.map(n=>map.get(n.id)||n)}))throw Error('Status kon niet worden opgeslagen; probeer opnieuw.');
      const url=URL.createObjectURL(blob), a=document.createElement('a');
      a.href=url;a.download='GolfLab-ChatGPT-'+today()+'-'+batchId.slice(0,8)+(include?'.zip':'.json');
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      render();notify('Download aangevraagd · '+prepared.length+' geëxporteerd');
    }catch(e){if(msg.isConnected)msg.textContent='Export mislukt: '+e.message;else notify('Export mislukt: '+e.message)}
    finally{button.disabled=false}
  }
  function returnPreview(data,preview) {
    const plan=planReturn(data,state);
    const display=n=>isSwing(n)?'Swinganalyse · '+swingData(n).category:noteTitle(n);
    preview.innerHTML='<div class="notice">'+plan.accepted.length+' te bevestigen · '+plan.ignored.length+' overgeslagen</div>'+
      plan.accepted.map(({old,next,changed})=>'<article class="note"><h3>'+esc(display(next))+'</h3><div class="meta">'+esc(fmt(next.date))+' · '+(changed?'Inhoud wijzigen':'Alleen status bevestigen')+'</div>'+
        (changed?'<details><summary>Wijziging bekijken</summary><p><strong>Huidig</strong></p><p>'+esc(isSwing(old)?swingData(old).result:old.text)+'</p><p><strong>Voorgesteld</strong></p><p>'+esc(isSwing(next)?swingData(next).result:next.text)+'</p>'+(!isSwing(next)&&imgOkay(next.image)?draw(next):'')+'</details>':'')+'</article>').join('')+
      plan.ignored.map(i=>'<p class="muted">'+esc(i.title)+' — '+esc(i.reason)+'</p>').join('')+
      (plan.accepted.length?'<button class="btn solid" id="confirm-return">Akkoord en verwerken</button>':'');
    const btn=document.getElementById('confirm-return');
    if(btn)btn.onclick=()=>{
      const latest=planReturn(data,state);
      // Revalidate after preview, including intervening sync and edits.
      if(JSON.stringify(latest.accepted)!==JSON.stringify(plan.accepted)){returnPreview(data,preview);notify('Gegevens gewijzigd. Controleer het nieuwe overzicht.');return}
      if(persist(latest.next)){go('transfer');notify(latest.accepted.length+' verwerkt · '+latest.ignored.length+' overgeslagen')}
    };
  }
  return {EXPORT,RETURN,validMeta,fields,sameContent,status,label,changed,prepare,items,manifest,parseReturn,planReturn,zip,pageHtml,exportSelected,returnPreview};
})();
