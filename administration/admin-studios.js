import { getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, updateDoc, query, orderBy, serverTimestamp }
from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const db = getFirestore(getApp()), auth = getAuth(getApp()), $ = id => document.getElementById(id);
const SITE = "https://minzotolab.github.io/studio/";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const say = (id, t, ok) => { const e = $(id); e.textContent = t; e.style.color = ok ? "#2c6e2c" : "#8d2222"; };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"[b % 56]).join("");
function normPhone(raw) {
  const s = String(raw || "").trim(), d = s.replace(/\D/g, "");
  if (!d) return "";
  if (s.charAt(0) === "+") return d;
  if (d.slice(0, 2) === "00") return d.slice(2);
  if (d.charAt(0) === "0") return "243" + d.slice(1);
  if (d.length === 9) return "243" + d;
  return d;
}
const phoneOk = n => /^\d{8,15}$/.test(n) && (n.slice(0, 3) !== "243" || n.length === 12);
const fmtDate = t => { try { return t && t.toDate ? t.toDate().toLocaleDateString("fr-FR") : ""; } catch (e) { return ""; } };

/* police pour l'aperçu */
let fontReady = null;
function loadFont() {
  if (fontReady) return fontReady;
  fontReady = new Promise(ok => {
    const s = document.createElement("script"); s.src = "../studio/font.js";
    s.onload = () => new FontFace("AM", "url(" + window.MZ_AM + ")").load().then(f => { document.fonts.add(f); ok(); }).catch(ok);
    s.onerror = () => ok(); document.head.appendChild(s);
  });
  return fontReady;
}

/* ---------- onglet « Studios » ---------- */
let studios = [], target = "";
const sec = document.createElement("section"); sec.id = "studios"; sec.className = "hidden";
sec.innerHTML = `
<div class="panel"><h2>Inviter un client au studio</h2>
<p class="muted">Tu entres son nom et son numéro WhatsApp. Il reçoit un lien personnel, tape son nom, touche « Accéder au studio » et peut alors changer le nom de chaque invité sur l'invitation que tu lui as préparée.</p>
<label for="stName">Nom du client</label><input id="stName" placeholder="Ex. Famille Mombe">
<label for="stWa">Son numéro WhatsApp</label><input id="stWa" inputmode="tel" placeholder="Ex. 081 234 5678">
<button class="gold" id="stInvite" style="margin-top:16px">Créer le studio</button><p id="stMsg" class="muted"></p></div>
<div class="panel"><h2>Mes studios</h2><p id="stStats" class="muted" style="font-weight:700"></p><div id="stList"></div></div>
<div class="panel" id="addPanel"><h2>Ajouter une invitation à un studio</h2>
<label for="pSlug">Client</label><select id="pSlug"></select>
<label for="pTitle">Titre de l'invitation</label><input id="pTitle" placeholder="Ex. Collation Sarah">
<label for="pFile">Invitation sans le nom de l'invité (image)</label><input id="pFile" type="file" accept="image/*">
<div id="pTool" class="hidden">
<p class="muted">Touche l'image à l'endroit où le nom doit s'afficher. Règle ensuite la taille, la largeur et la couleur.</p>
<canvas id="pCv" style="width:100%;height:auto;border:1px solid #ddd;border-radius:8px;touch-action:manipulation"></canvas>
<label for="pTest">Nom d'essai</label><input id="pTest" value="Mike Makumbi">
<label for="pSize">Taille du texte : <span id="pSizeV"></span></label><input id="pSize" type="range" min="60" max="420" value="190">
<label for="pMax">Largeur maximale du nom : <span id="pMaxV"></span></label><input id="pMax" type="range" min="300" max="1540" value="1240">
<label for="pCol">Couleur du texte</label><input id="pCol" type="color" value="#f4e1e6" style="height:44px;padding:2px">
</div>
<button class="gold" id="pAdd" style="margin-top:16px">Enregistrer l'invitation</button><p id="pMsg" class="muted"></p></div>`;
$("dashboard").appendChild(sec);
const nb = document.createElement("button"); nb.id = "stTab"; nb.textContent = "Studios";
nb.onclick = () => window.showTab("studios", nb); document.querySelector("nav").appendChild(nb);
const orig = window.showTab;
window.showTab = (id, btn) => {
  if (id === "studios") {
    ["projects", "prices", "services", "texts", "members", "quotes", "orders", "gifts", "pgifts", "reviews", "promos"].forEach(x => $(x) && $(x).classList.add("hidden"));
    sec.classList.remove("hidden"); document.querySelectorAll("nav button").forEach(b => b.classList.remove("active")); btn.classList.add("active"); load();
  } else { sec.classList.add("hidden"); orig(id, btn); }
};

