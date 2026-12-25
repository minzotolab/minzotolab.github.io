import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }
from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, getDoc, setDoc,
query, orderBy, where, getCountFromServer, serverTimestamp, Timestamp }
from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
apiKey: "AIzaSyDLruZVIQKBQQS6fKW2ZNnCZReJEO5x04k",
authDomain: "minzoto-lab.firebaseapp.com",
projectId: "minzoto-lab",
storageBucket: "minzoto-lab.firebasestorage.app",
messagingSenderId: "591899158602",
appId: "1:591899158602:web:01677073ff278ab21e9eb3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

const DEFAULT_SERVICES = ["Création de logo","Affiche publicitaire","Portrait numérique"];
let projects = [];
let config = { prices: {logo:"Prix sur demande", poster:"Prix sur demande", portrait:"Prix sur demande"}, services: DEFAULT_SERVICES.slice(), extras: [],
texts: { heroTitle1:"Les idées deviennent", heroTitle2:"des créations.",
heroText:"Bienvenue chez MINZOTO Lab, votre studio créatif. Identité visuelle, affiches, portraits numériques et retouche photo pour donner vie à vos idées.",
whatsapp:"243835263914", footer:"© 2026 MINZOTO Lab — Studio créatif" },
siteTexts: {} };
let photoData = "";
let members = [];
// Lien PUBLIC du site (page d'accueil). Les boutons de partage et d'invitation n'envoient jamais le lien de l'administration.
const SITE_URL = "https://minzotolab.github.io/";
// Numéro WhatsApp écrit comme d'habitude (081 234 5678, +243 81 234 5678, 0033 6…) → chiffres avec indicatif.
// Sans indicatif, c'est l'indicatif de la RDC (243) qui est ajouté.
function normPhone(raw){
const s = String(raw || "").trim();
const d = s.replace(/\D/g, "");
if (!d) return "";
if (s.charAt(0) === "+") return d;
if (d.slice(0, 2) === "00") return d.slice(2);
if (d.charAt(0) === "0") return "243" + d.slice(1);
if (d.length === 9) return "243" + d;
return d;
}
function phoneOk(n){ return /^\d{8,15}$/.test(n) && (n.slice(0, 3) !== "243" || n.length === 12); }
const NEWS_PRESETS = {
tarifs: "Les tarifs ont été mis à jour. Viens les découvrir sur le site !",
visuels: "De nouveaux visuels viennent d'être ajoutés. Viens les voir sur le site !",
offre: "Nouvelle offre chez MINZOTO Lab. Viens la découvrir sur le site !"
};
let publishedNews = "";
// Propose un texte d'annonce sans écraser un brouillon écrit par l'administrateur
function suggestNews(text){
const cur = $("newsTextInput").value.trim();
if (!cur || cur === publishedNews) $("newsTextInput").value = text;
}

