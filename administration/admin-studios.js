import{getApp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import{getAuth,onAuthStateChanged}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import{getFirestore,collection,doc,getDoc,getDocs,setDoc,addDoc,deleteDoc,query,orderBy,Timestamp,serverTimestamp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const db=getFirestore(getApp()),auth=getAuth(getApp()),$=id=>document.getElementById(id);
const SITE="https://minzotolab.github.io/studio/";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slugify=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const say=(id,t,ok)=>{const e=$(id);e.textContent=t;e.style.color=ok?"#2c6e2c":"#8d2222"};
let invs=[];
const sec=document.createElement("section");sec.id="studios";sec.className="hidden";
sec.innerHTML=`<div class="panel"><h2>Inviter un client</h2>
<p class="muted">Le client reçoit un lien (valable 7 jours, une seule utilisation). Il tape son nom et choisit son mot de passe : son studio est créé.</p>
<label for="stName">Nom complet du client</label><input id="stName" placeholder="Ex. Mike Makumbi">
<button class="gold" id="stInvite" style="margin-top:16px">Créer l'invitation</button><p id="stMsg" class="muted"></p></div>
<div class="panel"><h2>Mes studios</h2><div id="stList"></div></div>
<div class="panel"><h2>Attribuer une affiche</h2>
<label for="pSlug">Client</label><select id="pSlug"></select>
<label for="pTitle">Titre de l'affiche</label><input id="pTitle" placeholder="Ex. Invitation Noël">
<label for="pFile">Affiche sans le nom (image)</label><input id="pFile" type="file" accept="image/*">
<h3>Champs modifiables par le client</h3><p class="muted">Pour chaque champ : nom affiché, position x et y (en pixels de l'image), taille et couleur du texte. La police est Aesthetic Moment.</p>
<div id="pFields"></div><button class="small" id="pMore" type="button">+ Ajouter un champ</button>
<button class="gold" id="pAdd" style="margin-top:16px">Attribuer l'affiche</button><p id="pMsg" class="muted"></p></div>`;
$("dashboard").appendChild(sec);
const nb=document.createElement("button");nb.textContent="Studios";nb.onclick=()=>window.showTab("studios",nb);document.querySelector("nav").appendChild(nb);
const orig=window.showTab;
window.showTab=(id,btn)=>{
  if(id==="studios"){["projects","prices","services","texts","members","quotes","orders","gifts","pgifts","reviews","promos"].forEach(x=>$(x)&&$(x).classList.add("hidden"));
    sec.classList.remove("hidden");document.querySelectorAll("nav button").forEach(b=>b.classList.remove("active"));btn.classList.add("active");load()}
  else{sec.classList.add("hidden");orig(id,btn)}
};
const row=(d={})=>{const r=document.createElement("div");r.className="fr";r.style.cssText="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:6px;margin-top:8px";
  [["label","Nom du champ",d.label||"Nom de l'invité"],["x","x",d.x||770],["y","y",d.y||412],["size","Taille",d.size||230],["color","Couleur",d.color||"#f4e1e6"]]
  .forEach(([k,p,v])=>{const i=document.createElement("input");i.dataset.k=k;i.placeholder=p;i.title=p;i.value=v;r.append(i)});$("pFields").append(r)};
row();$("pMore").onclick=()=>row({label:"Autre texte"});
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b%62]).join("");
const link=t=>SITE+"?invite="+t;
const wa=t=>"https://wa.me/?text="+encodeURIComponent("Les studios créatifs MINZOTO Lab vous invitent à créer votre studio sur minzotolab.github.io.\nClique ici, tape ton nom et choisis ton mot de passe : "+link(t)+"\n(Lien valable 7 jours)");
async function load(){
  try{const s=await getDocs(query(collection(db,"invites"),orderBy("createdAt","desc")));invs=s.docs.map(d=>({id:d.id,...d.data()}))}
  catch(e){say("stMsg","Accès refusé : ajoute les règles des studios dans Firestore.");return}
  $("pSlug").innerHTML=invs.map(i=>`<option value="${esc(i.slug)}">${esc(i.name)}</option>`).join("");
  $("stList").innerHTML=invs.length?invs.map(i=>{const exp=!i.used&&i.expiresAt.toMillis()<Date.now();
    const st=i.used?"Studio créé ✓":exp?"Invitation expirée":"En attente";
    return`<div class="item"><div class="row"><strong>${esc(i.name)}</strong><span class="muted">${st}</span></div><div class="actions">
${i.used?"":`<button class="small wa" data-w="${i.id}">Envoyer par WhatsApp</button>`}
<button class="small" data-p="${esc(i.slug)}">Affiches</button><button class="small danger" data-d="${i.id}">Supprimer</button></div><div id="pl_${esc(i.slug)}"></div></div>`}).join(""):"<p class='muted'>Aucun client invité.</p>";
}
$("stList").addEventListener("click",async e=>{
  const g=n=>e.target.getAttribute&&e.target.getAttribute(n);
  if(g("data-w"))window.open(wa(g("data-w")),"_blank","noopener");
  else if(g("data-d")){if(!confirm("Supprimer cette invitation ?"))return;await deleteDoc(doc(db,"invites",g("data-d")));load()}
  else if(g("data-p")){const s=g("data-p"),box=$("pl_"+s);
    const r=await getDocs(collection(db,"studios",s,"posters"));
    box.innerHTML=r.docs.length?r.docs.map(d=>`<div class="row" style="margin-top:8px"><span>${esc(d.data().title||"Affiche")}</span><button class="small danger" data-x="${esc(s)}|${d.id}">Retirer</button></div>`).join(""):"<p class='muted'>Aucune affiche.</p>"}
  else if(g("data-x")){const[s,id]=g("data-x").split("|");if(!confirm("Retirer cette affiche ?"))return;await deleteDoc(doc(db,"studios",s,"posters",id));e.target.closest(".row").remove()}
});
$("stInvite").onclick=async()=>{
  const name=$("stName").value.trim(),slug=slugify(name);
  if(slug.length<3)return say("stMsg","Entre le nom complet du client.");
  if(invs.some(i=>i.slug===slug&&(i.used||i.expiresAt.toMillis()>Date.now())))return say("stMsg","Ce client a déjà une invitation ou un studio.");
  try{const t=rnd();
    await setDoc(doc(db,"invites",t),{slug,name,used:false,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+7*864e5)});
    $("stName").value="";say("stMsg","Invitation créée. Appuie sur « Envoyer par WhatsApp » dans la liste.",true);load()}
  catch(e){say("stMsg","Échec : "+(e.code||e.message))}
};
async function compress(file){
  const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
  let w=Math.min(im.width,1540),q=.88;
  for(let k=0;k<10;k++){const c=document.createElement("canvas");c.width=w;c.height=Math.round(im.height*w/im.width);
    c.getContext("2d").drawImage(im,0,0,c.width,c.height);const o=c.toDataURL("image/jpeg",q);
    if(o.length<700000)return{data:o,w:c.width,h:c.height};w=Math.round(w*.88);q=Math.max(.6,q-.04)}
  throw new Error("Image trop lourde");
}
$("pAdd").onclick=async()=>{
  const slug=$("pSlug").value,file=$("pFile").files[0];
  if(!slug||!file)return say("pMsg","Choisis un client et une image.");
  try{say("pMsg","Envoi…",true);const img=await compress(file);
    const f=img.w/1540;
    const fields=[...document.querySelectorAll("#pFields .fr")].map((r,i)=>{const v=k=>r.querySelector(`[data-k=${k}]`).value.trim();
      return{key:"f"+i,label:v("label")||"Texte",x:Math.round(+v("x")*f),y:Math.round(+v("y")*f),size:Math.round(+v("size")*f),color:v("color")||"#ffffff",maxW:Math.round(1300*f)}});
    await addDoc(collection(db,"studios",slug,"posters"),{title:$("pTitle").value.trim()||"Affiche",image:img.data,fields,values:{},createdAt:serverTimestamp()});
    $("pTitle").value="";$("pFile").value="";say("pMsg","Affiche attribuée. Le client la verra dans son studio.",true)}
  catch(e){say("pMsg","Échec : "+(e.code||e.message))}
};
onAuthStateChanged(auth,u=>{if(u)load()});