const link = id => SITE + "?s=" + id;
const waMsg = s => "Bonjour " + String(s.clientName || "").split(" ")[0] + " 👋\nIci MINZOTO Lab. Ton studio d'invitations est prêt ✨\nTu y tapes le nom de chaque invité et tu télécharges son invitation personnalisée, en quelques secondes.\nClique ici pour y accéder : " + link(s.id);
function waOpen(number, text) {
  const n = String(number).replace(/\D/g, ""), web = "https://wa.me/" + n + "?text=" + encodeURIComponent(text);
  if (/Android/i.test(navigator.userAgent)) location.href = "intent://send/?phone=" + n + "&text=" + encodeURIComponent(text) + "#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=" + encodeURIComponent(web) + ";end";
  else window.open(web, "_blank", "noopener");
}

async function load() {
  try {
    const s = await getDocs(query(collection(db, "studios"), orderBy("createdAt", "desc")));
    studios = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.clientWa);
  } catch (e) { say("stMsg", "Accès refusé : publie les nouvelles règles Firestore (studios)."); return; }
  const keep = $("pSlug").value;
  $("pSlug").innerHTML = studios.map(i => `<option value="${esc(i.id)}">${esc(i.clientName)}</option>`).join("");
  if (keep && studios.some(x => x.id === keep)) $("pSlug").value = keep;
  if (target && studios.some(x => x.id === target)) $("pSlug").value = target;
  const ent = studios.filter(x => x.ownerUid).length, tot = studios.reduce((a, x) => a + (x.uses || 0), 0);
  $("stStats").textContent = studios.length ? "Studios : " + studios.length + " · Entrés : " + ent + " · Invitations créées : " + tot : "";
  $("stList").innerHTML = studios.length ? studios.map(i => {
    const st = i.ownerUid ? "Entré ✓ (mot de passe créé)" : "Invité, pas encore entré";
    return `<div class="item"><div class="row"><strong>${esc(i.clientName)}</strong><span class="muted"${i.ownerUid ? ' style="color:#1a8f3c;font-weight:700"' : ""}>${st}</span></div>
<div class="muted">+${esc(i.clientWa)} — créé le ${esc(fmtDate(i.createdAt))} — invitations créées : ${i.uses || 0}</div>
<div class="actions">
<button class="small wa" data-w="${esc(i.id)}">Envoyer sur WhatsApp</button>
<button class="small" data-a="${esc(i.id)}">+ Invitation</button>
<button class="small" data-p="${esc(i.id)}">Invitations</button>
<button class="small" data-o="${esc(i.id)}">Ouvrir le studio</button>
${i.ownerUid ? `<button class="small" data-r="${esc(i.id)}">Réinitialiser l'accès</button>` : ""}
<button class="small danger" data-d="${esc(i.id)}">Supprimer</button></div><div id="pl_${esc(i.id)}"></div></div>`;
  }).join("") : "<p class='muted'>Aucun studio pour le moment.</p>";
}

$("stList").addEventListener("click", async e => {
  const g = n => e.target.getAttribute && e.target.getAttribute(n);
  const w = g("data-w"), a = g("data-a"), p = g("data-p"), o = g("data-o"), d = g("data-d"), x = g("data-x"), r = g("data-r"), cp = g("data-cp");
  if (w) { const s = studios.find(k => k.id === w); if (s) waOpen(s.clientWa, waMsg(s)); }
  else if (a) { target = a; $("pSlug").value = a; $("addPanel").scrollIntoView({ behavior: "smooth" }); }
  else if (o) window.open(link(o), "_blank", "noopener");
  else if (r) {
    const s = studios.find(k => k.id === r); if (!s) return;
    if (!confirm("Réinitialiser l'accès de " + s.clientName + " ? Il pourra créer un nouveau mot de passe avec son lien.")) return;
    try { await updateDoc(doc(db, "studios", r), { ownerUid: "", status: "invited", v: (s.v || 0) + 1 }); say("stMsg", "Accès réinitialisé. Renvoie-lui son lien : il crée un nouveau mot de passe.", true); load(); }
    catch (err) { say("stMsg", "Échec : " + (err.code || err.message)); }
  } else if (cp) {
    const [s, pid] = cp.split("|"), to = e.target.parentNode.querySelector("select").value;
    if (!to) return;
    try { const src = await getDoc(doc(db, "studios", s, "posters", pid)); await addDoc(collection(db, "studios", to, "posters"), { ...src.data(), createdAt: serverTimestamp() }); e.target.textContent = "Copiée ✓"; }
    catch (err) { e.target.textContent = "Échec"; }
  }
  else if (p) {
    const box = $("pl_" + p);
    try {
      const r = await getDocs(collection(db, "studios", p, "posters"));
      const others = studios.filter(z => z.id !== p).map(z => `<option value="${esc(z.id)}">${esc(z.clientName)}</option>`).join("");
      box.innerHTML = r.docs.length ? r.docs.map(k => `<div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px"><span>${esc(k.data().title || "Invitation")}</span><span>${others ? `<select style="max-width:130px">${others}</select> <button class="small" data-cp="${esc(p)}|${esc(k.id)}">Copier</button> ` : ""}<button class="small danger" data-x="${esc(p)}|${esc(k.id)}">Retirer</button></span></div>`).join("") : "<p class='muted'>Aucune invitation.</p>";
    } catch (err) { box.innerHTML = "<p class='muted'>Lecture impossible.</p>"; }
  } else if (x) {
    const [s, id] = x.split("|"); if (!confirm("Retirer cette invitation ?")) return;
    await deleteDoc(doc(db, "studios", s, "posters", id)); e.target.closest(".row").remove();
  } else if (d) {
    if (!confirm("Supprimer ce studio et toutes ses invitations ?")) return;
    try {
      const r = await getDocs(collection(db, "studios", d, "posters"));
      for (const k of r.docs) await deleteDoc(doc(db, "studios", d, "posters", k.id));
      await deleteDoc(doc(db, "studios", d)); load();
    } catch (err) { say("stMsg", "Suppression impossible : " + (err.code || err.message)); }
  }
});