function escapeText(s){
return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function say(id, text, ok){
const el = $(id); el.textContent = text; el.style.color = ok ? "#2c6e2c" : "#8d2222";
}

/* ---------- Connexion ---------- */
onAuthStateChanged(auth, user => {
$("loginScreen").classList.toggle("hidden", !!user);
$("dashboard").classList.toggle("hidden", !user);
$("logoutBtn").classList.toggle("hidden", !user);
if (user) {
// ce navigateur appartient à l'administrateur : ses visites ne sont pas comptées
try { localStorage.setItem("mz_admin", "1"); } catch (e) {}
loadAll();
}
});

window.login = async function () {
const email = $("loginEmail").value.trim();
const password = $("loginPassword").value;
$("loginError").textContent = "";
if (!email || !password) { $("loginError").textContent = "Entre ton email et ton mot de passe."; return; }
$("loginBtn").disabled = true;
try {
await signInWithEmailAndPassword(auth, email, password);
$("loginPassword").value = "";
} catch (e) {
const msgs = {
"auth/invalid-credential": "Email ou mot de passe incorrect.",
"auth/wrong-password": "Email ou mot de passe incorrect.",
"auth/user-not-found": "Email ou mot de passe incorrect.",
"auth/invalid-email": "Adresse email invalide.",
"auth/too-many-requests": "Trop de tentatives. Réessaie dans quelques minutes.",
"auth/network-request-failed": "Pas de connexion internet. Réessaie.",
"auth/unauthorized-domain": "Ce domaine n'est pas autorisé dans Firebase (Authentication > Paramètres > Domaines autorisés)."
};
$("loginError").textContent = msgs[e.code] || ("Connexion impossible (" + (e.code || e.message) + ")");
}
$("loginBtn").disabled = false;
};
window.logout = () => signOut(auth);
$("loginPassword").addEventListener("keydown", e => { if (e.key === "Enter") window.login(); });

/* ---------- Chargement ---------- */
async function loadAll(){
try {
const snap = await getDocs(query(collection(db,"projects"), orderBy("createdAt","desc")));
projects = snap.docs.map(d => ({id:d.id, ...d.data()}));
} catch (e) {
say("projectMessage", e.code === "permission-denied"
? "Accès refusé : publie les règles Firestore (Firebase > Firestore > Règles)."
: "Impossible de charger les projets : " + (e.code || e.message));
}
try {
const c = await getDoc(doc(db,"site","config"));
if (c.exists()) {
const d = c.data();
config.prices = Object.assign(config.prices, d.prices || {});
if (Array.isArray(d.services)) config.services = d.services;
if (Array.isArray(d.extras)) config.extras = d.extras;
config.texts = Object.assign(config.texts, d.texts || {});
config.siteTexts = (d.siteTexts && typeof d.siteTexts === "object") ? d.siteTexts : {};
}
} catch (e) { /* config pas encore créée */ }
$("logoPrice").value = config.prices.logo;
$("posterPrice").value = config.prices.poster;
$("portraitPrice").value = config.prices.portrait;
const T = config.texts;
$("heroTitle1").value = T.heroTitle1; $("heroTitle2").value = T.heroTitle2;
$("heroText").value = T.heroText; $("whatsapp").value = T.whatsapp; $("footerTxt").value = T.footer;
renderProjects(); renderServices();
renderAllTexts(); loadAiKey();
loadStats();
loadMembers();
loadFbAccounts();
loadQuotes();
loadOrders();
loadGifts();
loadPG();
loadReviews();
loadOffers();
}

/* ---------- Visiteurs ---------- */
function dayKey(back){
const d = new Date(); d.setDate(d.getDate() - back);
const p = n => String(n).padStart(2, "0");
return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
async function loadStats(){
try {
const [total, today, week] = await Promise.all([
getCountFromServer(collection(db,"visitors")),
getCountFromServer(query(collection(db,"visits"), where("day","==",dayKey(0)))),
getCountFromServer(query(collection(db,"visits"), where("day",">=",dayKey(6))))
]);
$("visitorTotal").textContent = total.data().count;
$("visitorToday").textContent = today.data().count;
$("visitWeek").textContent = week.data().count;
$("statsMessage").textContent = "";
} catch (e) {
["visitorTotal","visitorToday","visitWeek"].forEach(id => $(id).textContent = "—");
$("statsMessage").textContent = e.code === "permission-denied"
? "Compteur indisponible : publie les nouvelles règles Firestore (fichier firestore.rules)."
: "Compteur indisponible : " + (e.code || e.message);
}
}

/* ---------- Membres et annonces ---------- */
async function loadMembers(){
try {
const snap = await getDocs(query(collection(db,"members"), orderBy("createdAt","desc")));
members = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("memberMessage", "", true);
} catch (e) {
members = [];
say("memberMessage", e.code === "permission-denied"
? "Accès refusé : publie les nouvelles règles Firestore (fichier firestore.rules)."
: "Impossible de charger les membres : " + (e.code || e.message));
}
renderMembers();
try {
const n = await getDoc(doc(db,"site","news"));
if (n.exists() && !$("newsTextInput").value) {
publishedNews = String(n.data().text || "").trim();
$("newsTextInput").value = publishedNews;
}
} catch (e) { /* pas d'annonce */ }
}
function newsMessage(){
const t = $("newsTextInput").value.trim() || "Du nouveau chez MINZOTO Lab !";
return t + "\n" + SITE_URL;
}
function renderMembers(){
$("memberCount").textContent = members.length;
$("memberList").innerHTML = members.length ? members.map(m =>
`<div class="item"><strong class="member-line">${m.name ? escapeText(m.name) : "Nom non renseigné"}</strong>
<div class="muted">${m.whatsapp ? "WhatsApp : +" + escapeText(m.whatsapp) : "pas de WhatsApp"} — ${m.facebook ? "Facebook : " + escapeText(m.facebook) : "pas de Facebook"} — ${m.email ? "Gmail : " + escapeText(m.email) : "pas de Gmail"}</div>
<div class="actions">
${m.whatsapp ? `<button class="small wa" data-wa="${escapeText(m.whatsapp)}">WhatsApp</button><button class="small wa" data-welcome="${escapeText(m.id)}">👋 Bienvenue</button>` : ""}
${m.facebook ? `<button class="small fb" data-fbp="${escapeText(m.facebook)}">Profil Facebook</button><button class="small fb" data-fb="${escapeText(m.facebook)}">Messenger</button>` : ""}
${m.email ? `<button class="small mail" data-mail="${escapeText(m.email)}">Mail</button>` : ""}
<button class="small danger" data-delmem="${escapeText(m.id)}">Supprimer</button>
</div></div>`
).join("") : "<p class='muted'>Aucun membre pour le moment.</p>";
}
$("memberList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const wel = g("data-welcome"), wa = g("data-wa"), mail = g("data-mail"), fb = g("data-fb"), fbp = g("data-fbp"), del = g("data-delmem");
if (wel) {
const m = members.find(x => x.id === wel);
if (m && m.whatsapp) waOpen(m.whatsapp, "Bonjour " + String(m.name || "").split(" ")[0] + " 👋\nBienvenue chez MINZOTO Lab, studio de design graphique ! Merci de nous avoir rejoints. Tu seras prévenu(e) de nos nouveautés et offres.\nBesoin d'un logo, d'une affiche ou d'un portrait ? Écris-moi ici, je te réponds avec plaisir. ✨\n" + SITE_URL);
} else if (wa) {
waOpen(wa, newsMessage());
} else if (fbp) {
openMemberProfile(fbp);
} else if (fb) {
openMessenger(fb, newsMessage());
say("memberMessage","Message copié : colle-le dans la conversation Messenger, puis envoie.", true);
} else if (mail) {
location.href = "mailto:" + mail + "?subject=" + encodeURIComponent("Du nouveau chez MINZOTO Lab") + "&body=" + encodeURIComponent(newsMessage());
} else if (del) {
if (!confirm("Supprimer ce membre ?")) return;
try {
await deleteDoc(doc(db,"members",del));
members = members.filter(m => m.id !== del);
renderMembers();
} catch (err) { say("memberMessage","Suppression impossible : " + (err.code || err.message)); }
}
});
window.copyEmails = async function () {
const emails = members.map(m => m.email).filter(Boolean);
if (!emails.length) { say("memberMessage","Aucun email à copier."); return; }
const list = emails.join(", ");
try {
await navigator.clipboard.writeText(list);
say("memberMessage","Emails copiés : colle-les dans le champ « Cci » de ton mail.", true);
} catch (e) { prompt("Copie cette liste d'emails :", list); }
};
/* ---------- WhatsApp : tous les boutons ouvrent l'application choisie (Business par défaut) ---------- */
const WA_PKG = { business: "com.whatsapp.w4b", normal: "com.whatsapp" };
function waAppChoice(){
try { const v = localStorage.getItem("waApp"); if (v === "normal" || v === "business") return v; } catch (e) {}
return "business";
}
function waOpen(number, text){
const n = String(number || "").replace(/\D/g, "");
const web = "https://wa.me/" + n + "?text=" + encodeURIComponent(text || "");
if (/Android/i.test(navigator.userAgent)) {
location.href = "intent://send/?" + (n ? "phone=" + n + "&" : "") + "text=" + encodeURIComponent(text || "") +
"#Intent;scheme=whatsapp;package=" + WA_PKG[waAppChoice()] + ";S.browser_fallback_url=" + encodeURIComponent(web) + ";end";
} else {
window.open(web, "_blank", "noopener");
}
}
$("waApp").value = waAppChoice();
$("waApp").addEventListener("change", () => { try { localStorage.setItem("waApp", $("waApp").value); } catch (e) {} });
/* ---------- Invitation à devenir membre (via WhatsApp) ---------- */
const INVITE_LINK = SITE_URL + "#membre";
const INVITE_DEFAULT = "Bonjour ! Rejoins MINZOTO Lab et deviens membre pour être prévenu(e) des nouveaux tarifs, des nouvelles offres et des nouveaux visuels. Inscris-toi ici : " + INVITE_LINK;
$("inviteText").value = INVITE_DEFAULT;
window.inviteWhatsApp = function (toNumber) {
const text = $("inviteText").value.trim() || INVITE_DEFAULT;
let num = "";
if (toNumber) {
const n = normPhone($("inviteNumber").value);
if (!phoneOk(n)) { say("inviteMessage","Entre un numéro WhatsApp valide, par exemple 081 234 5678."); return; }
num = n;
}
waOpen(num, text);
say("inviteMessage","WhatsApp s'ouvre avec ton invitation : appuie sur Envoyer.", true);
};
window.copyInviteLink = async function () {
try {
await navigator.clipboard.writeText(INVITE_LINK);
say("inviteMessage","Lien copié : " + INVITE_LINK, true);
} catch (e) { prompt("Copie ce lien d'inscription :", INVITE_LINK); }
};
/* ---------- Facebook et Messenger ---------- */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
function copyText(t){ try { navigator.clipboard.writeText(t); } catch (e) {} }
// Analyse de ce que le membre a écrit : lien de profil, pseudo, numéro Facebook ou simple nom
const FB_RESERVED = ["share","people","groups","pages","watch","marketplace","events","photo","photo.php","permalink.php","story.php","posts","reel","reels","stories","login","l.php","sharer","sharer.php","profile.php","hashtag","gaming","video","videos","public","pg","p","r.php","home.php","search"];
function parseFb(value){
const s = String(value || "").trim();
const name = s.replace(/^@/, "");
const looksLink = /^(https?:\/\/)?((www|m|web|mbasic|l|lm)\.)?(facebook\.com|fb\.com|fb\.me|m\.me|messenger\.com)(\/|$|\?)/i.test(s);
if (looksLink) {
try {
const u = new URL(/^https?:/i.test(s) ? s : "https://" + s);
const host = u.hostname.toLowerCase().replace(/^(www|m|web|mbasic)\./, "");
let parts = u.pathname.split("/").filter(Boolean);
if (host === "messenger.com" && parts[0] === "t" && parts[1]) parts = [parts[1]];
if (host === "m.me" || host === "fb.me") {
if (parts[0]) return /^\d{6,}$/.test(parts[0])
? { kind: "id", handle: parts[0], url: "https://www.facebook.com/profile.php?id=" + parts[0] }
: { kind: "handle", handle: parts[0], url: "https://www.facebook.com/" + parts[0] };
} else if (parts[0] === "profile.php") {
const id = u.searchParams.get("id");
if (id) return { kind: "id", handle: id, url: "https://www.facebook.com/profile.php?id=" + id };
} else if (parts[0] === "people" && /^\d{6,}$/.test(parts[2] || "")) {
return { kind: "id", handle: parts[2], url: "https://www.facebook.com/profile.php?id=" + parts[2] };
} else if (parts[0] === "pages" && /^\d{6,}$/.test(parts[parts.length - 1] || "")) {
const id = parts[parts.length - 1];
return { kind: "id", handle: id, url: "https://www.facebook.com/" + id };
} else if (parts[0] && FB_RESERVED.indexOf(parts[0].toLowerCase()) < 0) {
return /^\d{6,}$/.test(parts[0])
? { kind: "id", handle: parts[0], url: "https://www.facebook.com/profile.php?id=" + parts[0] }
: { kind: "handle", handle: parts[0], url: "https://www.facebook.com/" + parts[0] };
}
// lien de partage (facebook.com/share/…) ou autre : on garde le lien tel quel, Facebook l'ouvre sur le bon profil
if (parts.length) return { kind: "link", handle: "", url: "https://www.facebook.com/" + parts.join("/") + (parts[0] === "share" ? "" : u.search) };
} catch (e) {}
}
if (/^\d{8,}$/.test(name)) return { kind: "id", handle: name, url: "https://www.facebook.com/profile.php?id=" + name };
if (/^[A-Za-z0-9.]{5,50}$/.test(name)) return { kind: "handle", handle: name, url: "https://www.facebook.com/" + name };
return { kind: "name", handle: "", url: "https://www.facebook.com/search/people/?q=" + encodeURIComponent(name) };
}
function messengerUrl(value){
const f = parseFb(value);
if (f.kind === "handle" || f.kind === "id") return "https://m.me/" + encodeURIComponent(f.handle);
return f.url; // lien de partage ou nom : le profil s'ouvre, appuie sur « Message » ou « Messenger »
}
function profileUrl(value){ return parseFb(value).url; }
window.openMemberProfile = function (value) {
const f = parseFb(value);
openInFbApp(f.url, $("fbApp1") ? $("fbApp1").value : "web");
say("memberMessage", f.kind === "name"
? "Ce membre n'a écrit que son nom : Facebook propose une recherche, choisis le bon profil."
: "Profil ouvert.", f.kind !== "name");
};
function openMessenger(value, text){
copyText(text);
window.open(messengerUrl(value), "_blank", "noopener");
}
window.inviteMessenger = function () {
const text = $("inviteText").value.trim() || INVITE_DEFAULT;
copyText(text);
if (isMobile) location.href = "fb-messenger://share/?link=" + encodeURIComponent(INVITE_LINK);
else window.open("https://www.messenger.com/", "_blank", "noopener");
say("inviteMessage","Invitation copiée. Dans Messenger, choisis ton ami et colle le message (appui long, Coller). Si Messenger ne s'ouvre pas, ouvre-le toi-même.", true);
};
window.shareFacebook = function () {
const text = $("inviteText").value.trim() || INVITE_DEFAULT;
copyText(text);
window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(SITE_URL), "_blank", "noopener");
say("inviteMessage","Facebook s'ouvre : choisis où publier (ton journal, un groupe ou un ami). Le texte d'invitation est copié : tu peux le coller dans ta publication.", true);
};
let notifyFb = [], notifyFbIdx = 0;
function refreshNotifyFb(){
const b = $("fbNextBtn");
if (!notifyFb.length) { b.disabled = true; b.textContent = "Messenger : aucun compte Facebook"; }
else if (notifyFbIdx >= notifyFb.length) { b.disabled = false; b.textContent = "Messenger : tous contactés (" + notifyFb.length + "). Recommencer"; }
else { b.disabled = false; b.textContent = "Messenger : écrire au membre " + (notifyFbIdx + 1) + " sur " + notifyFb.length + " (" + (notifyFb[notifyFbIdx].name || notifyFb[notifyFbIdx].v) + ")"; }
}
window.notifyMessenger = function () {
if (!notifyFb.length) return;
if (notifyFbIdx >= notifyFb.length) { notifyFbIdx = 0; refreshNotifyFb(); return; }
openMessenger(notifyFb[notifyFbIdx].v, newsMessage());
notifyFbIdx++;
refreshNotifyFb();
say("newsMessage","Message copié : colle-le dans la conversation Messenger, puis envoie.", true);
};
/* Mes comptes Facebook (enregistrés dans un espace privé, visible seulement par l'administrateur) */
let fbAccounts = [{label:"", url:"", app:"lite"}, {label:"", url:"", app:"lite"}];
const FB_APPS = { lite: "com.facebook.lite", fb: "com.facebook.katana" };
function fbAppOf(v){ return (v === "fb" || v === "web") ? v : "lite"; }
function renderFbAccounts(){
[1, 2].forEach(n => {
$("fbLabel" + n).value = fbAccounts[n - 1].label || "";
$("fbUrl" + n).value = fbAccounts[n - 1].url || "";
$("fbApp" + n).value = fbAppOf(fbAccounts[n - 1].app);
});
}
async function loadFbAccounts(){
try {
const s = await getDoc(doc(db,"private","facebook"));
if (s.exists() && Array.isArray(s.data().accounts)) {
fbAccounts = [0, 1].map(i => Object.assign({label:"", url:"", app:"lite"}, s.data().accounts[i] || {}));
}
} catch (e) { /* pas encore enregistrés */ }
renderFbAccounts();
}
window.saveFbAccounts = async function () {
fbAccounts = [1, 2].map(n => ({ label: $("fbLabel" + n).value.trim().slice(0, 80), url: $("fbUrl" + n).value.trim().slice(0, 200), app: fbAppOf($("fbApp" + n).value) }));
try {
await setDoc(doc(db,"private","facebook"), { accounts: fbAccounts });
say("fbMessage","Comptes Facebook enregistrés.", true);
} catch (e) {
say("fbMessage","Échec : " + (e.code || e.message) + (e.code === "permission-denied" ? " (publie les nouvelles règles Firestore)" : ""));
}
};
function facebookUrl(v){
const s = String(v || "").trim();
if (!s) return null;
try {
const u = new URL(/^https?:/i.test(s) ? s : "https://" + s);
if (u.protocol === "https:" && /(^|\.)(facebook\.com|fb\.com|fb\.me|m\.me|messenger\.com)$/i.test(u.hostname)) return u.href;
} catch (e) {}
return null;
}
// Android : ouvre le lien directement dans l'application choisie (Facebook Lite ou Facebook) ; sinon dans le navigateur
function openInFbApp(url, app){
const pkg = FB_APPS[fbAppOf(app)];
if (pkg && /Android/i.test(navigator.userAgent)) {
const u = new URL(url);
location.href = "intent://" + u.host + u.pathname + u.search + u.hash +
"#Intent;scheme=https;package=" + pkg + ";S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
return true;
}
window.open(url, "_blank", "noopener");
return false;
}
window.openFbAccount = function (n) {
const url = facebookUrl($("fbUrl" + n).value);
if (!url) { say("fbMessage","Entre un lien Facebook valide pour le compte " + n + " (ex. facebook.com/ton.profil)."); return; }
const app = fbAppOf($("fbApp" + n).value);
const inApp = openInFbApp(url, app);
if (inApp) say("fbMessage", "Ouverture dans " + (app === "lite" ? "Facebook Lite" : "Facebook") + "… Si rien ne s'ouvre, vérifie que l'application est installée.", true);
else if (FB_APPS[app]) say("fbMessage", "Ouverture dans le navigateur : le choix de l'application ne fonctionne que sur un téléphone Android.");
};
window.presetNews = function (key) { $("newsTextInput").value = NEWS_PRESETS[key] || ""; };
/* « Prévenir mes membres » : publie l'annonce sur le site, puis prépare WhatsApp et Gmail */
let notifyWa = [], notifyWaIdx = 0, notifyMailBatches = [], notifyMailIdx = 0;
const MAIL_BATCH = 40;
function chunk(arr, n){ const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }
function refreshNotify(){
const w = $("waNextBtn"), m = $("mailAppBtn"), mw = $("mailWebBtn");
if (!notifyWa.length) { w.disabled = true; w.textContent = "WhatsApp : aucun membre"; }
else if (notifyWaIdx >= notifyWa.length) { w.disabled = false; w.textContent = "WhatsApp : tous contactés (" + notifyWa.length + "). Recommencer"; }
else { w.disabled = false; w.textContent = "WhatsApp : écrire au membre " + (notifyWaIdx + 1) + " sur " + notifyWa.length + " (" + (notifyWa[notifyWaIdx].name || "+" + notifyWa[notifyWaIdx].n) + ")"; }
if (!notifyMailBatches.length) {
m.disabled = true; mw.disabled = true; m.textContent = "Gmail : aucun email enregistré";
} else if (notifyMailIdx >= notifyMailBatches.length) {
m.disabled = false; mw.disabled = false; m.textContent = "Gmail : tous les mails préparés. Recommencer";
} else {
m.disabled = false; mw.disabled = false;
m.textContent = "Gmail : mail " + (notifyMailIdx + 1) + " sur " + notifyMailBatches.length + " (" + notifyMailBatches[notifyMailIdx].length + " membres)";
}
}
window.notifyMembers = async function () {
const text = $("newsTextInput").value.trim();
if (!text) { say("newsMessage","Écris d'abord ton annonce."); return; }
try {
await setDoc(doc(db,"site","news"), { text, id: String(Date.now()), createdAt: serverTimestamp() });
publishedNews = text;
} catch (e) { say("newsMessage","Échec de la publication : " + (e.code || e.message)); return; }
await loadMembers();
notifyWa = members.map(m => ({ n: String(m.whatsapp || "").replace(/\D/g,""), name: String(m.name || "").trim() })).filter(x => x.n.length >= 8);
const emails = members.map(m => String(m.email || "").trim()).filter(e => e.indexOf("@") > 0);
notifyMailBatches = chunk(Array.from(new Set(emails)), MAIL_BATCH);
notifyWaIdx = 0; notifyMailIdx = 0;
notifyFb = members.filter(m => String(m.facebook || "").trim()).map(m => ({ v: String(m.facebook).trim(), name: String(m.name || "").trim() }));
notifyFbIdx = 0;
$("notifyBox").classList.remove("hidden");
refreshNotify();
refreshNotifyFb();
say("newsMessage", members.length
? "Annonce publiée sur le site. Choisis ci-dessous comment prévenir tes membres."
: "Annonce publiée sur le site. Tu n'as pas encore de membres à prévenir.", true);
};
window.notifyWhatsApp = function () {
if (!notifyWa.length) return;
if (notifyWaIdx >= notifyWa.length) { notifyWaIdx = 0; refreshNotify(); return; }
waOpen(notifyWa[notifyWaIdx].n, newsMessage());
notifyWaIdx++;
refreshNotify();
};
window.notifyMail = function (web) {
if (!notifyMailBatches.length) return;
if (notifyMailIdx >= notifyMailBatches.length) { notifyMailIdx = 0; refreshNotify(); return; }
const list = notifyMailBatches[notifyMailIdx];
const subject = "Du nouveau chez MINZOTO Lab", body = newsMessage();
if (web) {
window.open("https://mail.google.com/mail/?view=cm&fs=1&bcc=" + encodeURIComponent(list.join(",")) +
"&su=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body), "_blank", "noopener");
} else {
location.href = "mailto:?bcc=" + list.map(e => encodeURI(e)).join(",") +
"&subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
}
notifyMailIdx++;
refreshNotify();
};
window.removeNews = async function () {
try {
await deleteDoc(doc(db,"site","news"));
$("newsTextInput").value = "";
publishedNews = "";
say("newsMessage","Annonce retirée du site.", true);
} catch (e) { say("newsMessage","Échec : " + (e.code || e.message)); }
};

/* ---------- Demandes de devis ---------- */
let quotes = [];
function fmtDateTime(ts){
try { return ts && ts.toDate ? ts.toDate().toLocaleString("fr-FR") : ""; } catch (e) { return ""; }
}
async function loadQuotes(){
try {
const snap = await getDocs(query(collection(db,"quotes"), orderBy("createdAt","desc")));
quotes = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("quoteMessage", "", true);
} catch (e) {
quotes = [];
say("quoteMessage", e.code === "permission-denied"
? "Accès refusé : publie les nouvelles règles Firestore (fichier firestore.rules)."
: "Impossible de charger les devis : " + (e.code || e.message));
}
renderQuotes();
}
function renderQuotes(){
const fresh = quotes.filter(q => q.status === "new").length;
$("quotesTab").textContent = "Devis" + (fresh ? " (" + fresh + ")" : "");
$("quoteList").innerHTML = quotes.length ? quotes.map(q =>
`<div class="item"><div class="row"><strong>${escapeText(q.name)}</strong><span class="muted">${q.status === "new" ? "Nouveau" : "Traité"}</span></div>
<div class="muted">${escapeText(q.service)}${q.budget ? " · Budget : " + escapeText(q.budget) : ""}${q.delay ? " · Délai : " + escapeText(q.delay) : ""}</div>
<div style="margin-top:6px;white-space:pre-wrap">${escapeText(q.message)}</div>
<div class="muted">WhatsApp : +${escapeText(q.whatsapp)} — ${escapeText(fmtDateTime(q.createdAt))}</div>
<div class="actions">
<button class="small wa" data-qwa="${escapeText(q.id)}">Répondre sur WhatsApp</button>
<button class="small" data-qdone="${escapeText(q.id)}">${q.status === "new" ? "Marquer comme traité" : "Remettre en nouveau"}</button>
<button class="small danger" data-qdel="${escapeText(q.id)}">Supprimer</button>
</div></div>`
).join("") : "<p class='muted'>Aucune demande pour le moment.</p>";
}
$("quoteList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const wa = g("data-qwa"), done = g("data-qdone"), del = g("data-qdel");
const find = id => quotes.find(q => q.id === id);
if (wa) {
const q = find(wa); if (!q) return;
const txt = "Bonjour " + q.name + ", c'est MINZOTO Lab. Merci pour ta demande de devis (" + q.service + "). ";
waOpen(q.whatsapp, txt);
} else if (done) {
const q = find(done); if (!q) return;
const status = q.status === "new" ? "done" : "new";
try { await setDoc(doc(db,"quotes",done), { status }, { merge: true }); q.status = status; renderQuotes(); }
catch (err) { say("quoteMessage","Échec : " + (err.code || err.message)); }
} else if (del) {
if (!confirm("Supprimer cette demande ?")) return;
try { await deleteDoc(doc(db,"quotes",del)); quotes = quotes.filter(q => q.id !== del); renderQuotes(); }
catch (err) { say("quoteMessage","Suppression impossible : " + (err.code || err.message)); }
}
});

