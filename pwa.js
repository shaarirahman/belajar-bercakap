// CMS 3.3 — PWA installation and participant backup (no external services).
(function(){
 const btn=document.getElementById('pwa-install'),status=document.getElementById('pwa-status'),help=document.getElementById('pwa-help');
 let promptEvent=null,offlineReady=false,installedThisSession=false;
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const installed=()=>standalone()||installedThisSession;
 function showStatus(){btn.textContent=installed()?'Aplikasi Telah Dipasang':'Pasang Aplikasi';btn.setAttribute('aria-expanded',String(!help.hidden));status.textContent=(standalone()?'Dibuka sebagai aplikasi. ':installedThisSession?'Pemasangan aplikasi selesai. ':'')+(navigator.onLine?'Dalam talian. ':'Tiada sambungan internet. ')+(offlineReady?'Nota offline sedia.':'Nota offline belum disahkan; buka dengan internet dahulu.');}
 function toggleHelp(){help.hidden=!help.hidden;showStatus();}
 const displayMode=window.matchMedia('(display-mode: standalone)');
 if(displayMode.addEventListener)displayMode.addEventListener('change',showStatus);else if(displayMode.addListener)displayMode.addListener(showStatus);
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;showStatus();});
 window.addEventListener('appinstalled',()=>{promptEvent=null;installedThisSession=true;help.hidden=true;showStatus();});
 btn.addEventListener('click',async()=>{if(promptEvent&&!installed()){const p=promptEvent;promptEvent=null;try{await p.prompt();await p.userChoice;}catch{help.hidden=false;}showStatus();}else{toggleHelp();}});
 window.addEventListener('online',showStatus);window.addEventListener('offline',showStatus);showStatus();
 if('serviceWorker' in navigator&&window.isSecureContext){window.addEventListener('load',async()=>{try{const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});function check(){offlineReady=!!reg.active;showStatus();}check();if(reg.installing)reg.installing.addEventListener('statechange',check);reg.addEventListener('updatefound',()=>{if(reg.installing)reg.installing.addEventListener('statechange',check);});navigator.serviceWorker.addEventListener('controllerchange',check);}catch(e){console.warn('PWA registration',e);showStatus();}});}
})();
const TRAINING_BACKUP_KEY='drmsar_belajarbercakap_v1';
const PRE_RESTORE_KEY=STORAGE_KEY+'_before_restore_v33';
let pendingTrainingRestore=null;
function validateTrainingBackup(doc){
 const obj=(x)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
 const fail=()=>{throw Error('Format atau kandungan fail latihan tidak sah.');};
 const fields=(x,allowed)=>{if(!obj(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail();};
 const str=x=>{if(typeof x!=='string'||x.length>200000)fail();return x;};
 const bool=x=>{if(typeof x!=='boolean')fail();return x;};
 const integer=(x,min,max)=>{if(!Number.isSafeInteger(x)||x<min||x>max)fail();return x;};
 if(!obj(doc)||doc.format!=='belajarbercakap-latihan'||doc.version!==1||![TRAINING_BACKUP_KEY,STORAGE_KEY,TRAINING_BACKUP_KEY+'_pwa_preview_v33'].includes(doc.storage_key))fail();
 const d=doc.data; fields(d,Object.keys(defaultState));
 for(const k of ['profile','confidenceChecks','rumus8x3','draft','fillers','siri28'])if(!Object.hasOwn(d,k))fail();
 const out=JSON.parse(JSON.stringify(defaultState));
 for(const group of ['profile','draft']){fields(d[group],Object.keys(defaultState[group]));for(const k of Object.keys(d[group]))out[group][k]=str(d[group][k]);}
 fields(d.confidenceChecks,CONFIDENCE_ITEMS.map(x=>x.id));for(const k of Object.keys(d.confidenceChecks))out.confidenceChecks[k]=bool(d.confidenceChecks[k]);
 fields(d.rumus8x3,RUMUS_8X3_DATA.map(x=>x.id));for(const [k,v] of Object.entries(d.rumus8x3)){fields(v,['level','note']);out.rumus8x3[k]={level:Object.hasOwn(v,'level')?integer(v.level,0,3):0,note:Object.hasOwn(v,'note')?str(v.note):''};}
 fields(d.fillers,Object.keys(defaultState.fillers));for(const k of Object.keys(d.fillers))out.fillers[k]=integer(d.fillers[k],0,Number.MAX_SAFE_INTEGER);
 fields(d.siri28,SIRI_28_DATA.map(x=>String(x.id)));for(const [k,v] of Object.entries(d.siri28)){fields(v,['title','date','evaluator','notes','completed','checks']);const r={title:'',date:'',evaluator:'',notes:'',completed:false,checks:[false,false,false,false]};for(const f of ['title','date','evaluator','notes'])if(Object.hasOwn(v,f))r[f]=str(v[f]);if(Object.hasOwn(v,'completed'))r.completed=bool(v.completed);if(Object.hasOwn(v,'checks')){if(!Array.isArray(v.checks)||v.checks.length!==4)fail();r.checks=v.checks.map(bool);}out.siri28[k]=r;}
 // Legacy number deliberately discarded. WhatsApp remains controlled by live CMS.
 if(Object.hasOwn(d,'drmsarWhatsapp'))str(d.drmsarWhatsapp);
 return out;
}
function trainingSummary(d){return 'Nama: '+(d.profile.name||'(Belum diisi)')+'\nKohort: '+(d.profile.cohort||'(Belum diisi)')+'\nKemahiran dikuasai: '+Object.values(d.rumus8x3).filter(x=>x.level===3).length+'/24\nUcapan selesai: '+Object.values(d.siri28).filter(x=>x.completed).length+'/28';}
function openTrainingRestore(){
 pendingTrainingRestore=null;
 showModal(`<h3 class="text-xl font-extrabold text-[#062152]">Restore latihan JSON</h3><p class="text-sm mt-3">Fail CMS 3.2 atau 3.3 akan disemak sebelum import. Import menggantikan keseluruhan rekod peranti ini, bukan menggabungkan rekod. Pastikan fail milik anda sendiri.</p><div class="my-3 flex flex-wrap gap-2"><button type="button" onclick="downloadTrainingBackup()" class="px-3 py-2 bg-blue-50 rounded-lg font-bold">Backup rekod semasa</button><button type="button" onclick="downloadPreRestoreBackup()" class="px-3 py-2 bg-blue-50 rounded-lg font-bold">Salinan sebelum restore terakhir</button></div><label for="restore-file" class="block font-bold text-sm">Pilih fail latihan (.json, maksimum 2 MB)</label><input id="restore-file" type="file" accept=".json,application/json" class="block w-full my-2 text-sm"><pre id="restore-preview" role="status" class="whitespace-pre-wrap break-words bg-slate-50 rounded-lg p-3 text-sm">Belum ada fail dipilih.</pre><label class="flex gap-2 items-start my-3 text-sm"><input id="restore-confirm" type="checkbox" disabled> Saya telah semak rekod dan bersetuju menggantikan rekod semasa.</label><div class="flex flex-wrap gap-2"><button type="button" id="restore-apply" disabled class="px-4 py-2 bg-[#0B3D91] text-white rounded-lg font-bold disabled:opacity-40">Restore rekod</button><button type="button" onclick="openExportModal()" class="px-4 py-2 rounded-lg bg-slate-100 font-bold">Batal</button></div>`);
 const file=document.getElementById('restore-file'),preview=document.getElementById('restore-preview'),check=document.getElementById('restore-confirm'),apply=document.getElementById('restore-apply');let seq=0;
 check.onchange=()=>{apply.disabled=!pendingTrainingRestore||!check.checked;};
 file.onchange=async()=>{const ticket=++seq;pendingTrainingRestore=null;check.checked=false;check.disabled=true;apply.disabled=true;try{const f=file.files[0];if(!f)throw Error('Pilih fail JSON.');if(f.size>2*1024*1024)throw Error('Fail melebihi 2 MB.');const doc=JSON.parse(await f.text());if(ticket!==seq||!file.isConnected)return;const incoming=validateTrainingBackup(doc);const raw=localStorage.getItem(STORAGE_KEY);if(trainingStorageBlocked)throw Error('Rekod semasa tidak boleh dibaca. Restore disekat; hubungi DrMSAR.');pendingTrainingRestore={incoming,raw};preview.textContent='REKOD SEMASA\n'+trainingSummary(appState)+'\n\nREKOD DARIPADA FAIL\n'+trainingSummary(incoming)+'\n\nImport akan menggantikan rekod semasa. Salinan tempatan sebelum restore akan dibuat.';check.disabled=false;}catch(e){if(ticket!==seq||!file.isConnected)return;preview.textContent='Fail tidak diterima: '+(e instanceof SyntaxError?'JSON tidak sah.':e.message);}};
 apply.onclick=()=>{if(!pendingTrainingRestore||!check.checked)return;try{if(localStorage.getItem(STORAGE_KEY)!==pendingTrainingRestore.raw)throw Error('Rekod semasa telah berubah. Buka semula Restore dan semak sekali lagi.');const current=pendingTrainingRestore.raw||JSON.stringify(appState);localStorage.setItem(PRE_RESTORE_KEY,current);localStorage.setItem(STORAGE_KEY,JSON.stringify(pendingTrainingRestore.incoming));appState=pendingTrainingRestore.incoming;pendingTrainingRestore=null;renderDashboard();renderRumusCards();renderBengkel();renderSiri28();updateProgressStats();openExportModal();showToast('Rekod latihan berjaya dipulihkan.');}catch(e){preview.textContent='Restore tidak berjaya: '+e.message;}};
}
function downloadPreRestoreBackup(){try{const raw=localStorage.getItem(PRE_RESTORE_KEY);if(!raw){showToast('Belum ada salinan sebelum restore.');return;}const backup={format:'belajarbercakap-latihan',version:1,storage_key:TRAINING_BACKUP_KEY,exported_at:new Date().toISOString(),data:JSON.parse(raw)};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='BelajarBercakap-Sebelum-Restore.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);showToast('Salinan sebelum restore dieksport.');}catch(e){showToast('Salinan sebelum restore gagal dieksport.');}}