$("stInvite").onclick = async () => {
  const name = $("stName").value.replace(/\s+/g, " ").trim(), wa = normPhone($("stWa").value);
  if (name.length < 2) return say("stMsg", "Entre le nom du client.");
  if (!phoneOk(wa)) return say("stMsg", "Le numéro WhatsApp n'est pas valide. Exemple : 081 234 5678.");
  if (studios.some(s => s.clientWa === wa) && !confirm("Ce numéro a déjà un studio. En créer un autre ?")) return;
  try {
    const id = rid();
    await setDoc(doc(db, "studios", id), { clientName: name, clientWa: wa, status: "invited", ownerUid: "", v: 0, uses: 0, createdAt: serverTimestamp() });
    $("stName").value = ""; $("stWa").value = ""; target = id;
    say("stMsg", "Studio créé. Touche « + Invitation » pour ajouter l'invitation, puis « Envoyer sur WhatsApp ».", true); load();
  } catch (e) { say("stMsg", "Échec : " + (e.code || e.message)); }
};

/* ---------- ajout d'une invitation : image + placement du nom ---------- */
let img = null, pos = { x: 770, y: 350 };
async function prep(file) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  let w = Math.min(im.width, 1540), q = .88;
  for (let k = 0; k < 10; k++) {
    const c = document.createElement("canvas"); c.width = w; c.height = Math.round(im.height * w / im.width);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const o = c.toDataURL("image/jpeg", q);
    if (o.length < 700000) return { data: o, el: c, w: c.width, h: c.height };
    w = Math.round(w * .88); q = Math.max(.6, q - .04);
  }
  throw new Error("Image trop lourde");
}
function paint() {
  if (!img) return;
  const c = $("pCv"); c.width = img.w; c.height = img.h;
  const x = c.getContext("2d"); x.drawImage(img.el, 0, 0);
  const t = $("pTest").value || "Nom", size = +$("pSize").value, max = +$("pMax").value;
  $("pSizeV").textContent = size; $("pMaxV").textContent = max;
  let s = size; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = $("pCol").value;
  do { x.font = s + "px AM"; s -= 4; } while (x.measureText(t).width > max && s > 40);
  x.fillText(t, pos.x, pos.y);
  x.strokeStyle = "rgba(231,185,40,.9)"; x.lineWidth = Math.max(2, img.w / 400);
  x.setLineDash([12, 10]); x.strokeRect(pos.x - max / 2, pos.y - size * .7, max, size * 1.4); x.setLineDash([]);
}
$("pFile").onchange = async function () {
  const f = this.files && this.files[0]; if (!f) return;
  try {
    await loadFont(); say("pMsg", "Lecture de l'image…", true);
    img = await prep(f); pos = { x: Math.round(img.w / 2), y: Math.round(img.h * .146) };
    $("pTool").classList.remove("hidden"); say("pMsg", "", true); paint();
  } catch (e) { say("pMsg", "Image illisible ou trop lourde."); }
};
$("pCv").addEventListener("click", e => {
  const r = e.target.getBoundingClientRect();
  pos = { x: Math.round((e.clientX - r.left) / r.width * img.w), y: Math.round((e.clientY - r.top) / r.height * img.h) }; paint();
});
["pTest", "pSize", "pMax", "pCol"].forEach(i => $(i).addEventListener("input", paint));
$("pAdd").onclick = async () => {
  const sid = $("pSlug").value;
  if (!sid) return say("pMsg", "Crée d'abord un studio.");
  if (!img) return say("pMsg", "Choisis l'image de l'invitation.");
  try {
    say("pMsg", "Envoi…", true);
    await addDoc(collection(db, "studios", sid, "posters"), {
      title: $("pTitle").value.trim().slice(0, 60) || "Invitation", image: img.data, w: img.w, h: img.h,
      fields: [{ key: "f0", label: "Nom de l'invité", x: pos.x, y: pos.y, size: +$("pSize").value, color: $("pCol").value, maxW: +$("pMax").value }],
      createdAt: serverTimestamp()
    });
    $("pTitle").value = ""; $("pFile").value = ""; img = null; $("pTool").classList.add("hidden");
    say("pMsg", "Invitation ajoutée. Le client la verra dans son studio.", true);
  } catch (e) { say("pMsg", "Échec : " + (e.code || e.message)); }
};
onAuthStateChanged(auth, u => { if (u) load(); });