/* ---------- Commandes des offres ---------- */
let orders = [];
async function loadOrders(){
try {
const snap = await getDocs(query(collection(db,"orders"), orderBy("createdAt","desc")));
orders = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("orderMessage", "", true);
} catch (e) {
orders = [];
say("orderMessage", e.code === "permission-denied"
? "Accès refusé : ajoute la règle « orders » dans les règles Firestore (voir les explications)."
: "Impossible de charger les commandes : " + (e.code || e.message));
}
renderOrders();
}
function renderOrders(){
const fresh = orders.filter(o => o.status === "new").length;
$("ordersTab").textContent = "Commandes" + (fresh ? " (" + fresh + ")" : "");
$("orderList").innerHTML = orders.length ? orders.map(o =>
`<div class="item"><div class="row"><strong>${escapeText(o.name)}</strong><span class="muted">${o.status === "new" ? "Nouvelle" : "Traitée"}</span></div>
<div class="hint-box"><b>Offre commandée :</b> ${escapeText(o.offerTitle || "")}${o.offerPrice ? " · " + escapeText(o.offerPrice) : ""}${o.offerDescription ? "<br>" + escapeText(o.offerDescription) : ""}</div>
${o.message ? `<div style="margin-top:8px;white-space:pre-wrap"><b>Message du client :</b> ${escapeText(o.message)}</div>` : ""}
<div class="muted" style="margin-top:6px">WhatsApp : +${escapeText(o.whatsapp)} — ${escapeText(fmtDateTime(o.createdAt))}</div>
<div class="actions">
<button class="small wa" data-owa="${escapeText(o.id)}">Répondre sur WhatsApp</button>
<button class="small" data-odone="${escapeText(o.id)}">${o.status === "new" ? "Marquer comme traitée" : "Remettre en nouvelle"}</button>
<button class="small danger" data-odel="${escapeText(o.id)}">Supprimer</button>
</div></div>`
).join("") : "<p class='muted'>Aucune commande pour le moment.</p>";
}
$("orderList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const wa = g("data-owa"), done = g("data-odone"), del = g("data-odel");
const find = id => orders.find(o => o.id === id);
if (wa) {
const o = find(wa); if (!o) return;
waOpen(o.whatsapp, "Bonjour " + o.name + ", c'est MINZOTO Lab. Merci pour ta commande : « " + (o.offerTitle || "") + " ». ");
} else if (done) {
const o = find(done); if (!o) return;
const status = o.status === "new" ? "done" : "new";
try { await setDoc(doc(db,"orders",done), { status }, { merge: true }); o.status = status; renderOrders(); }
catch (err) { say("orderMessage","Échec : " + (err.code || err.message)); }
} else if (del) {
if (!confirm("Supprimer cette commande ?")) return;
try { await deleteDoc(doc(db,"orders",del)); orders = orders.filter(o => o.id !== del); renderOrders(); }
catch (err) { say("orderMessage","Suppression impossible : " + (err.code || err.message)); }
}
});

