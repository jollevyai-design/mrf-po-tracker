(() => {
"use strict";
const DB_NAME="mrf-po-tracker-offline-v2", STORE="records";
let db, records=[], currentFilter="all", activeViewId=null, draftFiles=[];
const $=id=>document.getElementById(id);
const toast=(msg)=>{const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)};
const makeId=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id"})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function allRecords(){return new Promise((resolve,reject)=>{const req=db.transaction(STORE).objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)})}
function putRecord(r){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(r);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function removeRecord(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function clearStore(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
const fmtDate=s=>s?new Date(s+"T00:00:00").toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"No delivery date";
function safe(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 const q=$("searchInput").value.trim().toLowerCase();
 const filtered=records.filter(r=>(currentFilter==="all"||r.status===currentFilter)&&[r.mrf,r.po,r.notes].join(" ").toLowerCase().includes(q));
 $("totalCount").textContent=records.length;
 $("pendingCount").textContent=records.filter(r=>r.status!=="delivered").length;
 $("deliveredCount").textContent=records.filter(r=>r.status==="delivered").length;
 $("recordsList").innerHTML=filtered.length?filtered.sort((a,b)=>(b.updated||0)-(a.updated||0)).map(r=>`
 <article class="record-card">
  <div class="record-main"><strong>${safe(r.mrf)}</strong><div class="sub">PO: ${safe(r.po||"—")} · ${safe(fmtDate(r.date))}</div><div style="margin-top:8px"><span class="status ${r.status}">${r.status}</span> ${r.files?.length?`<span class="sub"> · ${r.files.length} attachment(s)</span>`:""}</div></div>
  <div class="card-actions"><button class="mini-btn" data-view="${r.id}">View</button><button class="mini-btn" data-edit="${r.id}">Edit</button></div>
 </article>`).join(""):`<div class="empty">${q||currentFilter!=="all"?"No matching records.":"No records yet. Tap “Add record” to get started."}</div>`;
 const today=new Date();today.setHours(0,0,0,0);
 const upcoming=records.filter(r=>r.date&&r.status!=="delivered").sort((a,b)=>a.date.localeCompare(b.date));
 $("remindersList").innerHTML=upcoming.length?upcoming.map(r=>{const d=new Date(r.date+"T00:00:00");const late=d<today;return `<div class="reminder-item"><span><strong>${safe(r.mrf)}</strong><br><span class="small muted">PO: ${safe(r.po||"—")}</span></span><span class="${late?"overdue":""}">${late?"Overdue · ":""}${safe(fmtDate(r.date))}</span></div>`}).join(""):`<p class="empty">No delivery dates to show.</p>`;
}
function resetForm(){ $("recordForm").reset();$("recordId").value="";$("dialogTitle").textContent="Add record";draftFiles=[];renderDraftFiles();$("formMessage").textContent=""}
function renderDraftFiles(){ $("attachmentList").innerHTML=draftFiles.map((f,i)=>`<div class="attachment-chip"><span>${safe(f.name)} (${Math.max(1,Math.round(f.size/1024))} KB)</span><button type="button" data-remove-file="${i}">Remove</button></div>`).join("")||""}
function openNew(){resetForm();$("recordDialog").showModal()}
function editRecord(id){const r=records.find(x=>x.id===id);if(!r)return;resetForm();$("recordId").value=r.id;$("mrfNumber").value=r.mrf;$("poNumber").value=r.po||"";$("deliveryDate").value=r.date||"";$("status").value=r.status;$("notes").value=r.notes||"";draftFiles=(r.files||[]).slice();renderDraftFiles();$("dialogTitle").textContent="Edit record";$("recordDialog").showModal()}
async function saveRecord(e){e.preventDefault();const mrf=$("mrfNumber").value.trim();if(!mrf){toast("Enter an MRF number.");return}const id=$("recordId").value||makeId();const old=records.find(r=>r.id===id);const r={id,mrf,po:$("poNumber").value.trim(),date:$("deliveryDate").value,status:$("status").value,notes:$("notes").value.trim(),files:draftFiles,created:old?.created||Date.now(),updated:Date.now()};try{await putRecord(r);await refresh();$("recordDialog").close();toast("Record saved on this iPhone.")}catch(err){console.error(err);toast("Could not save. Storage may be full.")}}
async function refresh(){records=await allRecords();render()}
function showView(id){const r=records.find(x=>x.id===id);if(!r)return;activeViewId=id;$("viewContent").innerHTML=`
 <div class="view-row"><small>MRF Number</small><strong>${safe(r.mrf)}</strong></div>
 <div class="view-row"><small>PO Number</small><strong>${safe(r.po||"—")}</strong></div>
 <div class="view-row"><small>Delivery Date</small><strong>${safe(fmtDate(r.date))}</strong></div>
 <div class="view-row"><small>Status</small><strong>${safe(r.status)}</strong></div>
 <div class="view-row"><small>Notes</small><strong>${safe(r.notes||"—")}</strong></div>
 <div class="view-row"><small>Attachments</small>${(r.files||[]).map((f,i)=>`<div class="attachment-chip"><span>${safe(f.name)}</span><button type="button" data-open-file="${i}">Open</button></div>`).join("")||"<strong>None</strong>"}</div>`;
 $("viewDialog").showModal()}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function csvExport(){if(!records.length){toast("There are no records to export.");return}const rows=[["MRF Number","PO Number","Delivery Date","Status","Notes","Attachment Names"],...records.map(r=>[r.mrf,r.po,r.date,r.status,r.notes,(r.files||[]).map(f=>f.name).join("; ")])];const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");downloadBlob(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),"mrf-po-records.csv");toast("CSV export created.")}
// Self-contained ZIP support (STORE method; no network/library dependency).
const enc=new TextEncoder(), dec=new TextDecoder();
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function joinBytes(parts){const n=parts.reduce((a,b)=>a+b.length,0),out=new Uint8Array(n);let p=0;for(const b of parts){out.set(b,p);p+=b.length}return out}
function zipMake(files){const local=[],central=[];let offset=0;for(const f of files){const name=enc.encode(f.name),data=f.data,crc=crc32(data),lh=new Uint8Array(30+name.length),lv=new DataView(lh.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);lh.set(name,30);local.push(lh,data);const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);ch.set(name,46);central.push(ch);offset+=lh.length+data.length}const cd=joinBytes(central),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,cd.length,true);v.setUint32(16,offset,true);return joinBytes([...local,cd,end])}
function zipRead(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let eocd=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--){if(v.getUint32(i,true)===0x06054b50){eocd=i;break}}if(eocd<0)throw Error("ZIP directory missing");const count=v.getUint16(eocd+10,true),start=v.getUint32(eocd+16,true),out={};let p=start;for(let i=0;i<count;i++){if(v.getUint32(p,true)!==0x02014b50)throw Error("Invalid ZIP entry");const method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true),name=dec.decode(bytes.slice(p+46,p+46+nl));if(method!==0)throw Error("Unsupported ZIP compression");const lp=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),data=bytes.slice(lp,lp+size);if(crc32(data)!==crc)throw Error("ZIP checksum failed");out[name]=data;p+=46+nl+el+cl}return out}
async function backup(){try{const files=[],exportRecords=[];let attachmentCount=0;for(const r of records){const copy={...r,files:[]};for(let i=0;i<(r.files||[]).length;i++){const f=r.files[i],blob=f.blob;if(!(blob instanceof Blob))throw Error(`Attachment data missing for MRF ${r.mrf}: ${f.name}`);const path=`attachments/${safeZipPart(r.mrf)}/${i+1}-${safeZipPart(f.name||"document")}`;files.push({name:path,data:new Uint8Array(await blob.arrayBuffer())});copy.files.push({name:f.name,type:f.type||blob.type||"application/octet-stream",size:f.size||blob.size,zipPath:path});attachmentCount++}exportRecords.push(copy)}const manifest={app:"MRF & PO Tracker Offline",backupFormat:1,appVersion:2,exportedAt:new Date().toISOString(),recordCount:exportRecords.length,attachmentCount,records:exportRecords};files.unshift({name:"manifest.json",data:enc.encode(JSON.stringify(manifest))});downloadBlob(new Blob([zipMake(files)],{type:"application/zip"}),"mrf-po-complete-backup.zip");toast(`Complete backup created: ${records.length} records, ${attachmentCount} attachments.`)}catch(e){console.error(e);toast(e.message||"Could not create complete backup.")}}
function safeZipPart(s){return String(s||"file").replace(/[^a-z0-9._-]/gi,"_").slice(0,80)||"file"}
async function restore(file){try{let data;if(file.name.toLowerCase().endsWith(".zip")){const entries=zipRead(new Uint8Array(await file.arrayBuffer()));const m=entries["manifest.json"];if(!m)throw Error("Backup manifest missing");data=JSON.parse(dec.decode(m));if(!Array.isArray(data.records))throw Error("Invalid backup");for(const r of data.records){for(const f of (r.files||[])){if(f.zipPath){const b=entries[f.zipPath];if(!b)throw Error(`Missing attachment: ${f.name}`);f.blob=new Blob([b],{type:f.type||"application/octet-stream"});delete f.zipPath}else if(!(f.blob instanceof Blob))throw Error(`Attachment missing for MRF ${r.mrf}`)}}}else{data=JSON.parse(await file.text());if(!Array.isArray(data.records))throw Error("Invalid backup");if(data.records.some(r=>(r.files||[]).some(f=>!(f.blob instanceof Blob))))throw Error("This older JSON backup does not contain actual attachment data. Use a complete ZIP backup.")}if(!confirm(`Restore ${data.records.length} records and their attachments? This will replace records currently on this iPhone.`))return;await clearStore();for(const r of data.records){if(r.id&&r.mrf)await putRecord(r)}await refresh();toast("Complete backup restored.")}catch(e){console.error(e);toast(e.message||"That backup file could not be restored.")}}
function openAttachment(file){if(!file)return;const url=URL.createObjectURL(file.blob);const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
$("newRecordBtn").addEventListener("click",openNew);
$("closeDialog").addEventListener("click",()=>$("recordDialog").close());
$("cancelBtn").addEventListener("click",()=>$("recordDialog").close());
$("recordForm").addEventListener("submit",saveRecord);
$("searchInput").addEventListener("input",render);
document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));render()}));
$("recordsList").addEventListener("click",e=>{const v=e.target.closest("[data-view]");const ed=e.target.closest("[data-edit]");if(v)showView(v.dataset.view);if(ed)editRecord(ed.dataset.edit)});
$("attachmentList").addEventListener("click",e=>{const b=e.target.closest("[data-remove-file]");if(b){draftFiles.splice(Number(b.dataset.removeFile),1);renderDraftFiles()}});
async function addFiles(list){for(const f of Array.from(list||[])){if(!["application/pdf"].includes(f.type)&&!f.type.startsWith("image/")){toast("Only PDF and image files are supported.");continue}draftFiles.push({name:f.name,type:f.type,size:f.size,blob:f})}renderDraftFiles()}
$("attachments").addEventListener("change",e=>{addFiles(e.target.files);e.target.value=""});
$("cameraInput").addEventListener("change",e=>{addFiles(e.target.files);e.target.value=""});
$("exportBtn").addEventListener("click",csvExport);
$("backupBtn").addEventListener("click",backup);
$("importBtn").addEventListener("click",()=>$("restoreFile").click());
$("restoreFile").addEventListener("change",e=>{if(e.target.files[0])restore(e.target.files[0]);e.target.value=""});
$("clearBtn").addEventListener("click",async()=>{if(confirm("Permanently delete all records stored in this app on this iPhone? Export a backup first if needed.")){await clearStore();await refresh();toast("All records deleted.")}});
$("closeView").addEventListener("click",()=>$("viewDialog").close());
$("viewCloseBtn").addEventListener("click",()=>$("viewDialog").close());
$("editFromView").addEventListener("click",()=>{const id=activeViewId;$("viewDialog").close();editRecord(id)});
$("deleteFromView").addEventListener("click",async()=>{if(activeViewId&&confirm("Delete this record and its attachments?")){await removeRecord(activeViewId);$("viewDialog").close();await refresh();toast("Record deleted.")}});
$("viewContent").addEventListener("click",e=>{const b=e.target.closest("[data-open-file]");if(!b)return;const r=records.find(x=>x.id===activeViewId);openAttachment(r?.files?.[Number(b.dataset.openFile)])});
(async()=>{try{db=await openDB();await refresh();if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Offline cache registration failed",err))}}catch(e){console.error(e);toast("Your browser storage could not start. Open this app in Safari.")}})();
})();