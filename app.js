import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, addDoc, writeBatch, query, orderBy, serverTimestamp }
from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const app = initializeApp({
apiKey: "AIzaSyDLruZVIQKBQQS6fKW2ZNnCZReJEO5x04k",
authDomain: "minzoto-lab.firebaseapp.com",
projectId: "minzoto-lab",
appId: "1:591899158602:web:01677073ff278ab21e9eb3"
});
const db = getFirestore(app);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function normPhone(raw) {
const s = String(raw || "").trim();
const d = s.replace(/\D/g, "");
if (!d) return "";
if (s.charAt(0) === "+") return d;
if (d.slice(0, 2) === "00") return d.slice(2);
if (d.charAt(0) === "0") return "243" + d.slice(1);
if (d.length === 9) return "243" + d;
return d;
}
function phoneOk(n) { return /^\d{8,15}$/.test(n) && (n.slice(0, 3) !== "243" || n.length === 12); }
["mWa", "qWa"].forEach(id => {
const el = document.getElementById(id);
el.addEventListener("blur", () => { const n = normPhone(el.value); if (el.value.trim() && phoneOk(n)) el.value = "+" + n; });
});
let works = [], shown = [], curCat = "Tout", viewerIdx = -1;
const hasImg = p => !!(p && p.image && /^data:image\//.test(p.image));
const imgsOf = p => Array.isArray(p && p.images) ? p.images.filter(x => /^data:image\//.test(x)) : [];
const isMulti = p => imgsOf(p).length >= 2;
function renderGallery() {
shown = curCat === "Tout" ? works : works.filter(p => p.category === curCat);
document.getElementById("projectGrid").innerHTML = shown.map((p, i) => {
if (isMulti(p)) {
const im = imgsOf(p), n = im.length;
return `<article class="card"><div class="art multi m${Math.min(3, n)}" data-group="${i}" role="button" tabindex="0" aria-label="Voir les ${n} photos : ${esc(p.name)}">${im.slice(0, 3).map(u => `<img src="${u}" alt="${esc(p.name)}" loading="lazy" decoding="async">`).join("")}<span class="mbadge">${n} photos</span></div><div class="card-body"><h3>${esc(p.name)}</h3><p class="intro">${esc(p.category)} — ${esc(p.description)}</p><span class="more">Voir toutes les photos ›</span></div></article>`;
}
const has = hasImg(p);
const img = has
? `<img src="${p.image}" alt="${esc(p.name)}" loading="lazy">`
: esc((p.category || "").toUpperCase());
return `<article class="card"><div class="art${has ? " has-img" : ""}"${has ? ` data-view="${i}"` : ""}>${img}</div><div class="card-body"><h3>${esc(p.name)}</h3><p class="intro">${esc(p.category)} — ${esc(p.description)}</p></div></article>`;
}).join("");
}
function renderChips() {
const cats = Array.from(new Set(works.map(p => p.category).filter(Boolean)));
const box = document.getElementById("catChips");
if (cats.length < 2) { box.classList.add("hidden"); return; }
box.classList.remove("hidden");
box.innerHTML = ["Tout"].concat(cats).map(c =>
`<button type="button" class="chip${c === curCat ? " active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`
).join("");
}
const introDone = window.introDone || Promise.resolve();
async function loadProjects(tries) {
try {
const snap = await getDocs(query(collection(db,"projects"), orderBy("createdAt","desc")));
if (!snap.empty) { works = snap.docs.map(d => d.data()); introDone.then(() => { renderChips(); renderGallery(); }); }
} catch (e) { console.warn("Projets non chargés", e); if ((tries || 0) < 3) setTimeout(() => loadProjects((tries || 0) + 1), 4000); }
}
loadProjects(0);
document.getElementById("catChips").addEventListener("click", e => {
const c = e.target.getAttribute && e.target.getAttribute("data-cat");
if (c === null || c === undefined) return;
curCat = c; renderChips(); renderGallery();
});
let vList = [], vIdx = 0, vGroup = false;
function paintViewer() {
const it = vList[vIdx];
if (!it) return;
document.getElementById("vImg").src = it.src;
document.getElementById("vImg").alt = it.alt || "";
document.getElementById("vCap").textContent = it.cap || "";
const cnt = document.getElementById("vCount"), th = document.getElementById("vThumbs");
cnt.classList.toggle("hidden", !vGroup);
th.classList.toggle("hidden", !vGroup);
if (vGroup) {
cnt.textContent = (vIdx + 1) + " / " + vList.length;
th.innerHTML = vList.map((x, k) => `<img src="${x.src}" alt="" data-th="${k}" class="${k === vIdx ? "on" : ""}">`).join("");
const on = th.querySelector(".on"); if (on && on.scrollIntoView) on.scrollIntoView({block: "nearest", inline: "center"});
}
document.getElementById("viewer").classList.remove("hidden");
document.body.style.overflow = "hidden";
}
function showViewer(i) {
const p = shown[i];
if (!hasImg(p)) return;
vGroup = false;
vList = []; let at = 0;
shown.forEach((w, k) => {
if (!hasImg(w) || isMulti(w)) return;
if (k === i) at = vList.length;
const d = w.description && w.description !== "Aucune description" ? " — " + w.description : "";
vList.push({src: w.image, alt: w.name || "", cap: (w.name || "") + d});
});
vIdx = at; paintViewer();
}
function openGroup(i) {
const p = shown[i];
if (!isMulti(p)) return;
vGroup = true;
const d = p.description && p.description !== "Aucune description" ? " — " + p.description : "";
vList = imgsOf(p).map((u, k) => ({src: u, alt: p.name || "", cap: (p.name || "") + d}));
vIdx = 0; paintViewer();
}
function stepViewer(dir) {
if (vList.length < 2) return;
vIdx = (vIdx + dir + vList.length) % vList.length; paintViewer();
}
function closeViewer() {
document.getElementById("viewer").classList.add("hidden");
document.getElementById("vImg").removeAttribute("src");
document.body.style.overflow = "";
}
document.getElementById("projectGrid").addEventListener("click", e => {
const g = e.target.closest && e.target.closest("[data-group]");
if (g) { openGroup(Number(g.getAttribute("data-group"))); return; }
const el = e.target.closest && e.target.closest("[data-view]");
if (el) showViewer(Number(el.getAttribute("data-view")));
});
document.getElementById("projectGrid").addEventListener("keydown", e => {
if (e.key !== "Enter" && e.key !== " ") return;
const g = e.target.closest && e.target.closest("[data-group]");
if (g) { e.preventDefault(); openGroup(Number(g.getAttribute("data-group"))); }
});
document.getElementById("vThumbs").addEventListener("click", e => {
const t = e.target.getAttribute && e.target.getAttribute("data-th");
if (t !== null && t !== undefined) { vIdx = Number(t); paintViewer(); }
});
(function(){var v=document.getElementById("viewer"),x0=null;
v.addEventListener("touchstart",function(e){x0=e.touches[0].clientX},{passive:true});
v.addEventListener("touchend",function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>50)stepViewer(dx<0?1:-1)},{passive:true});})();
document.getElementById("vClose").addEventListener("click", closeViewer);
document.getElementById("vPrev").addEventListener("click", () => stepViewer(-1));
document.getElementById("vNext").addEventListener("click", () => stepViewer(1));
document.getElementById("viewer").addEventListener("click", e => { if (e.target.id === "viewer") closeViewer(); });
document.addEventListener("keydown", e => {
if (document.getElementById("viewer").classList.contains("hidden")) return;
if (e.key === "Escape") closeViewer();
else if (e.key === "ArrowLeft") stepViewer(-1);
else if (e.key === "ArrowRight") stepViewer(1);
});
function fillQuoteServices(list) {
document.getElementById("qService").innerHTML = list.concat(["Autre (je l'explique ci-dessous)"])
.map(n => `<option>${esc(n)}</option>`).join("");
}
fillQuoteServices(["Création de logo", "Affiche publicitaire", "Portrait numérique"]);
(async () => {
try {
const c = await getDoc(doc(db,"site","config"));
if (c.exists()) {
const d = c.data(), pr = d.prices || {};
const t = d.texts || {};
const setText = (id, v) => { if (v && String(v).trim()) document.getElementById(id).textContent = v; };
const st = d.siteTexts || {};
document.querySelectorAll("[data-t]").forEach(el => {
const v = st[el.getAttribute("data-t")];
if (v && String(v).trim()) el.textContent = v;
});
if (st.creatorPhoto && /^data:image\//.test(st.creatorPhoto)) document.getElementById("creatorPhoto").src = st.creatorPhoto;
setText("heroT1", t.heroTitle1); setText("heroT2", t.heroTitle2);
setText("heroText", t.heroText); setText("footerText", t.footer);
if (t.whatsapp) {
const n = String(t.whatsapp).replace(/\D/g, "");
if (n.length >= 8) document.getElementById("waBtn").href =
"https://wa.me/" + n + "?text=" + encodeURIComponent("Bonjour MINZOTO Lab, j'aimerais discuter d'un projet.");
}
const base = [
["Création de logo", pr.logo],
["Affiche publicitaire", pr.poster],
["Portrait numérique", pr.portrait]
];
const names = base.map(b => b[0]);
const services = Array.isArray(d.services) ? d.services : names;
const cards = [];
base.forEach(([n, price]) => { if (services.includes(n)) cards.push([n, price || "Prix sur demande"]); });
const extras = Array.isArray(d.extras) ? d.extras : [];
services.filter(s => !names.includes(s)).forEach(s => {
const x = extras.find(e => e && e.name === s);
cards.push([s, (x && String(x.price || "").trim()) || "Prix sur demande"]);
});
if (cards.length) {
document.getElementById("serviceGrid").innerHTML = cards.map(([n, price]) =>
`<article class="card"><div class="card-body"><h3>${esc(n)}</h3><p class="price">${esc(price)}</p></div></article>`
).join("");
fillQuoteServices(cards.map(c => c[0]));
}
}
} catch (e) { console.warn("Tarifs non chargés", e); }
})();
document.getElementById("waFloat").href = document.getElementById("waBtn").href;
(async () => {
try {
const snap = await getDocs(query(collection(db,"offers"), orderBy("createdAt","desc")));
const now = new Date(), pad = n => String(n).padStart(2, "0");
const today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
const active = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(o => o.title && (!o.endDate || o.endDate >= today));
window.__offers = active;
if (active.length) {
document.getElementById("promoGrid").innerHTML = active.map((o, idx) => {
let when = "";
if (o.endDate) {
const left = Math.ceil((new Date(o.endDate + "T23:59:59") - now) / 86400000);
const [y, m, d] = o.endDate.split("-");
when = left <= 1 ? "Dernier jour !" : left <= 7 ? "Plus que " + left + " jours" : "Jusqu'au " + d + "/" + m + "/" + y;
}
return `<article class="card promo-card"><div class="card-body"><span class="badge">PROMO</span><h3>${esc(o.title)}</h3>`
+ (o.description ? `<p class="intro">${esc(o.description)}</p>` : "")
+ (o.price ? `<p class="price">${esc(o.price)}</p>` : "")
+ (when ? `<p class="when">${esc(when)}</p>` : "")
+ `<button type="button" class="order-btn" data-order="${idx}">Commander</button>`
+ `</div></article>`;
}).join("");
document.getElementById("promos").classList.remove("hidden");
}
} catch (e) { console.warn("Promotions non chargées", e); }
})();
(function () {
let current = null;
const $o = id => document.getElementById(id);
function oSay(text, ok) { const o = $o("oOut"); o.textContent = text; o.className = "mmsg " + (ok ? "ok" : "err"); }
function closeOrder() { $o("orderModal").classList.add("hidden"); current = null; }
document.getElementById("promoGrid").addEventListener("click", ev => {
const b = ev.target.closest && ev.target.closest("[data-order]");
if (!b) return;
const o = (window.__offers || [])[Number(b.getAttribute("data-order"))];
if (!o) return;
current = o;
$o("oSum").textContent = o.title + (o.description ? " — " + o.description : "") + (o.price ? " (" + o.price + ")" : "");
$o("oOut").textContent = "";
$o("orderModal").classList.remove("hidden");
setTimeout(() => $o("oName").focus(), 50);
});
$o("oClose").addEventListener("click", closeOrder);
$o("orderModal").addEventListener("click", e => { if (e.target.id === "orderModal") closeOrder(); });
$o("orderForm").addEventListener("submit", async ev => {
ev.preventDefault();
if (!current) return;
if ($o("oHp").value) { oSay("Merci ! Ta commande est bien reçue.", true); return; }
const name = $o("oName").value.trim().replace(/\s+/g, " ");
const wa = normPhone($o("oWa").value);
const message = $o("oText").value.trim().slice(0, 1000);
if (name.length < 2 || name.length > 80) { oSay("Entre ton nom et ton prénom."); return; }
if (!phoneOk(wa)) { oSay("Ton numéro WhatsApp n'est pas valide. Écris-le comme d'habitude, par exemple 081 234 5678."); return; }
try {
const last = Number(localStorage.getItem("mz_order_t") || 0);
if (Date.now() - last < 30000) { oSay("Ta commande vient d'être envoyée. Attends un peu avant d'en envoyer une autre."); return; }
} catch (e) {}
const btn = $o("oBtn"); btn.disabled = true; oSay("Envoi en cours…", true);
try {
await addDoc(collection(db, "orders"), {
offerId: String(current.id || "").slice(0, 80),
offerTitle: String(current.title || "").slice(0, 120),
offerDescription: String(current.description || "").slice(0, 400),
offerPrice: String(current.price || "").slice(0, 80),
name, whatsapp: wa, message, status: "new", createdAt: serverTimestamp()
});
try { localStorage.setItem("mz_order_t", String(Date.now())); } catch (e) {}
$o("oText").value = "";
oSay("Merci ! Ta commande est bien reçue. Tu seras contacté(e) sur WhatsApp.", true);
setTimeout(closeOrder, 2600);
} catch (e) {
oSay("Envoi impossible pour le moment. Réessaie plus tard ou contacte-moi sur WhatsApp.");
}
btn.disabled = false;
});
})();
(async () => {
try {
const snap = await getDocs(query(collection(db,"testimonials"), orderBy("createdAt","desc")));
if (!snap.empty) {
document.getElementById("avisGrid").innerHTML = snap.docs.map(d => {
const t = d.data();
return `<article class="card"><div class="card-body"><p class="avis">« ${esc(t.text)} »</p><p class="who">${esc(t.name)}${t.role ? " · " + esc(t.role) : ""}</p></div></article>`;
}).join("");
document.getElementById("avis").classList.remove("hidden");
}
} catch (e) { console.warn("Témoignages non chargés", e); }
})();
const quoteForm = document.getElementById("quoteForm");
function qSay(text, ok) { const o = document.getElementById("qOut"); o.textContent = text; o.className = "mmsg " + (ok ? "ok" : "err"); }
quoteForm.addEventListener("submit", async ev => {
ev.preventDefault();
if (document.getElementById("qHp").value) { qSay("Merci ! Ta demande est bien reçue.", true); return; } // anti-robot
const name = document.getElementById("qName").value.trim().replace(/\s+/g, " ");
const wa = normPhone(document.getElementById("qWa").value);
const service = document.getElementById("qService").value.slice(0, 80);
const budget = document.getElementById("qBudget").value.trim().slice(0, 60);
const delay = document.getElementById("qDelay").value.trim().slice(0, 60);
const message = document.getElementById("qText").value.trim();
if (name.length < 2 || name.length > 80) { qSay("Entre ton nom et ton prénom."); return; }
if (!phoneOk(wa)) { qSay("Ton numéro WhatsApp n'est pas valide. Écris-le comme d'habitude, par exemple 081 234 5678."); return; }
if (message.length < 5) { qSay("Décris ton projet en quelques mots."); return; }
if (message.length > 1500) { qSay("Ta description est trop longue (1500 caractères maximum)."); return; }
try {
const last = Number(localStorage.getItem("mz_quote_t") || 0);
if (Date.now() - last < 60000) { qSay("Ta demande vient d'être envoyée. Attends une minute avant d'en envoyer une autre."); return; }
} catch (e) {}
const btn = document.getElementById("qBtn");
btn.disabled = true; qSay("Envoi en cours…", true);
try {
const data = { name, whatsapp: wa, service, message, status: "new", createdAt: serverTimestamp() };
if (budget) data.budget = budget;
if (delay) data.delay = delay;
await addDoc(collection(db, "quotes"), data);
try { localStorage.setItem("mz_quote_t", String(Date.now())); } catch (e) {}
["qBudget", "qDelay", "qText"].forEach(id => { document.getElementById(id).value = ""; });
qSay("Merci ! Ta demande est bien reçue. Tu recevras une réponse sur WhatsApp.", true);
} catch (e) {
qSay("Envoi impossible pour le moment. Réessaie plus tard ou contacte-moi directement sur WhatsApp.");
}
btn.disabled = false;
});
(async () => {
let vid = "";
try {
if (localStorage.getItem("mz_admin")) return; // ne pas compter les visites de l'administrateur
vid = localStorage.getItem("mz_vid") || "";
if (!vid) {
vid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
: Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
localStorage.setItem("mz_vid", vid);
}
} catch (e) { return; }
try {
if (!localStorage.getItem("mz_counted")) {
await setDoc(doc(db, "visitors", vid), { firstSeen: serverTimestamp() });
localStorage.setItem("mz_counted", "1");
}
} catch (e) { /* silencieux */ }
try {
const d = new Date(), p = n => String(n).padStart(2, "0");
const day = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
if (localStorage.getItem("mz_day") !== day) {
await setDoc(doc(db, "visits", day + "_" + vid), { day, createdAt: serverTimestamp() });
localStorage.setItem("mz_day", day);
}
} catch (e) { /* silencieux */ }
})();
(async () => {
try {
const n = await getDoc(doc(db, "site", "news"));
if (n.exists()) {
const nd = n.data(), text = String(nd.text || "").trim(), nid = String(nd.id || "");
let seen = "";
try { seen = localStorage.getItem("mz_news") || ""; } catch (e) {}
if (text && nid !== seen) {
document.getElementById("newsText").textContent = " " + text;
document.getElementById("newsBar").classList.remove("hidden");
document.getElementById("newsClose").addEventListener("click", () => {
document.getElementById("newsBar").classList.add("hidden");
try { localStorage.setItem("mz_news", nid); } catch (e) {}
});
}
}
} catch (e) { console.warn("Annonce non chargée", e); }
})();
const memberForm = document.getElementById("memberForm");
const mMsg = document.getElementById("mMsg");
function memberDone(isNew, who) {
memberForm.classList.add("hidden");
const d = document.getElementById("mDone");
if (isNew) {
const first = String(who || "").trim().split(" ")[0];
d.innerHTML = "<strong>🎉 Félicitations" + (first ? " " + first.replace(/[<>&"]/g, "") : "") + " !</strong><br>Tu fais maintenant partie de la communauté MINZOTO Lab. Tu seras prévenu(e) des nouveautés.";
}
if (!isNew && !document.getElementById("mAgain")) { const b = document.createElement("button"); b.id = "mAgain"; b.type = "button"; b.textContent = "Ce n'est pas moi / m'inscrire à nouveau"; b.style.cssText = "display:block;margin:10px auto 0;background:none;border:0;color:inherit;text-decoration:underline;font:inherit;font-size:13px;opacity:.8;cursor:pointer"; b.onclick = () => { try { localStorage.removeItem("mz_member"); localStorage.removeItem("mz_name"); } catch (e) {} d.classList.add("hidden"); memberForm.classList.remove("hidden"); b.remove(); }; d.appendChild(b); }
d.classList.remove("hidden");
const gc = document.getElementById("giftCta"); if (gc && new Date() < new Date(2027, 0, 1)) gc.classList.remove("hidden");
if (isNew) { try { d.scrollIntoView({block: "center", behavior: "smooth"}); } catch (e) {} fireworks(); }
}
function fireworks() {
if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
const c = document.createElement("canvas");
c.setAttribute("aria-hidden", "true");
c.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:10002";
document.body.appendChild(c);
const dpr = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
c.width = W * dpr; c.height = H * dpr;
const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.lineCap = "round";
const cols = [[255, 214, 64], [255, 255, 255], [255, 125, 90], [120, 200, 255], [195, 150, 255], [120, 230, 160]];
const P = [], R = [], t0 = performance.now(), times = [0, 350, 800, 1250, 1750, 2300, 2900];
let next = 0;
function launch() { R.push({x: W * (.15 + Math.random() * .7), y: H + 8, vy: -(Math.max(9, H * .013) + Math.random() * 3), ty: H * (.15 + Math.random() * .3)}); }
function burst(px, py) {
const col = cols[Math.floor(Math.random() * cols.length)], col2 = cols[Math.floor(Math.random() * cols.length)], n = 80;
for (let i = 0; i < n; i++) {
const a = Math.PI * 2 * i / n + Math.random() * .08, sp = (i % 2 ? 1.6 : 3.1) + Math.random() * 1.4;
P.push({x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, d: .011 + Math.random() * .008, c: i % 5 === 0 ? col2 : col});
}
}
function tick(t) {
x.clearRect(0, 0, W, H);
const el = t - t0;
while (next < times.length && el >= times[next]) { launch(); next++; }
for (let i = R.length - 1; i >= 0; i--) {
const r = R[i];
x.strokeStyle = "rgba(255,235,170,.9)"; x.lineWidth = 2; x.beginPath(); x.moveTo(r.x, r.y - r.vy * 2); x.lineTo(r.x, r.y); x.stroke();
r.y += r.vy;
if (r.y <= r.ty) { burst(r.x, r.y); R.splice(i, 1); }
}
for (let i = P.length - 1; i >= 0; i--) {
const p = P[i], px = p.x, py = p.y;
p.vx *= .985; p.vy = p.vy * .985 + .05; p.x += p.vx; p.y += p.vy; p.l -= p.d;
if (p.l <= 0) { P.splice(i, 1); continue; }
x.strokeStyle = "rgba(" + p.c[0] + "," + p.c[1] + "," + p.c[2] + "," + p.l.toFixed(2) + ")";
x.lineWidth = 1 + p.l * 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(p.x, p.y); x.stroke();
}
if (next < times.length || R.length || P.length) requestAnimationFrame(tick);
else c.remove();
}
requestAnimationFrame(tick);
}
function memberSay(text, ok) { mMsg.textContent = text; mMsg.className = "mmsg " + (ok ? "ok" : "err"); }
try { if (localStorage.getItem("mz_member")) memberDone(false); } catch (e) {}
function fbHandle(v) {
let s = String(v || "").trim();
if (/^(https?:\/\/|www\.|m\.|facebook\.com|fb\.com)/i.test(s)) {
try {
const u = new URL(/^https?:/i.test(s) ? s : "https://" + s);
s = u.pathname.replace(/\//g, "") === "profile.php"
? (u.searchParams.get("id") || "")
: (u.pathname.split("/").filter(Boolean)[0] || "");
} catch (e) { s = ""; }
}
return s.replace(/^@/, "").toLowerCase().replace(/[^a-z0-9._-]+/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 100);
}
memberForm.addEventListener("submit", async ev => {
ev.preventDefault();
const email = document.getElementById("mEmail").value.trim().toLowerCase();
const wa = normPhone(document.getElementById("mWa").value);
const name = document.getElementById("mName").value.trim().replace(/\s+/g, " ");
if (name.length < 2 || name.length > 80) { memberSay("Entre ton nom et ton prénom."); return; }
const rawWa = document.getElementById("mWa").value.trim();
const fbRaw = document.getElementById("mFb").value.trim();
if (rawWa && !phoneOk(wa)) { memberSay("Ton numéro WhatsApp n'est pas valide. Écris-le comme d'habitude, par exemple 081 234 5678."); return; }
if (!rawWa && !fbRaw) { memberSay("Entre ton numéro WhatsApp ou ton compte Facebook (au moins un des deux)."); return; }
if (fbRaw && fbRaw.length < 3) { memberSay("Entre le lien de ton profil Facebook ou ton nom Facebook."); return; }
const fbId = fbHandle(fbRaw);
if (!wa && fbId.length < 3) { memberSay("Entre le lien de ton profil Facebook ou ton nom Facebook."); return; }
if (email && (!/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(email) || email.length > 254)) { memberSay("Cette adresse email n'est pas valide. Corrige-la ou laisse la case vide."); return; }
if (!document.getElementById("mConsent").checked) { memberSay("Coche la case pour accepter d'être contacté(e)."); return; }
const btn = document.getElementById("mBtn");
btn.disabled = true; memberSay("Inscription en cours…", true);
try {
const data = { name, createdAt: serverTimestamp() };
if (wa) data.whatsapp = wa;
if (fbRaw) data.facebook = fbRaw.slice(0, 200);
if (email) data.email = email;
await setDoc(doc(db, "members", wa || ("fb_" + fbId)), data);
try { localStorage.setItem("mz_member", "1"); localStorage.setItem("mz_name", name); } catch (e) {}
try { const rf = localStorage.getItem("mz_ref"); if (rf && wa) { await setDoc(doc(db, "pgifts", rf, "joins", wa), { name, createdAt: serverTimestamp() }); localStorage.removeItem("mz_ref"); } } catch (e) {}
memberDone(true, name);
} catch (e) {
memberSay(e.code === "permission-denied"
? "Ce numéro ou ce compte Facebook est peut-être déjà inscrit. Sinon, réessaie un peu plus tard."
: "Inscription impossible pour le moment. Vérifie ta connexion et réessaie.");
}
btn.disabled = false;
});

/* ---------- Cadeau : affiche de Joyeux Noël ---------- */
try { const rm = /[?&]ref=([A-Za-z0-9]{10,40})/.exec(location.search); if (rm) localStorage.setItem("mz_ref", rm[1]); } catch (e) {}
const GIFT_END = new Date(2027, 0, 1);
const giftOn = () => new Date() < GIFT_END;
const $g = id => document.getElementById(id);
const cleanName = s => String(s || "").replace(/[^\p{L}\p{M}'’.\- ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
const capW = w => w.split("-").map(p => p.charAt(0).toLocaleUpperCase("fr") + p.slice(1).toLocaleLowerCase("fr")).join("-");
let posterAssets = null;
function loadPosterAssets() {
if (!posterAssets) posterAssets = Promise.all([
new FontFace("MzBremlin", window.MZ_FONTS ? "url(" + MZ_FONTS.bremlin + ")" : "url(bremlin.otf)").load(),
new FontFace("MzAndika", window.MZ_FONTS ? "url(" + MZ_FONTS.andbasr + ")" : "url(andbasr.ttf)").load(),
new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = "affiche-noel.jpg"; })
]).then(r => { document.fonts.add(r[0]); document.fonts.add(r[1]); return r[2]; }).catch(e => { posterAssets = null; throw e; });
return posterAssets;
}
async function drawPoster(cv, to, from) {
const img = await loadPosterAssets();
cv.width = img.naturalWidth; cv.height = img.naturalHeight;
const k = cv.width / 2362, x = cv.getContext("2d");
x.drawImage(img, 0, 0);
x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = "#fff";
x.shadowColor = "rgba(0,0,0,.28)"; x.shadowBlur = 10 * k; x.shadowOffsetY = 3 * k;
const fit = (t, f, size, maxW) => { x.font = size * k + "px " + f; const w = x.measureText(t).width; if (w > maxW * k) size = size * maxW * k / w; x.font = size * k + "px " + f; };
const parts = cleanName(to).split(" ").filter(Boolean);
const first = (parts.shift() || "").toLocaleUpperCase("fr"), rest = parts.map(capW).join(" ");
if (first) { fit(first, "MzBremlin", 309, 1700); x.fillText(first, 1183 * k, 867 * k); }
if (rest) { fit(rest, "MzBremlin", 247, 1300); x.fillText(rest, 1183 * k, 1074 * k); }
const fr = cleanName(from).toLocaleUpperCase("fr");
if (fr) { fit(fr, "MzAndika", 85.6, 840); x.fillText(fr, 1180 * k, 1942 * k); }
}
const openM = id => { $g(id).classList.remove("hidden"); document.body.style.overflow = "hidden"; };
const closeM = id => { $g(id).classList.add("hidden"); document.body.style.overflow = ""; };
["gClose", "gvClose"].forEach(id => $g(id).addEventListener("click", () => closeM(id === "gClose" ? "giftModal" : "giftView")));
$g("giftBtn").addEventListener("click", () => {
try { if (!$g("gFrom").value) $g("gFrom").value = localStorage.getItem("mz_name") || ""; } catch (e) {}
openM("giftModal");
});
$g("gWa").addEventListener("blur", () => { const n = normPhone($g("gWa").value); if ($g("gWa").value.trim() && phoneOk(n)) $g("gWa").value = "+" + n; });
$g("giftForm").addEventListener("submit", async ev => {
ev.preventDefault();
const out = $g("gOut"), say = (t, ok) => { out.textContent = t; out.className = "mmsg" + (ok ? " ok" : ""); };
if ($g("gHp").value) return;
const fromName = cleanName($g("gFrom").value), toName = cleanName($g("gTo").value), wa = normPhone($g("gWa").value);
if (fromName.length < 2) { say("Entre ton nom."); return; }
if (toName.length < 2) { say("Entre le nom de la personne."); return; }
if (!phoneOk(wa)) { say("Son numéro WhatsApp n'est pas valide. Exemple : 081 234 5678."); return; }
if (!$g("gOk").checked) { say("Coche la case : la personne doit être d'accord."); return; }
let n = 0; try { n = Number(localStorage.getItem("mz_gc") || 0); } catch (e) {}
if (n >= 5) { say("Tu as déjà offert 5 affiches. Merci !"); return; }
$g("gBtn").disabled = true; say("Envoi en cours…", true);
try {
const bt = writeBatch(db);
bt.set(doc(collection(db, "gifts")), { toName, toWa: wa, fromName, status: "pending", createdAt: serverTimestamp() });
bt.set(doc(db, "taken", wa), { type: "simple", createdAt: serverTimestamp() });
await bt.commit();
try { localStorage.setItem("mz_gc", String(n + 1)); } catch (e) {}
$g("gMain").classList.add("hidden");
const d = $g("gDone"); d.textContent = "🎁 C'est noté ! MINZOTO Lab enverra ton affiche de Joyeux Noël à " + toName + " sur WhatsApp, de ta part. Merci !"; d.classList.remove("hidden");
} catch (e) {
let used = false; try { used = e.code === "permission-denied" && (await getDoc(doc(db, "taken", wa))).exists(); } catch (x) {}
say(used ? "Cette personne a déjà reçu (ou va recevoir) une affiche de Joyeux Noël. Une seule affiche par numéro." : "Envoi impossible pour le moment. Réessaie un peu plus tard.");
}
$g("gBtn").disabled = false;
});
const INV = "🎄 Offre une affiche de Joyeux Noël à quelqu'un que tu aimes !\nC'est gratuit : deviens membre de MINZOTO Lab, donne le nom d'un proche, et on lui envoie une affiche personnalisée à son nom, de ta part. 🎁\n👉 https://minzotolab.github.io/noel.html\nOffre valable jusqu'au 31 décembre.";
["invBtn", "gvInv"].forEach(id => $g(id).addEventListener("click", () => window.open("https://wa.me/?text=" + encodeURIComponent(INV), "_blank", "noopener")));
if (!giftOn()) $g("gvInv").classList.add("hidden");
let gvGift = null;
$g("gvDl").addEventListener("click", () => {
$g("gvCanvas").toBlob(b => {
if (!b) return;
const slug = cleanName(gvGift && gvGift.toName).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "cadeau";
const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "joyeux-noel-" + slug + ".jpg";
document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}, "image/jpeg", 0.93);
});
$g("gvJoin").addEventListener("click", () => {
closeM("giftView");
let isMember = false; try { isMember = !!localStorage.getItem("mz_member"); } catch (e) {}
if (isMember) { $g("giftBtn").click(); return; }
if (gvGift) { $g("mName").value = cleanName(gvGift.toName); $g("mWa").value = "+" + gvGift.toWa; }
const sec = document.getElementById("membre"); if (sec) sec.scrollIntoView({behavior: "smooth", block: "start"});
});
(function () {
const m = /[?&]cadeau=([A-Za-z0-9]{10,40})/.exec(location.search);
if (!m) return;
const fail = t => { $g("gvTitle").textContent = "Cadeau introuvable"; $g("gvSub").textContent = t; $g("gvCanvas").classList.add("hidden"); $g("gvBtns").classList.add("hidden"); openM("giftView"); };
getDoc(doc(db, "gifts", m[1])).then(async snap => {
if (!snap.exists()) { fail("Ce lien n'est plus valide."); return; }
gvGift = snap.data();
$g("gvSub").textContent = cleanName(gvGift.fromName) + " t'offre cette affiche de Joyeux Noël. Télécharge-la et partage-la !";
openM("giftView");
try { await drawPoster($g("gvCanvas"), gvGift.toName, gvGift.fromName); }
catch (e) { fail("L'affiche n'a pas pu s'afficher. Vérifie ta connexion et réessaie."); }
}).catch(() => fail("Impossible d'ouvrir ce cadeau pour le moment. Réessaie un peu plus tard."));
})();