/* ---------- Cadeaux Joyeux Noël ---------- */
let gifts = [];
async function loadGifts(){
try {
const snap = await getDocs(query(collection(db,"gifts"), orderBy("createdAt","desc")));
gifts = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("giftMessage", "", true);
} catch (e) {
gifts = [];
say("giftMessage", e.code === "permission-denied"
? "Accès refusé : ajoute la règle « gifts » dans les règles Firestore."
: "Impossible de charger les cadeaux : " + (e.code || e.message));
}
renderGifts();
}
function renderGifts(){
const fresh = gifts.filter(g => g.status === "pending").length;
$("giftsTab").textContent = "Cadeaux" + (fresh ? " (" + fresh + ")" : "");
  const joinedN = gifts.filter(g => members.some(m => m.whatsapp === g.toWa)).length;
  $("giftStats").textContent = gifts.length ? "Membres : " + members.length + " · Cadeaux : " + gifts.length + " · En attente : " + fresh + " · Devenus membres : " + joinedN + " (" + Math.round(100 * joinedN / gifts.length) + " %)" : "";
$("giftList").innerHTML = gifts.length ? gifts.map(g => {
const joined = members.some(m => m.whatsapp === g.toWa);
const st = joined ? "Devenu membre ✓" : (g.status === "sent" ? "Envoyé" : "En attente");
return `<div class="item"><div class="row"><strong>${escapeText(g.toName)}</strong><span class="muted">${st}</span></div>
<div class="muted">+${escapeText(g.toWa)} — offert par ${escapeText(g.fromName)} — ${escapeText(fmtDateTime(g.createdAt))}</div>
<div class="actions">
<button class="small wa" data-gwa="${escapeText(g.id)}">Envoyer l'affiche sur WhatsApp</button>
<button class="small danger" data-gdel="${escapeText(g.id)}">Supprimer</button>
</div></div>`;
}).join("") : "<p class='muted'>Aucun cadeau pour le moment.</p>";
}
$("giftList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const wa = g("data-gwa"), del = g("data-gdel");
if (wa) {
const x = gifts.find(k => k.id === wa); if (!x) return;
const first = String(x.toName).split(" ")[0];
waOpen(x.toWa, "Bonjour " + first + " 👋\nIci MINZOTO Lab, studio de design graphique. " + x.fromName + " t'offre une affiche de Joyeux Noël 🎄🎁\nClique ici pour la voir et la télécharger : " + SITE_URL + "?cadeau=" + x.id + "\nEt si tu veux en offrir une toi aussi à quelqu'un de ta famille ou à un ami, tu peux devenir membre gratuitement sur la même page.\nJoyeuses fêtes ! ✨");
try { await setDoc(doc(db,"gifts",wa), { status: "sent" }, { merge: true }); x.status = "sent"; renderGifts(); } catch (err) {}
} else if (del) {
if (!confirm("Supprimer ce cadeau ?")) return;
try { const gx = gifts.find(k => k.id === del); await deleteDoc(doc(db,"gifts",del)); if (gx && gx.toWa) { try { await deleteDoc(doc(db,"taken",gx.toWa)); } catch (e2) {} } gifts = gifts.filter(k => k.id !== del); renderGifts(); }
catch (err) { say("giftMessage","Suppression impossible : " + (err.code || err.message)); }
}
});

/* ---------- Affiches avec photo ---------- */
let pgs = [];
async function loadPG(){
try {
const snap = await getDocs(query(collection(db,"pgifts"), orderBy("createdAt","desc")));
pgs = await Promise.all(snap.docs.map(async d => {
const js = await getDocs(collection(db,"pgifts",d.id,"joins"));
return {id:d.id, ...d.data(), joins: js.docs.map(j => j.id)};
}));
say("pgMessage", "", true);
} catch (e) {
pgs = [];
say("pgMessage", e.code === "permission-denied"
? "Accès refusé : ajoute les règles « pgifts » et « pview » dans les règles Firestore."
: "Impossible de charger les demandes : " + (e.code || e.message));
}
renderPG();
}
function renderPG(){
const ready = pgs.filter(g => g.status !== "sent" && g.joins.length > 0).length;
$("pgTab").textContent = "Affiches photo" + (ready ? " 🔴 " + ready : "");
$("pgStats").textContent = pgs.length ? "Demandes : " + pgs.length + " · Éligibles à envoyer : " + ready + " · Envoyées : " + pgs.filter(g => g.status === "sent").length : "";
const list = pgs.slice().sort((a, b) => (b.status !== "sent" && b.joins.length ? 1 : 0) - (a.status !== "sent" && a.joins.length ? 1 : 0));
$("pgList").innerHTML = list.length ? list.map(g => {
const ok = g.joins.length > 0, sent = g.status === "sent";
const st = sent ? "Envoyée ✓" : (ok ? "Éligible ✓" : "En attente d'un membre");
const inv = (g.invitees || []).map((w, i) => escapeText((g.inviteNames || [])[i] || "") + " (+" + escapeText(w) + ")" + (g.joins.indexOf(w) >= 0 ? " ✅ membre" : "")).join("<br>");
return `<div class="item"><div class="row"><strong>${escapeText(g.toName)}</strong><span class="muted"${ok && !sent ? ' style="color:#1a8f3c;font-weight:700"' : ""}>${st}</span></div>
<div class="muted">+${escapeText(g.toWa)} — offert par ${escapeText(g.fromName)} (+${escapeText(g.fromWa)}) — ${escapeText(fmtDateTime(g.createdAt))}</div>
<div class="muted" style="margin-top:6px">Invité :<br>${inv}</div>
<div class="actions">
<button class="small" data-pgview="${escapeText(g.viewId)}">Voir l'affiche</button>
<button class="small wa" data-pgsend="${escapeText(g.id)}">Envoyer sur WhatsApp</button>
<button class="small danger" data-pgdel="${escapeText(g.id)}">Supprimer</button>
</div></div>`;
}).join("") : "<p class='muted'>Aucune demande pour le moment.</p>";
}
$("pgList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const v = g("data-pgview"), snd = g("data-pgsend"), del = g("data-pgdel");
if (v) { window.open(SITE_URL + "affiche-photo.html?voir=" + v, "_blank", "noopener"); }
else if (snd) {
const x = pgs.find(k => k.id === snd); if (!x) return;
if (!x.joins.length && !confirm("Aucun invité n'est encore devenu membre. Envoyer quand même ?")) return;
const first = String(x.toName).split(" ")[0];
waOpen(x.toWa, "Bonjour " + first + " 👋\nIci MINZOTO Lab, studio de design graphique. " + x.fromName + " t'offre une affiche de Joyeux Noël avec ta photo 🎄📸\nClique ici pour la voir et la télécharger : " + SITE_URL + "affiche-photo.html?voir=" + x.viewId + "\nEt si tu veux en offrir une toi aussi à un proche, tu peux devenir membre gratuitement sur la même page.\nJoyeuses fêtes ! ✨");
try { await setDoc(doc(db,"pgifts",snd), { status: "sent" }, { merge: true }); x.status = "sent"; renderPG(); } catch (err) {}
} else if (del) {
if (!confirm("Supprimer cette demande et la photo ?")) return;
const x = pgs.find(k => k.id === del); if (!x) return;
try {
for (const j of x.joins) await deleteDoc(doc(db,"pgifts",del,"joins",j));
await deleteDoc(doc(db,"pview",x.viewId)); await deleteDoc(doc(db,"pgifts",del)); try { await deleteDoc(doc(db,"taken",x.toWa)); } catch (e2) {}
pgs = pgs.filter(k => k.id !== del); renderPG();
} catch (err) { say("pgMessage","Suppression impossible : " + (err.code || err.message)); }
}
});

/* ---------- Témoignages ---------- */
let reviews = [];
async function loadReviews(){
try {
const snap = await getDocs(query(collection(db,"testimonials"), orderBy("createdAt","desc")));
reviews = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("reviewMessage", "", true);
} catch (e) {
reviews = [];
say("reviewMessage", e.code === "permission-denied"
? "Accès refusé : publie les nouvelles règles Firestore (fichier firestore.rules)."
: "Impossible de charger les témoignages : " + (e.code || e.message));
}
renderReviews();
}
function renderReviews(){
$("reviewList").innerHTML = reviews.length ? reviews.map(r =>
`<div class="item"><strong>${escapeText(r.name)}${r.role ? " · " + escapeText(r.role) : ""}</strong>
<div class="muted">« ${escapeText(r.text)} »</div>
<div class="actions"><button class="small danger" data-delrev="${escapeText(r.id)}">Supprimer</button></div></div>`
).join("") : "<p class='muted'>Aucun témoignage pour le moment.</p>";
}
$("reviewList").addEventListener("click", async e => {
const id = e.target.getAttribute && e.target.getAttribute("data-delrev");
if (!id) return;
if (!confirm("Supprimer ce témoignage ?")) return;
try { await deleteDoc(doc(db,"testimonials",id)); reviews = reviews.filter(r => r.id !== id); renderReviews(); }
catch (err) { say("reviewMessage","Suppression impossible : " + (err.code || err.message)); }
});
window.addReview = async function () {
const name = $("revName").value.trim(), role = $("revRole").value.trim(), text = $("revText").value.trim();
if (name.length < 2) { say("reviewMessage","Entre le nom du client."); return; }
if (text.length < 5) { say("reviewMessage","Écris le témoignage."); return; }
try {
const data = { name, role, text, createdAt: serverTimestamp() };
const ref = await addDoc(collection(db,"testimonials"), data);
reviews.unshift({ id: ref.id, name, role, text });
$("revName").value = ""; $("revRole").value = ""; $("revText").value = "";
renderReviews();
say("reviewMessage","Témoignage ajouté et publié sur le site.", true);
} catch (e) { say("reviewMessage","Échec : " + (e.code || e.message)); }
};

