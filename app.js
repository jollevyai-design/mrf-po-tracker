/* MRF & PO Tracker — private single-owner PWA */
const $ = id => document.getElementById(id);
let supabase = null, user = null, records = [], selectedFile = null, refreshTimer = null, reminderTimer = null;
const statuses = ["Pending","Ordered","Partially Delivered","Delivered","Cancelled"];
const cfg = () => ({url:localStorage.getItem("mrfpo_url")||"",key:localStorage.getItem("mrfpo_key")||""});
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function showModal(id){$(id).classList.remove("hidden")}
function hideModal(id){$(id).classList.add("hidden")}
function dateOnly(v){if(!v)return "Not set";return new Date(v+"T00:00:00").toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})}
function escapeHTML(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function connect(){const c=cfg();if(!c.url||!c.key)return false;supabase=window.supabase.createClient(c.url,c.key);return true}
function setupOpen(){$("supabase-url").value=cfg().url;$("supabase-key").value=cfg().key;showModal("setup-modal")}
$("open-setup").onclick=setupOpen;$("edit-setup").onclick=setupOpen;
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>hideModal(b.dataset.close));
$("save-setup").onclick=()=>{const url=$("supabase-url").value.trim(),key=$("supabase-key").value.trim();if(!url.startsWith("https://")||!key){$("setup-message").textContent="Enter a valid project URL and public key.";return}localStorage.setItem("mrfpo_url",url);localStorage.setItem("mrfpo_key",key);$("setup-message").textContent="Saved. Reloading connection…";setTimeout(()=>location.reload(),500)};
async function init(){
  if(!connect()){setupOpen();return}
  const {data:{session}}=await supabase.auth.getSession();
  if(session){user=session.user;enterApp()}
}
$("sign-in").onclick=async()=>auth("signin");
$("sign-up").onclick=async()=>auth("signup");
async function auth(mode){
  if(!supabase&&!connect()){setupOpen();return}
  const email=$("email").value.trim(),password=$("password").value;
  if(!email||password.length<6){$("auth-message").textContent="Enter an email and password with at least 6 characters.";return}
  $("auth-message").textContent="Please wait…";
  const result=mode==="signup"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
  if(result.error){$("auth-message").textContent=result.error.message;return}
  if(result.data.session){user=result.data.user;enterApp()}else{$("auth-message").textContent="Account created. Check your email if confirmation is enabled, then sign in."}
}
$("sign-out").onclick=async()=>{await supabase.auth.signOut();user=null;records=[];clearInterval(refreshTimer);$("app").classList.add("hidden");$("login").classList.remove("hidden")};
function enterApp(){
  $("login").classList.add("hidden");$("app").classList.remove("hidden");$("account-email").textContent=user.email||"Private account";
  loadRecords();clearInterval(refreshTimer);refreshTimer=setInterval(loadRecords,30000);
  clearInterval(reminderTimer);reminderTimer=setInterval(checkReminders,60000);
}
async function loadRecords(){
  if(!supabase||!user)return;
  const {data,error}=await supabase.from("tracking_records").select("*").order("created_at",{ascending:false});
  if(error){toast(error.message);return}
  records=data||[];renderAll();checkReminders();
}
$("refresh").onclick=loadRecords;
function dueDate(r){return r.delivery_date?new Date(r.delivery_date+"T00:00:00"):null}
function isOverdue(r){const d=dueDate(r);return d&&d<new Date(new Date().toDateString())&&!["Delivered","Cancelled"].includes(r.status)}
function card(r){
 const ref=r.po_number||r.mrf_number||"Untitled record", due=r.delivery_date?dateOnly(r.delivery_date):"No delivery date";
 const cls=r.status==="Delivered"?"delivered":r.status==="Cancelled"?"cancelled":isOverdue(r)?"overdue":"";
 return `<article class="record-card"><div class="record-main"><div class="record-title">${escapeHTML(ref)}</div><div class="record-sub">${escapeHTML(r.supplier||r.description||"No supplier entered")}</div><div class="record-meta">MRF: ${escapeHTML(r.mrf_number||"—")} · Delivery: ${due}</div></div><span class="status ${cls}">${escapeHTML(isOverdue(r)?"Overdue":r.status)}</span><div class="record-actions"><button class="mini-btn" data-edit="${r.id}" aria-label="Edit">✎</button><button class="mini-btn" data-delete="${r.id}" aria-label="Delete">⌫</button></div></article>`;
}
function bindCards(root){root.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openRecord(records.find(r=>r.id===b.dataset.edit)));root.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRecord(b.dataset.delete))}
function renderAll(){
 $("stat-total").textContent=records.length;
 $("stat-pending").textContent=records.filter(r=>["Pending","Ordered","Partially Delivered"].includes(r.status)).length;
 $("stat-delivered").textContent=records.filter(r=>r.status==="Delivered").length;
 $("stat-overdue").textContent=records.filter(isOverdue).length;
 const watch=records.filter(r=>r.delivery_date&&!["Delivered","Cancelled"].includes(r.status)).sort((a,b)=>a.delivery_date.localeCompare(b.delivery_date)).slice(0,6);
 $("watchlist").innerHTML=watch.length?watch.map(card).join(""):'<div class="panel muted">No upcoming deliveries recorded.</div>';
 $("recent-list").innerHTML=records.slice(0,4).map(card).join("")||'<div class="panel muted">No records yet. Add your first MRF or PO.</div>';
 renderRecords();renderReports();bindCards($("watchlist"));bindCards($("recent-list"));
}
function renderRecords(){
 const q=$("search").value.toLowerCase(),f=$("status-filter").value;
 const list=records.filter(r=>(!f||r.status===f)&&[r.mrf_number,r.po_number,r.supplier,r.description,r.status].join(" ").toLowerCase().includes(q));
 $("records-list").innerHTML=list.map(card).join("")||'<div class="panel muted">No matching records found.</div>';bindCards($("records-list"));
}
$("search").oninput=renderRecords;$("status-filter").onchange=renderRecords;
function renderReports(){
 $("status-report").innerHTML=statuses.map(s=>{const n=records.filter(r=>r.status===s).length,p=records.length?n/records.length*100:0;return `<div class="report-row"><div>${escapeHTML(s)}<div class="bar"><span style="width:${p}%"></span></div></div><strong>${n}</strong></div>`}).join("");
 const overdue=records.filter(isOverdue).length,upcoming=records.filter(r=>r.delivery_date&&!isOverdue(r)&&!["Delivered","Cancelled"].includes(r.status)).length,delivered=records.filter(r=>r.status==="Delivered").length;
 $("delivery-report").innerHTML=`<div class="report-row"><span>Overdue deliveries</span><strong>${overdue}</strong></div><div class="report-row"><span>Upcoming / pending deliveries</span><strong>${upcoming}</strong></div><div class="report-row"><span>Delivered</span><strong>${delivered}</strong></div>`;
}
function openRecord(r=null){
 $("record-form").reset();selectedFile=null;$("file-name").textContent="";$("record-message").textContent="";
 $("record-modal-title").textContent=r?"Edit record":"New record";$("record-id").value=r?.id||"";
 $("mrf-number").value=r?.mrf_number||"";$("po-number").value=r?.po_number||"";$("supplier").value=r?.supplier||"";
 $("description").value=r?.description||"";$("request-date").value=r?.request_date?.slice(0,10)||new Date().toISOString().slice(0,10);
 $("delivery-date").value=r?.delivery_date||"";$("record-status").value=r?.status||"Pending";$("notes").value=r?.notes||"";
 if(r?.document_path)$("file-name").textContent="Cloud document attached";
 showModal("record-modal");
}
$("new-record").onclick=()=>openRecord();
$("document-file").onchange=e=>{selectedFile=e.target.files[0]||null;$("file-name").textContent=selectedFile?selectedFile.name:""};
$("record-form").onsubmit=async e=>{
 e.preventDefault();$("save-record").disabled=true;$("save-record").textContent="Saving…";
 const id=$("record-id").value||crypto.randomUUID();
 const payload={id,user_id:user.id,mrf_number:$("mrf-number").value.trim(),po_number:$("po-number").value.trim(),supplier:$("supplier").value.trim(),description:$("description").value.trim(),request_date:$("request-date").value,delivery_date:$("delivery-date").value||null,status:$("record-status").value,notes:$("notes").value.trim()};
 const old=records.find(r=>r.id===id);if(old?.document_path)payload.document_path=old.document_path;
 try{
  if(selectedFile){
   const ext=(selectedFile.name.split(".").pop()||"pdf").toLowerCase(),path=`${user.id}/${id}.${ext}`;
   const {error:upErr}=await supabase.storage.from("record-scans").upload(path,selectedFile,{upsert:true,contentType:selectedFile.type||"application/octet-stream"});
   if(upErr)throw upErr;payload.document_path=path;
  }
  const {error}=await supabase.from("tracking_records").upsert(payload,{onConflict:"id"});if(error)throw error;
  hideModal("record-modal");toast("Record saved");await loadRecords();
 }catch(err){$("record-message").textContent=err.message}
 finally{$("save-record").disabled=false;$("save-record").textContent="Save record"}
};
async function deleteRecord(id){
 const r=records.find(x=>x.id===id);if(!r||!confirm(`Delete ${r.po_number||r.mrf_number||"this record"}? This cannot be undone.`))return;
 const {error}=await supabase.from("tracking_records").delete().eq("id",id);
 if(error){toast(error.message);return}
 if(r.document_path)await supabase.storage.from("record-scans").remove([r.document_path]);
 toast("Record deleted");loadRecords();
}
function exportCSV(){
 const cols=["MRF Number","PO Number","Supplier","Description","Request Date","Delivery Date","Status","Notes"];
 const rows=records.map(r=>[r.mrf_number,r.po_number,r.supplier,r.description,r.request_date,r.delivery_date||"",r.status,r.notes]);
 const esc=v=>`"${String(v??"").replace(/"/g,'""')}"`;
 const csv=[cols,...rows].map(row=>row.map(esc).join(",")).join("\r\n");
 const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`MRF-PO-Report-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);
}
$("export-csv").onclick=exportCSV;$("report-export").onclick=exportCSV;
function checkReminders(){
 if(!("Notification"in window)||Notification.permission!=="granted")return;
 const today=new Date().toISOString().slice(0,10);
 records.filter(r=>r.delivery_date===today&&!["Delivered","Cancelled"].includes(r.status)).forEach(r=>{
  const key=`mrfpo-reminded-${r.id}-${today}`;if(localStorage.getItem(key))return;
  new Notification("Delivery due today",{body:`${r.po_number||r.mrf_number} · ${r.supplier||"Supplier"}`});localStorage.setItem(key,"1");
 });
}
$("notifications").onclick=async()=>{
 if(!("Notification"in window)){$("notification-status").textContent="Notifications are not supported in this browser.";return}
 const p=await Notification.requestPermission();$("notification-status").textContent=p==="granted"?"Reminders enabled while the app is active.":"Notification permission was not granted.";
};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>goPage(b.dataset.page));
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>goPage(b.dataset.go));
function goPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`${name}-page`));document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.page===name));window.scrollTo(0,0)}
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
init();
