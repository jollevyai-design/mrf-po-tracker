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
function replaceAllRecords(items){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");const store=tx.objectStore(STORE);store.clear();for(const item of items)store.put(item);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Restore transaction aborted"))})}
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
function bytesToBase64(bytes){let binary="";const chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));return btoa(binary)}
function base64ToBytes(value){const binary=atob(value);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes}
async function backup(){
 try{
  const complete=[];
  for(const r of records){const copy={...r,files:[]};for(const f of (r.files||[])){let encoded="";if(f.blob instanceof Blob)encoded=bytesToBase64(new Uint8Array(await f.blob.arrayBuffer()));copy.files.push({name:f.name||"attachment",type:f.type||f.blob?.type||"application/octet-stream",size:f.size||f.blob?.size||0,data:encoded})}complete.push(copy)}
  const payload={app:"MRF & PO Tracker Offline",version:3,backupType:"complete",exportedAt:new Date().toISOString(),recordCount:complete.length,records:complete};
  downloadBlob(new Blob([JSON.stringify(payload)],{type:"application/json"}),"mrf-po-complete-backup.json");toast("Complete backup created, including attachments.")
 }catch(err){console.error(err);toast("Backup failed. Check available iPhone storage and try again.")}
}
async function restore(file){
 try{
  const data=JSON.parse(await file.text());
  if(!Array.isArray(data.records)||!data.records.every(r=>r&&r.id&&r.mrf))throw Error("Invalid backup records");
  const restored=data.records.map(r=>({...r,files:(r.files||[]).map(f=>{
   if(f.data!==undefined){const bytes=base64ToBytes(f.data);return {name:f.name||"attachment",type:f.type||"application/octet-stream",size:f.size||bytes.byteLength,blob:new Blob([bytes],{type:f.type||"application/octet-stream"})}}
   return f;
  })}));
  const attachmentCount=restored.reduce((n,r)=>n+(r.files||[]).length,0);
  const prompt=`Restore ${restored.length} records and ${attachmentCount} attachments? This replaces the records currently in this app. Make sure you have a backup of the current data first.`;
  if(!confirm(prompt))return;
  await replaceAllRecords(restored);await refresh();toast("Backup restored and records verified.")
 }catch(e){console.error(e);toast("Restore failed. Your current records were not changed if the backup could not be read.")}
}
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