/* ---------- Promotions avec date de fin ---------- */
let offers = [];
function fmtDay(s){
if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return "";
const p = s.split("-"); return p[2] + "/" + p[1] + "/" + p[0];
}
async function loadOffers(){
try {
const snap = await getDocs(query(collection(db,"offers"), orderBy("createdAt","desc")));
offers = snap.docs.map(d => ({id:d.id, ...d.data()}));
say("promoMessage", "", true);
} catch (e) {
offers = [];
say("promoMessage", e.code === "permission-denied"
? "Accès refusé : publie les nouvelles règles Firestore (fichier firestore.rules)."
: "Impossible de charger les promotions : " + (e.code || e.message));
}
renderOffers();
}
function renderOffers(){
const today = dayKey(0);
$("promoList").innerHTML = offers.length ? offers.map(o => {
const ended = o.endDate && o.endDate < today;
const state = ended ? "Terminée (cachée sur le site)" : (o.endDate ? "En cours, jusqu'au " + fmtDay(o.endDate) : "En cours, sans date de fin");
return `<div class="item"><strong>${escapeText(o.title)}</strong>
<div class="muted">${escapeText(state)}${o.price ? " · " + escapeText(o.price) : ""}</div>
${o.description ? `<div class="muted">${escapeText(o.description)}</div>` : ""}
<div class="actions"><button class="small danger" data-delpromo="${escapeText(o.id)}">Supprimer</button></div></div>`;
}).join("") : "<p class='muted'>Aucune promotion pour le moment.</p>";
}
$("promoList").addEventListener("click", async e => {
const id = e.target.getAttribute && e.target.getAttribute("data-delpromo");
if (!id) return;
if (!confirm("Supprimer cette promotion ?")) return;
try { await deleteDoc(doc(db,"offers",id)); offers = offers.filter(o => o.id !== id); renderOffers(); }
catch (err) { say("promoMessage","Suppression impossible : " + (err.code || err.message)); }
});
window.addPromo = async function () {
const title = $("promoTitle").value.trim(), description = $("promoDesc").value.trim();
const price = $("promoPrice").value.trim(), endDate = $("promoEnd").value;
if (title.length < 2) { say("promoMessage","Entre le titre de la promotion."); return; }
if (endDate && endDate < dayKey(0)) { say("promoMessage","Cette date de fin est déjà passée."); return; }
try {
const data = { title, description, price, endDate: endDate || "", createdAt: serverTimestamp() };
const ref = await addDoc(collection(db,"offers"), data);
offers.unshift({ id: ref.id, title, description, price, endDate: endDate || "" });
$("promoTitle").value = ""; $("promoDesc").value = ""; $("promoPrice").value = ""; $("promoEnd").value = "";
renderOffers();
suggestNews("Promotion : " + title + (endDate ? " jusqu'au " + fmtDay(endDate) : "") + ". Viens la découvrir sur le site !");
say("promoMessage","Promotion ajoutée et publiée sur le site. Pense à prévenir tes membres (onglet Membres).", true);
} catch (e) { say("promoMessage","Échec : " + (e.code || e.message)); }
};

window.showTab = function (id, button) {
["projects","prices","services","texts","members","quotes","orders","gifts","pgifts","reviews","promos"].forEach(x => $(x).classList.toggle("hidden", x !== id));
if (id === "gifts") renderGifts();
if (id === "pgifts") renderPG();
document.querySelectorAll("nav button").forEach(b => b.classList.remove("active"));
button.classList.add("active");
};

/* ---------- Photo : redimensionnée et compressée ---------- */
function loadImage(file){
return new Promise((resolve, reject) => {
const url = URL.createObjectURL(file);
const im = new Image();
im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
im.onerror = () => reject(new Error("Image illisible"));
im.src = url;
});
}
async function compress(file, limit){
limit = limit || 750000;
const im = await loadImage(file);
let max = 1000, q = 0.82;
for (let i = 0; i < 12; i++) {
const r = Math.min(1, max / Math.max(im.width, im.height));
const c = document.createElement("canvas");
c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
const ctx = c.getContext("2d");
ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
ctx.drawImage(im, 0, 0, c.width, c.height);
const out = c.toDataURL("image/jpeg", q);
if (out.length < limit) return out;
max = Math.round(max * 0.85); q = Math.max(0.55, q - 0.04);
}
throw new Error("Image trop lourde");
}
$("projectPhoto").addEventListener("change", async e => {
const file = e.target.files[0];
photoData = "";
$("photoPreview").classList.add("hidden");
if (!file) return;
try {
say("projectMessage","Préparation de la photo…", true);
photoData = await compress(file);
$("photoPreview").src = photoData;
$("photoPreview").classList.remove("hidden");
say("projectMessage","", true);
analyzeCurrentPhoto(false);
} catch (err) { say("projectMessage","Photo non utilisable : " + err.message); }
});


/* ---------- Analyse automatique de l'image : titre, type, description ---------- */
const autoFilled = { projectName: false, projectCategory: false, projectDescription: false };
["projectName","projectCategory","projectDescription"].forEach(id => {
const el = $(id);
el.addEventListener("input", () => { autoFilled[id] = false; });
el.addEventListener("change", () => { autoFilled[id] = false; });
});
function setAuto(id, value){
const el = $(id);
if (!value) return;
if (el.value.trim() && !autoFilled[id]) return; // ne jamais écraser ce que tu as écrit
el.value = value; autoFilled[id] = true;
}
function categoryList(){ return Array.from($("projectCategory").options).map(o => o.value); }
let aiKeyCache = "";
async function loadAiKey(){
try { aiKeyCache = localStorage.getItem("aiKey") || ""; } catch (e) {}
if (!aiKeyCache) {
try { const d = await getDoc(doc(db,"private","ai")); if (d.exists()) aiKeyCache = String(d.data().key || ""); } catch (e) {}
}
$("aiKey").value = aiKeyCache ? "••••••••••••" : "";
}
window.saveAiKey = async function () {
const v = $("aiKey").value.trim();
if (!v || v.indexOf("•") >= 0) { say("aiKeyMsg","Colle ta clé dans la case.", false); return; }
if (!/^[A-Za-z0-9_\-]{20,}$/.test(v)) { say("aiKeyMsg","Cette clé ne semble pas valide. Elle commence par AIza.", false); return; }
aiKeyCache = v;
try { localStorage.setItem("aiKey", v); } catch (e) {}
try { await setDoc(doc(db,"private","ai"), { key: v }); } catch (e) {}
$("aiKey").value = "••••••••••••";
say("aiKeyMsg","Clé enregistrée. Les prochaines photos seront analysées par l'IA.", true);
};
window.removeAiKey = async function () {
aiKeyCache = "";
try { localStorage.removeItem("aiKey"); } catch (e) {}
try { await setDoc(doc(db,"private","ai"), { key: "" }); } catch (e) {}
$("aiKey").value = "";
say("aiKeyMsg","Clé retirée. L'analyse simple (texte et couleurs) reste active.", true);
};
/* Liste des modèles Gemini disponibles pour cette clé : on prend les plus récents (« flash ») automatiquement */
let geminiModelCache = null;
async function geminiModels(key){
if (geminiModelCache && geminiModelCache.length) return geminiModelCache;
let list = [];
try {
const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
if (r.ok) {
const j = await r.json();
list = (j.models || [])
.filter(m => (m.supportedGenerationMethods || []).indexOf("generateContent") >= 0)
.map(m => String(m.name || "").replace(/^models\//, ""))
.filter(n => /^gemini-\d/.test(n) && !/(image|tts|audio|live|embedding|robotics|computer|learnlm|exp|vision)/i.test(n))
.map(n => {
const v = (n.match(/^gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1];
const tier = /pro/i.test(n) ? 2 : /flash/i.test(n) ? 3 : 1;
const lite = /lite/i.test(n) ? -1 : 0;
return { n, score: parseFloat(v) * 10 + tier + lite * 2 };
})
.sort((a, b) => b.score - a.score)
.map(x => x.n);
}
} catch (e) { /* on garde la liste de secours */ }
const fallback = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
geminiModelCache = list.slice(0, 5).concat(fallback.filter(f => list.indexOf(f) < 0));
return geminiModelCache;
}
async function geminiAnalyze(dataUrl, cats, key){
const prompt =
"Tu es le directeur artistique d'un studio de design graphique en RDC (MINZOTO Lab). Observe ATTENTIVEMENT ce visuel (logo, affiche, flyer, visuel réseaux sociaux, marque de vêtements, portrait, retouche photo, carte de visite, programme…). " +
"Étape 1 : lis tous les textes visibles (titres, noms, dates, lieux, services, slogans). Étape 2 : repère le sujet, les éléments dessinés (personnes, objets, symboles, formes), le style, la typographie, les couleurs dominantes, l'ambiance et l'objectif du visuel. " +
"Réponds UNIQUEMENT en JSON : {\"title\":\"...\",\"category\":\"...\",\"description\":\"...\"}. " +
"title : 2 à 7 mots en français. Si un titre, un nom ou une marque est lisible sur le visuel, reprends-le exactement comme écrit. Sinon, invente un titre clair qui décrit le sujet. " +
"category : exactement une de ces valeurs : " + cats.join(" | ") + ". " +
"description : 3 à 4 phrases en français, précises et concrètes, qui décrivent vraiment ce qu'on voit : le sujet et le message, les éléments principaux et leur disposition, les couleurs dominantes, le style graphique, et les informations lisibles importantes (date, lieu, événement, services). " +
"Ne répète pas le titre mot pour mot. N'invente aucun nom, numéro, prix ou contact qui n'est pas lisible sur l'image. Écris comme un designer qui présente son travail à un client.";
const body = JSON.stringify({
contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/jpeg", data: dataUrl.split(",")[1] } }] }],
generationConfig: { responseMimeType: "application/json", temperature: 0.5, maxOutputTokens: 1200 }
});
let lastErr = "";
const models = await geminiModels(key);
for (const model of models) {
let r;
try {
r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body
});
} catch (e) { lastErr = "pas de connexion"; continue; }
if (r.status === 404) { lastErr = "modèle indisponible"; continue; }
if (r.status === 429) { lastErr = "limite gratuite atteinte, réessaie dans une minute"; continue; }
if (r.status === 400 || r.status === 401 || r.status === 403) {
let m = ""; try { m = (await r.json()).error.message || ""; } catch (e) {}
if (/api key|API_KEY|permission|denied|not valid/i.test(m)) throw new Error("clé refusée par Google");
lastErr = "erreur " + r.status + (m ? " (" + m.slice(0, 80) + ")" : ""); continue;
}
if (!r.ok) { lastErr = "erreur " + r.status; continue; }
try {
const j = await r.json();
const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
const raw = parts.map(p => p.text || "").join("");
const out = JSON.parse(raw.replace(/^\s*```json|```\s*$/g, "").trim());
return { title: String(out.title || "").slice(0, 90), category: String(out.category || ""), description: String(out.description || "").slice(0, 700) };
} catch (e) { lastErr = "réponse illisible"; continue; }
}
throw new Error(lastErr || "analyse impossible");
}
/* Analyse simple, sans clé : couleurs dominantes + texte lu sur l'image (OCR) */
function colorNames(img){
const c = document.createElement("canvas"); c.width = c.height = 40;
const x = c.getContext("2d"); x.drawImage(img, 0, 0, 40, 40);
const d = x.getImageData(0, 0, 40, 40).data, count = {}; let n = 0;
for (let i = 0; i < d.length; i += 4) {
const r = d[i] / 255, g = d[i+1] / 255, b = d[i+2] / 255;
const mx = Math.max(r,g,b), mn = Math.min(r,g,b), l = (mx + mn) / 2, dl = mx - mn;
let h = 0, sat = dl === 0 ? 0 : dl / (1 - Math.abs(2 * l - 1));
if (dl) { h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h = (h * 60 + 360) % 360; }
let name;
if (l < .14) name = "noir"; else if (l > .9 && sat < .25) name = "blanc"; else if (sat < .16) name = l > .55 ? "gris clair" : "gris";
else if (h < 15 || h >= 345) name = l > .72 ? "rose" : "rouge";
else if (h < 40) name = l < .4 ? "marron" : "orange";
else if (h < 68) name = "jaune"; else if (h < 165) name = "vert"; else if (h < 200) name = "turquoise";
else if (h < 255) name = "bleu"; else if (h < 300) name = "violet"; else name = "rose";
count[name] = (count[name] || 0) + 1; n++;
}
return Object.keys(count).map(k => [k, count[k] / n]).filter(a => a[1] > .1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(a => a[0]);
}
function loadScript(src){
return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("chargement impossible")); document.head.appendChild(s); });
}
async function localAnalyze(dataUrl, cats){
const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
const colors = colorNames(img);
let lines = [];
try {
if (!window.Tesseract) await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js");
const r = await window.Tesseract.recognize(dataUrl, "fra+eng");
lines = (r.data.lines || []).map(l => ({ t: l.text.replace(/[^\p{L}\p{N}' &.,!?-]+/gu, " ").replace(/\s+/g, " ").trim(), h: (l.bbox.y1 - l.bbox.y0), c: l.confidence }))
.filter(l => l.c > 55 && l.t.replace(/[^\p{L}]/gu, "").length >= 3);
} catch (e) { /* OCR indisponible : on garde les couleurs */ }
const text = lines.map(l => l.t).join(" ").toLowerCase();
let title = "";
if (lines.length) { const big = lines.slice().sort((a, b) => b.h - a.h)[0]; title = big.t.slice(0, 60); title = title.charAt(0).toUpperCase() + title.slice(1).toLowerCase(); }
// type : d'abord les mots lus, sinon la forme de l'image
let cat = "";
cats.forEach(c => { if (!cat) { const w = c.toLowerCase().split(/\s+/).filter(x => x.length > 3); if (w.some(x => text.indexOf(x.slice(0, Math.max(4, x.length - 1))) >= 0)) cat = c; } });
if (!cat && /anniversaire|birthday|bienvenue|promo|offre|services|prix|contact|culte|journée|événement|concert/.test(text)) cat = cats.find(c => /affiche/i.test(c)) || "";
if (!cat && lines.length <= 2 && colors.length <= 2) cat = cats.find(c => /logo/i.test(c)) || "";
if (!cat && lines.length >= 3) cat = cats.find(c => /affiche/i.test(c)) || "";
if (!cat) cat = cats[cats.length - 1];
const tones = colors.length ? "Visuel aux tons " + (colors.length > 1 ? colors.slice(0, -1).join(", ") + " et " + colors[colors.length - 1] : colors[0]) + "." : "";
const read = lines.length ? " Texte : « " + lines.slice(0, 3).map(l => l.t).join(" · ").slice(0, 140) + " »." : "";
return { title, category: cat, description: (tones + read).trim() };
}
let analyzing = false;
window.analyzeCurrentPhoto = async function (force) {
if (!photoData || analyzing) return;
analyzing = true;
$("aiAgainBtn").classList.remove("hidden");
if (force) { autoFilled.projectName = autoFilled.projectCategory = autoFilled.projectDescription = true; }
say("aiMessage", "Analyse du visuel en cours…", true);
const cats = categoryList();
let res = null, how = "", err = "";
if (aiKeyCache) {
try { res = await geminiAnalyze(photoData, cats, aiKeyCache); how = "par l'IA"; }
catch (e) { err = e.message; }
}
if (!res) {
try { res = await localAnalyze(photoData, cats); how = "simple (texte et couleurs)"; }
catch (e) { err = err || e.message; }
}
analyzing = false;
if (!res) { say("aiMessage", "Analyse impossible (" + err + "). Remplis les champs à la main.", false); return; }
const match = cats.find(c => c.toLowerCase() === String(res.category).toLowerCase()) || "";
setAuto("projectName", res.title);
setAuto("projectCategory", match || cats[cats.length - 1]);
setAuto("projectDescription", res.description);
say("aiMessage", "Analyse " + how + " terminée" + (err && how.indexOf("simple") >= 0 ? " (l'IA n'a pas répondu : " + err + ")" : "") + ". Vérifie le titre, le type et la description, corrige si besoin, puis publie.", true);
};

/* ---------- Projets ---------- */
function renderProjects(){
$("projectCount").textContent = projects.length;
$("projectList").innerHTML = projects.length ? projects.map(p =>
`<div class="item"><div class="proj">
${p.image && /^data:image\//.test(p.image) ? `<img class="thumb" src="${p.image}" alt="">` : `<div class="thumb"></div>`}
<div class="info"><strong>${escapeText(p.name)}</strong><div class="muted">${escapeText(p.category)} — ${escapeText(p.description)}${Array.isArray(p.images) && p.images.length > 1 ? " — " + p.images.length + " photos" : ""}</div></div>
<button class="small danger" data-del="${escapeText(p.id)}">Supprimer</button>
</div>
<div class="actions">
<button class="small wa" data-sharewa="${escapeText(p.id)}">Partager sur WhatsApp</button>
<button class="small fb" data-sharefb="${escapeText(p.id)}">Partager sur Facebook</button>
</div>
<div class="actions hidden" id="fbacc_${escapeText(p.id)}">
<button class="small fb" data-shareacc="1" data-pid="${escapeText(p.id)}">Publier sur compte 1</button>
<button class="small fb" data-shareacc="2" data-pid="${escapeText(p.id)}">Publier sur compte 2</button>
</div></div>`
).join("") : "<p class='muted'>Aucun projet pour le moment.</p>";
}
$("projectList").addEventListener("click", async e => {
const g = n => e.target.getAttribute && e.target.getAttribute(n);
const id = g("data-del"), wa = g("data-sharewa"), fb = g("data-sharefb"), acc = g("data-shareacc");
if (wa) { openShare(wa, "whatsapp", 0); return; }
if (fb) { const box = $("fbacc_" + fb); if (box) box.classList.toggle("hidden"); return; }
if (acc) { openShare(g("data-pid"), "facebook", Number(acc)); return; }
if (!id) return;
if (!confirm("Supprimer ce projet ?")) return;
try {
await deleteDoc(doc(db,"projects",id));
projects = projects.filter(p => p.id !== id);
renderProjects();
} catch (err) { say("projectMessage","Suppression impossible : " + err.code); }
});

/* ---------- Partage d'un projet : WhatsApp / Facebook (comptes 1 et 2) ---------- */
let shareCtx = null;
function projectShareText(p){
const d = p.description && p.description !== "Aucune description" ? " — " + p.description : "";
return p.name + d + "\n" + SITE_URL + "#travaux";
}
function dataUrlToFile(dataUrl, name){
const parts = dataUrl.split(","), mime = (parts[0].match(/:(.*?);/) || [])[1] || "image/jpeg";
const bin = atob(parts[1]), u8 = new Uint8Array(bin.length);
for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
return new File([u8], name, { type: mime });
}
function downloadImage(p){
const a = document.createElement("a");
a.href = p.image; a.download = (p.name || "visuel").replace(/[^\w-]+/g, "_") + ".jpg";
document.body.appendChild(a); a.click(); a.remove();
}
function waAppName(){ return waAppChoice() === "business" ? "WhatsApp Business" : "WhatsApp"; }
function fbAppName(n){ const a = fbAppOf($("fbApp" + n).value); return a === "lite" ? "Facebook Lite" : a === "fb" ? "Facebook" : "Facebook"; }
window.openShare = function (id, platform, account) {
const p = projects.find(x => x.id === id);
if (!p) return;
shareCtx = { p, platform, account };
const hasImg = p.image && /^data:image\//.test(p.image);
const isWa = platform === "whatsapp";
const lab = !isWa && fbAccounts[account - 1] && fbAccounts[account - 1].label ? " (" + fbAccounts[account - 1].label + ")" : "";
$("shareTitle").textContent = isWa ? "Partager sur WhatsApp" : "Publier sur le compte " + account + lab;
$("shareSub").textContent = "« " + p.name + " » — " + (hasImg ? "l'image part avec la légende et le lien du site." : "ce projet n'a pas d'image : seul le texte avec le lien sera partagé.");
const opts = isWa
? [["message", "Message", "Envoyer à un contact ou à un groupe"], ["story", "Statut", "Publier dans ton statut WhatsApp"]]
: [["message", "Message", "Envoyer à un ami par Messenger"], ["story", "Story", "Publier dans ta story Facebook"], ["profil", "Profil", "Publier sur ton profil (fil d'actualité)"]];
$("shareOptions").innerHTML = (!isWa ? `<button type="button" class="choice" data-open="1" style="background:#e8f0ff">Ouvrir d'abord le compte ${account}<small>Pour être sûr d'être connecté sur le bon compte (${fbAppName(account)})</small></button>` : "") +
opts.map(o => `<button type="button" class="choice" data-mode="${o[0]}">${o[1]}<small>${o[2]}</small></button>`).join("");
$("shareHint").classList.add("hidden");
$("shareModal").classList.remove("hidden");
};
window.closeShare = function () { $("shareModal").classList.add("hidden"); shareCtx = null; };
$("shareModal").addEventListener("click", e => { if (e.target.id === "shareModal") closeShare(); });
$("shareOptions").addEventListener("click", e => {
const b = e.target.closest && e.target.closest("button"); if (!b || !shareCtx) return;
if (b.getAttribute("data-open")) {
const n = shareCtx.account, url = facebookUrl(fbAccounts[n - 1] && fbAccounts[n - 1].url);
if (!url) { showHint("Enregistre d'abord le compte " + n + " dans « Mes comptes Facebook » (onglet Membres)."); return; }
openInFbApp(url, fbAccounts[n - 1].app); return;
}
runShare(b.getAttribute("data-mode"));
});
function showHint(t){ const h = $("shareHint"); h.textContent = t; h.classList.remove("hidden"); }
async function runShare(mode){
const { p, platform, account } = shareCtx;
const text = projectShareText(p);
const hasImg = p.image && /^data:image\//.test(p.image);
copyText(text); // Facebook ignore souvent le texte envoyé : la légende est aussi copiée, il suffit de la coller
const isWa = platform === "whatsapp";
const app = isWa ? waAppName() : fbAppName(account);
const hints = isWa
? { message: "Choisis « " + app + " », puis le contact ou le groupe. Appuie sur Envoyer.", story: "Choisis « " + app + " », puis « Mon statut ». Appuie sur Envoyer." }
: { message: "Choisis « Messenger », puis ton ami.", story: "Choisis « " + app + " », puis « Story » (compte " + account + ").", profil: "Choisis « " + app + " », puis « Fil d'actualité » (compte " + account + "). Si la légende n'apparaît pas, colle-la : elle est copiée." };
showHint(hints[mode] || "");
try {
if (hasImg && navigator.canShare) {
const file = dataUrlToFile(p.image, (p.name || "visuel").replace(/[^\w-]+/g, "_") + ".jpg");
if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: p.name }); return; }
} else if (!hasImg && navigator.share) { await navigator.share({ text, title: p.name }); return; }
} catch (e) { if (e && e.name === "AbortError") return; }
// Partage direct impossible (ordinateur, ancien navigateur) : image enregistrée + lien ouvert
if (hasImg) downloadImage(p);
if (isWa) {
waOpen("", text);
showHint("L'image est enregistrée sur cet appareil. " + (mode === "story" ? "Dans WhatsApp, ouvre « Statut » et ajoute l'image." : "Dans WhatsApp, choisis le contact et joins l'image enregistrée.") + " La légende est copiée.");
} else if (mode === "message") {
if (isMobile) location.href = "fb-messenger://share/?link=" + encodeURIComponent(SITE_URL + "#travaux"); else window.open("https://www.messenger.com/", "_blank", "noopener");
showHint("L'image est enregistrée : joins-la dans la conversation. La légende est copiée.");
} else if (mode === "story") {
openInFbApp("https://www.facebook.com/", fbAccounts[account - 1] && fbAccounts[account - 1].app);
showHint("L'image est enregistrée : dans " + app + ", crée une Story avec cette image. La légende est copiée.");
} else {
openInFbApp("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(SITE_URL + "#travaux"), fbAccounts[account - 1] && fbAccounts[account - 1].app);
showHint("Le lien du site s'ouvre pour publication. L'image est enregistrée : ajoute-la à ta publication. La légende est copiée.");
}
}
const CLOTHES_RE = /marque|v[êe]tement/i, LOGO_RE = /logo/i, PHOTO_MAX = 5;
let multiData = [];
// Logos et marques de vêtements : 3 à 5 photos. Tout le reste : 2 à 5 photos.
function isMulti(){ const c = $("projectCategory").value; return CLOTHES_RE.test(c) || LOGO_RE.test(c); }
// Logos et marques de vêtements : 3 à 5 photos. Toutes les autres catégories : 1 seule photo.
function photoRule(){ return { min: 3, max: PHOTO_MAX }; }
function photoTotal(){ return (photoData ? 1 : 0) + multiData.length; }
function refreshMulti(){
$("multiBox").classList.toggle("hidden", !isMulti());
const r = photoRule(), n = photoTotal();
$("multiTitle").textContent = "Photos de ce projet : " + r.min + " minimum, " + r.max + " maximum";
$("multiCount").textContent = n + " photo(s) sur " + r.max + (n < r.min ? " : il en faut au moins " + r.min + " (la photo du haut compte pour 1)." : " : c'est bon" + (n < r.max ? ", tu peux en ajouter jusqu'à " + r.max + "." : "."));
$("multiThumbs").innerHTML = multiData.map((d, i) => '<span style="position:relative"><img src="' + d + '" style="width:64px;height:64px;object-fit:cover;border-radius:8px"><button type="button" data-mrm="' + i + '" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:#c0392b;color:#fff;padding:0">×</button></span>').join("");
}
$("projectCategory").addEventListener("change", refreshMulti);
let multiSig = ""; setInterval(() => { const sig = $("projectCategory").value + "|" + (photoData ? 1 : 0) + "|" + multiData.length; if (sig !== multiSig) { multiSig = sig; refreshMulti(); } }, 500);
$("multiThumbs").addEventListener("click", e => { const b = e.target.closest("[data-mrm]"); if (b) { multiData.splice(Number(b.getAttribute("data-mrm")), 1); refreshMulti(); } });
$("multiPhotos").addEventListener("change", async e => {
const files = Array.from(e.target.files || []);
e.target.value = "";
const room = PHOTO_MAX - photoTotal();
if (files.length > room) say("projectMessage", "Maximum " + PHOTO_MAX + " photos : les photos en trop sont ignorées.");
for (const f of files.slice(0, Math.max(0, room))) {
try { say("projectMessage", "Préparation des images…", true); multiData.push(await compress(f, 170000)); }
catch (err) { say("projectMessage", "Une image n'est pas utilisable : " + err.message); }
}
if (files.length <= room) say("projectMessage", "", true);
refreshMulti();
});
async function addMulti(name){
const r = photoRule();
if (!photoData) { alert("Ajoute d'abord la photo principale (en haut)."); return; }
if (photoTotal() < r.min) { alert("Pour cette catégorie, ajoute au moins " + r.min + " photos (maximum " + r.max + "). Tu en as " + photoTotal() + "."); return; }
$("addProjectBtn").disabled = true;
const all = [photoData].concat(multiData);
const total = all.length;
try {
say("projectMessage", "Enregistrement du bloc de " + total + " photos…", true);
const data = {
name,
category: $("projectCategory").value,
description: $("projectDescription").value.trim() || "Aucune description",
image: all[0],
images: all,
createdAt: serverTimestamp()
};
const ref = await addDoc(collection(db,"projects"), data);
projects.unshift({id: ref.id, ...data});
multiData = []; $("projectName").value = ""; $("projectDescription").value = "";
$("projectPhoto").value = ""; photoData = ""; $("photoPreview").classList.add("hidden");
$("aiAgainBtn").classList.add("hidden"); say("aiMessage","", true);
autoFilled.projectName = autoFilled.projectCategory = autoFilled.projectDescription = false;
refreshMulti(); renderProjects();
say("projectMessage", "Projet de " + total + " photos publié sur le site. Pense à prévenir tes membres (onglet Membres).", true);
suggestNews(NEWS_PRESETS.visuels);
} catch (e) { say("projectMessage", "Échec de l'enregistrement : " + (e.code || e.message)); }
$("addProjectBtn").disabled = false;
}
window.addProject = async function () {
const name = $("projectName").value.trim();
if (!name) { alert("Entre le nom du projet."); return; }
if (isMulti()) { addMulti(name); return; }
$("addProjectBtn").disabled = true;
say("projectMessage","Enregistrement…", true);
try {
const data = {
name,
category: $("projectCategory").value,
description: $("projectDescription").value.trim() || "Aucune description",
image: photoData,
createdAt: serverTimestamp()
};
const ref = await addDoc(collection(db,"projects"), data);
projects.unshift({id: ref.id, ...data});
$("projectName").value = ""; $("projectDescription").value = "";
$("projectPhoto").value = ""; photoData = "";
$("photoPreview").classList.add("hidden");
$("aiAgainBtn").classList.add("hidden"); say("aiMessage","", true);
autoFilled.projectName = autoFilled.projectCategory = autoFilled.projectDescription = false;
renderProjects();
say("projectMessage","Projet ajouté et publié sur le site. Pense à prévenir tes membres (onglet Membres).", true);
suggestNews(NEWS_PRESETS.visuels);
} catch (e) {
say("projectMessage","Échec de l'enregistrement : " + (e.code || e.message));
}
$("addProjectBtn").disabled = false;
};

window.exportCsv = function (kind) {
const D = {
members: [members, ["Nom","WhatsApp","Facebook","Email","Date"], m => [m.name, m.whatsapp && "+" + m.whatsapp, m.facebook, m.email, fmtDateTime(m.createdAt)]],
quotes: [quotes, ["Nom","WhatsApp","Service","Budget","Délai","Message","Statut","Date"], q => [q.name, q.whatsapp && "+" + q.whatsapp, q.service, q.budget, q.delay, q.message, q.status === "new" ? "Nouveau" : "Traité", fmtDateTime(q.createdAt)]],
orders: [orders, ["Nom","WhatsApp","Offre","Prix","Message","Statut","Date"], o => [o.name, o.whatsapp && "+" + o.whatsapp, o.offerTitle, o.offerPrice, o.message, o.status === "new" ? "Nouvelle" : "Traitée", fmtDateTime(o.createdAt)]]
}[kind];
if (!D[0].length) { alert("Rien à exporter pour le moment."); return; }
const cell = v => { v = String(v == null ? "" : v).replace(/\r?\n/g, " "); if (/^[=@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
const csv = "\ufeff" + [D[1]].concat(D[0].map(D[2])).map(r => r.map(cell).join(";")).join("\r\n");
const a = document.createElement("a");
a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
a.download = "minzoto-" + kind + "-" + new Date().toISOString().slice(0, 10) + ".csv";
document.body.appendChild(a); a.click(); a.remove();
};

/* ---------- Tarifs ---------- */
window.savePrices = async function () {
config.prices = { logo: $("logoPrice").value.trim(), poster: $("posterPrice").value.trim(), portrait: $("portraitPrice").value.trim() };
readExtraInputs();
try {
await setDoc(doc(db,"site","config"), config, {merge:true});
say("priceMessage","Tarifs enregistrés et publiés. Pense à prévenir tes membres (onglet Membres).", true);
suggestNews(NEWS_PRESETS.tarifs);
} catch (e) { say("priceMessage","Échec : " + (e.code || e.message)); }
};

/* ---------- Textes du site ---------- */
window.saveTexts = async function () {
const wa = normPhone($("whatsapp").value);
if (!phoneOk(wa)) { say("textMessage","Numéro WhatsApp invalide. Écris-le comme d'habitude, par exemple 081 234 5678."); return; }
$("whatsapp").value = wa;
config.texts = { heroTitle1: $("heroTitle1").value.trim(), heroTitle2: $("heroTitle2").value.trim(),
heroText: $("heroText").value.trim(), whatsapp: wa, footer: $("footerTxt").value.trim() };
try {
await setDoc(doc(db,"site","config"), config, {merge:true});
say("textMessage","Textes enregistrés et publiés.", true);
} catch (e) { say("textMessage","Échec : " + (e.code || e.message)); }
};


/* ---------- Tous les textes du site + photo du créateur ---------- */
const TEXT_FIELDS = [{"k": "introBtn", "l": "Intro : texte sous l'étoile", "d": "Clique sur l'étoile", "m": false}, {"k": "headerJoin", "l": "Bouton jaune en haut à droite", "d": "Devenir membre", "m": false}, {"k": "navWorks", "l": "Menu : Travaux", "d": "Travaux", "m": false}, {"k": "navPrices", "l": "Menu : Tarifs", "d": "Tarifs", "m": false}, {"k": "navQuote", "l": "Menu : Devis", "d": "Devis", "m": false}, {"k": "navMember", "l": "Menu : Membre", "d": "Membre", "m": false}, {"k": "navContact", "l": "Menu : Contact", "d": "Contact", "m": false}, {"k": "heroBtn1", "l": "Accueil : bouton 1", "d": "Découvrir mes travaux", "m": false}, {"k": "heroBtn2", "l": "Accueil : bouton 2", "d": "Me contacter", "m": false}, {"k": "pitchTitle", "l": "Devenir membre : titre", "d": "Deviens membre, c'est gratuit", "m": false}, {"k": "pitchText", "l": "Devenir membre : texte pour convaincre", "d": "Sois le premier prévenu des nouveaux visuels, offres et tarifs, directement sur WhatsApp ou Facebook.", "m": true}, {"k": "pitchBtn", "l": "Devenir membre : bouton", "d": "Je deviens membre", "m": false}, {"k": "creatorRole", "l": "Créateur : rôle", "d": "Créateur du site", "m": false}, {"k": "creatorName", "l": "Créateur : nom", "d": "Emma", "m": false}, {"k": "whyText", "l": "Pourquoi ce site : texte", "d": "J'ai créé ce site pour montrer mes créations, recevoir vos demandes simplement et vous tenir informés de chaque nouveauté.", "m": true}, {"k": "worksTitle", "l": "Travaux : titre", "d": "Quelques créations", "m": false}, {"k": "worksIntro", "l": "Travaux : texte", "d": "Un aperçu de l'univers créatif de MINZOTO Lab. Touche une création pour la voir en grand.", "m": true}, {"k": "promoTitle", "l": "Promotions : titre", "d": "Promotions en cours", "m": false}, {"k": "promoIntro", "l": "Promotions : texte", "d": "Profite-en avant la fin de l'offre.", "m": false}, {"k": "pricesTitle", "l": "Tarifs : titre", "d": "Services & tarifs", "m": false}, {"k": "pricesIntro", "l": "Tarifs : texte", "d": "Voici des exemples de tarifs. Ils seront à personnaliser.", "m": true}, {"k": "quoteTitle", "l": "Devis : titre", "d": "Demander un devis", "m": false}, {"k": "quoteIntro", "l": "Devis : texte", "d": "Décris ton projet : tu reçois une réponse sur WhatsApp.", "m": true}, {"k": "quoteBtn", "l": "Devis : bouton d'envoi", "d": "Envoyer ma demande", "m": false}, {"k": "avisTitle", "l": "Témoignages : titre", "d": "Ils m'ont fait confiance", "m": false}, {"k": "memberTitle", "l": "Inscription membre : titre", "d": "Deviens membre", "m": false}, {"k": "memberIntro", "l": "Inscription membre : texte", "d": "Laisse ton numéro WhatsApp ou ton compte Facebook (ou les deux) pour être prévenu(e) quand les tarifs changent, qu'une nouvelle offre arrive ou que de nouveaux visuels sont ajoutés. Pas de Gmail en tête ? Ce n'est pas grave, il est facultatif.", "m": true}, {"k": "memberBtn", "l": "Inscription membre : bouton", "d": "Devenir membre", "m": false}, {"k": "contactTitle", "l": "Contact : titre", "d": "Un projet en tête ?", "m": false}, {"k": "contactIntro", "l": "Contact : texte", "d": "Parlons de votre prochaine création.", "m": false}, {"k": "contactBtn", "l": "Contact : bouton WhatsApp", "d": "Contacter sur WhatsApp", "m": false}, {"k": "floatBtn", "l": "Bouton WhatsApp flottant", "d": "WhatsApp", "m": false}];
let creatorPhotoPending = undefined; // undefined = inchangée, "" = remise à l'origine, "data:…" = nouvelle photo
function renderAllTexts(){
const st = config.siteTexts || {};
$("allTextFields").innerHTML = TEXT_FIELDS.map((f, i) => {
const v = st[f.k] != null && String(st[f.k]).trim() ? st[f.k] : f.d;
const field = f.m
? `<textarea id="at_${i}" style="min-height:90px">${escapeText(v)}</textarea>`
: `<input id="at_${i}" value="${escapeText(v)}">`;
return `<label for="at_${i}">${escapeText(f.l)}</label>${field}`;
}).join("");
const photo = st.creatorPhoto;
if (photo && /^data:image\//.test(photo)) { $("creatorPreview").src = photo; $("creatorPreview").classList.remove("hidden"); }
else $("creatorPreview").classList.add("hidden");
say("creatorPhotoMsg", photo ? "Photo personnalisée en ligne." : "Photo d'origine du site en ligne.", true);
}
async function squarePhoto(file, size){
const im = await loadImage(file);
const side = Math.min(im.width, im.height);
const sx = (im.width - side) / 2, sy = (im.height - side) * 0.3;
const c = document.createElement("canvas"); c.width = c.height = size;
const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, size, size);
x.drawImage(im, sx, sy, side, side, 0, 0, size, size);
return c.toDataURL("image/jpeg", 0.85);
}
$("creatorPhotoInput").addEventListener("change", async e => {
const f = e.target.files[0]; if (!f) return;
try {
creatorPhotoPending = await squarePhoto(f, 520);
$("creatorPreview").src = creatorPhotoPending; $("creatorPreview").classList.remove("hidden");
say("creatorPhotoMsg", "Nouvelle photo prête : appuie sur « Enregistrer tous les textes et la photo ».", true);
} catch (err) { say("creatorPhotoMsg", "Photo non utilisable."); }
});
window.resetCreatorPhoto = function () {
creatorPhotoPending = "";
$("creatorPreview").classList.add("hidden"); $("creatorPhotoInput").value = "";
say("creatorPhotoMsg", "La photo d'origine reviendra après l'enregistrement.", true);
};
window.saveAllTexts = async function () {
const out = {};
TEXT_FIELDS.forEach((f, i) => {
const v = $("at_" + i).value.trim();
if (v && v !== f.d) out[f.k] = v.slice(0, 600);
});
const old = (config.siteTexts || {}).creatorPhoto;
const photo = creatorPhotoPending === undefined ? old : creatorPhotoPending;
if (photo) out.creatorPhoto = photo;
try {
await setDoc(doc(db,"site","config"), { siteTexts: out }, { mergeFields: ["siteTexts"] });
config.siteTexts = out; creatorPhotoPending = undefined;
say("allTextMessage", "Textes et photo enregistrés et publiés sur le site.", true);
} catch (e) { say("allTextMessage", "Échec : " + (e.code || e.message)); }
};

/* ---------- Services ---------- */
/* Catégories proposées pour un visuel : les catégories de base + tous les services ajoutés */
const BASE_CATEGORIES = ["Logo","Affiche","Portrait numérique","Retouche photo"];
function refreshCategoryOptions(){
const sel = $("projectCategory");
if (!sel) return;
const current = sel.value;
const extra = extraServices().filter(n => !BASE_CATEGORIES.includes(n) && n !== "Autre création");
const list = BASE_CATEGORIES.concat(extra, ["Autre création"]);
sel.innerHTML = list.map(c => `<option>${escapeText(c)}</option>`).join("");
if (list.includes(current)) sel.value = current;
}
function renderServices(){
$("serviceCount").textContent = config.services.length;
refreshCategoryOptions();
$("serviceList").innerHTML = config.services.map((s,i) =>
`<div class="item row"><strong>${escapeText(s)}</strong><button class="small danger" data-delsvc="${i}">Supprimer</button></div>`
).join("");
renderPriceExtras();
}
/* Prix des services ajoutés : une case par service dans « Mes tarifs » */
function extraServices(){ return config.services.filter(s => !DEFAULT_SERVICES.includes(s)); }
function readExtraInputs(){
const map = {};
(config.extras || []).forEach(x => { if (x && x.name) map[x.name] = x.price; });
document.querySelectorAll(".extra-price").forEach(i => { map[i.getAttribute("data-svc")] = i.value.trim(); });
config.extras = extraServices().map(n => ({ name: n, price: map[n] || "" }));
}
function renderPriceExtras(){
readExtraInputs();
$("extraPriceList").innerHTML = config.extras.map((x, i) =>
`<label for="extraPrice${i}">${escapeText(x.name)}</label><input class="extra-price" id="extraPrice${i}" data-svc="${escapeText(x.name)}" value="${escapeText(x.price || "Prix sur demande")}">`
).join("");
}
$("serviceList").addEventListener("click", async e => {
const i = e.target.getAttribute && e.target.getAttribute("data-delsvc");
if (i === null || i === undefined) return;
config.services.splice(Number(i), 1);
await saveServices();
});
async function saveServices(){
readExtraInputs();
try {
await setDoc(doc(db,"site","config"), config, {merge:true});
renderServices();
say("serviceMessage","Services enregistrés.", true);
return true;
} catch (e) { say("serviceMessage","Échec : " + (e.code || e.message)); return false; }
}
window.addService = async function () {
const v = $("newService").value.trim();
if (!v) return;
config.services.push(v); $("newService").value = "";
if (await saveServices()) {
say("serviceMessage","Offre ajoutée et publiée sur le site. Fixe son prix dans « Mes tarifs », puis prévenis tes membres (onglet Membres).", true);
suggestNews("Nouvelle offre : " + v + ". Viens la découvrir sur le site !");
}
};
