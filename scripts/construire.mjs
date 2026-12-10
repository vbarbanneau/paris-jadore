// Construit les pages traduites et prépare le lancement. Node seul, aucune dépendance.
//
//   node scripts/construire.mjs                  pages /<langue>/ + dictionnaires JS + CSS allégée (aperçu)
//   node scripts/construire.mjs --etat           avancement de chaque langue
//   node scripts/construire.mjs --langue ko      crée langues/ko.json à traduire
//   node scripts/construire.mjs --lancement      sortie prête pour le FTP dans _lancement/ (domaine officiel)
//
// Le français reste la source : les pages HTML de la racine, avec data-i18n (texte) et data-i18n-attr (attributs).
// Les textes produits par le JavaScript sont dans langues/fr.json (même clés dans chaque langue).
// Les réglages (langues, adresses de base) sont dans langues.json.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, cpSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const option = (n) => args.includes(n);
const valeur = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const lire = (f) => readFileSync(join(RACINE, f), "utf8");
const ecrire = (f, t) => { mkdirSync(dirname(join(RACINE, f)), { recursive: true }); writeFileSync(join(RACINE, f), t); };
const json = (f) => JSON.parse(lire(f));

const CONFIG = json("langues.json");
const LANGUES = CONFIG.langues;
const DEFAUT = LANGUES.find((l) => l.code === CONFIG.defaut) || LANGUES[0];
const ACTIVES = LANGUES.filter((l) => l.actif);
const BASE_APERCU = CONFIG.base.apercu;
const LANCEMENT = option("--lancement");
const BASE = LANCEMENT ? CONFIG.base.lancement : BASE_APERCU;

/* ---------- Analyse HTML minimale (balises, éléments, attributs) ---------- */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RE_BALISE = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/y;

function balises(html) {
  const out = [];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) break;
    if (html.startsWith("<!--", lt)) { const f = html.indexOf("-->", lt); i = f < 0 ? html.length : f + 3; continue; }
    RE_BALISE.lastIndex = lt;
    const m = RE_BALISE.exec(html);
    if (!m) { i = lt + 1; continue; }
    const nom = m[2].toLowerCase();
    out.push({ debut: lt, fin: lt + m[0].length, nom, ferme: m[1] === "/", auto: m[4] === "/" || VOID.has(nom), attrs: m[3], brut: m[0] });
    i = lt + m[0].length;
    if (!m[1] && (nom === "script" || nom === "style")) {
      const f = html.toLowerCase().indexOf("</" + nom, i);
      i = f < 0 ? html.length : f;
    }
  }
  return out;
}
function attr(attrs, nom) {
  const m = new RegExp("(?:^|\\s)" + nom + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))", "i").exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
}
function fixerAttr(balise, nom, valeur) {
  const v = valeur.replace(/&(?!#?\w+;)/g, "&amp;").replace(/"/g, "&quot;");
  const re = new RegExp("(\\s" + nom + "\\s*=\\s*)(?:\"[^\"]*\"|'[^']*'|[^\\s\"'>]+)", "i");
  if (re.test(balise)) return balise.replace(re, (_, p) => `${p}"${v}"`);
  return balise.replace(/\s*(\/?)>$/, (_, s) => ` ${nom}="${v}"${s ? " /" : ""}>`);
}
const echapper = (t) => t.replace(/&(?!#?\w+;)/g, "&amp;");
const ENTITES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&nbsp;": " ", "&apos;": "'" };
const texteSimple = (h) => h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&(#x?\w+|\w+);/g, (e) => ENTITES[e] ?? e).replace(/\s+/g, " ").trim();

// Éléments portant data-i18n : [{ debut, fin (de l'intérieur), cle }]
function elementsI18n(html, bals) {
  const res = [];
  let finExterne = -1;
  for (let k = 0; k < bals.length; k++) {
    const b = bals[k];
    if (b.ferme || b.auto || b.debut < finExterne) continue;
    const cle = attr(b.attrs, "data-i18n");
    if (cle == null) continue;
    let prof = 1, f = -1;
    for (let j = k + 1; j < bals.length; j++) {
      if (bals[j].nom !== b.nom || bals[j].auto) continue;
      prof += bals[j].ferme ? -1 : 1;
      if (prof === 0) { f = j; break; }
    }
    if (f < 0) continue;
    res.push({ debut: b.fin, fin: bals[f].debut, cle, balise: b });
    finExterne = bals[f].fin;
  }
  return res;
}
function specsAttr(b) {
  const s = attr(b.attrs, "data-i18n-attr");
  return s ? s.split("|").map((p) => { const i = p.indexOf(":"); return [p.slice(0, i), p.slice(i + 1)]; }) : [];
}

// Toutes les clés d'une page française, avec leur texte français : { cle: texte brut ou html }
function clesDePage(html) {
  const bals = balises(html);
  const r = {};
  for (const e of elementsI18n(html, bals)) r[e.cle] = html.slice(e.debut, e.fin).trim();
  for (const b of bals) {
    if (b.ferme) continue;
    for (const [a, c] of specsAttr(b)) { const v = attr(b.attrs, a); if (v != null) r[c] = v.replace(/&(#x?\w+|\w+);/g, (e) => ENTITES[e] ?? e); }
  }
  return r;
}

/* ---------- Pages ---------- */
const pages = readdirSync(RACINE).filter((f) => f.endsWith(".html")).sort();
const source = Object.fromEntries(pages.map((p) => [p, lire(p)]));
const frJs = json("langues/fr.json");
const universFr = {}; // clé -> texte français
for (const p of pages) Object.assign(universFr, clesDePage(source[p]));
for (const [k, v] of Object.entries(frJs)) if (!(k in universFr)) universFr[k] = v;
const cles = Object.keys(universFr).sort();

function dictionnaire(code) {
  const f = `langues/${code}.json`;
  return existsSync(join(RACINE, f)) ? json(f) : null;
}

/* ---------- --langue : crée un dictionnaire à traduire ---------- */
if (valeur("--langue")) {
  const code = valeur("--langue");
  const l = LANGUES.find((x) => x.code === code);
  if (!l) { console.error(`Langue « ${code} » inconnue : ajoutez-la d'abord dans langues.json.`); process.exit(1); }
  const f = `langues/${code}.json`;
  if (existsSync(join(RACINE, f)) && !option("--force")) { console.error(`${f} existe déjà (--force pour l'écraser).`); process.exit(1); }
  const o = {};
  for (const k of cles) o[k] = universFr[k];
  ecrire(f, "{\n" + Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
  console.log(`${f} créé : ${cles.length} clés, texte français à traduire. Passez ensuite "actif": true dans langues.json et lancez node scripts/construire.mjs.`);
  process.exit(0);
}

/* ---------- --etat ---------- */
function etat(l) {
  const d = dictionnaire(l.code);
  if (l.code === DEFAUT.code) return { l, total: cles.length, ok: cles.length, manquantes: [], identiques: 0, inutiles: [] };
  if (!d) return { l, total: cles.length, ok: 0, manquantes: cles, identiques: 0, inutiles: [], absent: true };
  const manquantes = cles.filter((k) => !(k in d));
  const identiques = cles.filter((k) => k in d && d[k] === universFr[k] && universFr[k].length > 12).length;
  const inutiles = Object.keys(d).filter((k) => !(k in universFr));
  return { l, total: cles.length, ok: cles.length - manquantes.length, manquantes, identiques, inutiles };
}
if (option("--etat")) {
  console.log(`Clés à traduire : ${cles.length}\n`);
  for (const l of LANGUES) {
    const e = etat(l);
    const pc = Math.round((e.ok / e.total) * 100);
    console.log(`${l.code.padEnd(3)} ${l.nom.padEnd(10)} ${l.actif ? "active  " : "inactive"} ${String(pc).padStart(3)} %  (${e.ok}/${e.total})` +
      (e.absent ? "  fichier absent : node scripts/construire.mjs --langue " + l.code : e.manquantes.length ? `  ${e.manquantes.length} manquantes` : "") +
      (e.identiques ? `  ${e.identiques} identiques au français (à vérifier)` : "") + (e.inutiles.length ? `  ${e.inutiles.length} inutilisées` : ""));
    if (e.manquantes.length && e.manquantes.length <= 15) console.log("      manque : " + e.manquantes.join(", "));
  }
  process.exit(0);
}

/* ---------- Traduction d'une page ---------- */
const slugPage = (p) => p; // mêmes noms de fichiers dans toutes les langues
const dossierDe = (l) => l.dossier || "";
const profondeur = (l) => (dossierDe(l) ? dossierDe(l).split("/").length : 0);
const prefixeRacine = (l) => "../".repeat(profondeur(l));

function urlPage(l, p) {
  const d = dossierDe(l);
  if (p === "index.html") return BASE + (d ? d + "/" : "");
  return BASE + (d ? d + "/" : "") + slugPage(p);
}
function lienRelatif(depuis, vers, p) {
  const a = dossierDe(depuis), b = dossierDe(vers);
  const cible = (b ? b + "/" : "") + slugPage(p);
  if (a === b) return slugPage(p);
  return "../".repeat(profondeur(depuis)) + cible;
}

function blocTete(l, p) {
  const autres = ACTIVES.filter((x) => x.code !== l.code);
  const L = [];
  L.push(`<link rel="canonical" href="${urlPage(l, p)}">`);
  for (const x of ACTIVES) L.push(`<link rel="alternate" hreflang="${x.code}" href="${urlPage(x, p)}">`);
  L.push(`<link rel="alternate" hreflang="x-default" href="${urlPage(DEFAUT, p)}">`);
  L.push(`<meta property="og:url" content="${urlPage(l, p)}">`);
  L.push(`<meta property="og:locale" content="${l.og}">`);
  for (const x of autres) L.push(`<meta property="og:locale:alternate" content="${x.og}">`);
  return L.join("\n");
}
function blocLangue(l, p) {
  const autres = ACTIVES.filter((x) => x.code !== l.code);
  if (autres.length <= 1) {
    const x = autres[0];
    if (!x) return "";
    return `<a class="lang" href="${lienRelatif(l, x, p)}" hreflang="${x.code}" lang="${x.code}" aria-label="${x.nom}">${x.code.toUpperCase()}</a>`;
  }
  const items = ACTIVES.map((x) => x.code === l.code
    ? `<li><span aria-current="true" lang="${x.code}">${x.nom}</span></li>`
    : `<li><a href="${lienRelatif(l, x, p)}" hreflang="${x.code}" lang="${x.code}">${x.nom}</a></li>`).join("");
  return `<details class="lang lang--menu"><summary aria-label="${l.nom}">${l.code.toUpperCase()}</summary><ul>${items}</ul></details>`;
}

function chaineJson(o, tr) {
  if (typeof o === "string") return tr(o);
  if (Array.isArray(o)) return o.map((x) => chaineJson(x, tr));
  if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, chaineJson(v, tr)]));
  return o;
}

function construirePage(p, l, dict, manques, signaler) {
  let html = source[p];
  const estDefaut = l.code === DEFAUT.code;
  // 1. Textes et attributs
  if (!estDefaut) {
    const bals = balises(html);
    const rempl = [];
    for (const e of elementsI18n(html, bals)) {
      if (dict[e.cle] == null) { manques.add(e.cle); continue; }
      rempl.push([e.debut, e.fin, echapper(dict[e.cle])]);
    }
    for (const b of bals) {
      if (b.ferme) continue;
      const sp = specsAttr(b);
      if (!sp.length) continue;
      let nb = b.brut;
      for (const [a, c] of sp) { if (dict[c] == null) { manques.add(c); continue; } nb = fixerAttr(nb, a, dict[c]); }
      if (nb !== b.brut && !rempl.some(([d, f]) => b.debut > d && b.debut < f)) rempl.push([b.debut, b.fin, nb]);
    }
    rempl.sort((a, b) => b[0] - a[0]);
    // Une balise qui porte à la fois data-i18n et data-i18n-attr est remplacée deux fois : on garde la balise, puis l'intérieur.
    for (const [d, f, t] of rempl) html = html.slice(0, d) + t + html.slice(f);
    // JSON-LD : un texte identique à un texte français du site est traduit par la clé de ce texte.
    const idx = {};
    for (const [k, v] of Object.entries(universFr)) idx[texteSimple(v)] = k;
    html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (_, a, j, c) => {
      const o = JSON.parse(j);
      const t = chaineJson(o, (s) => {
        const k = idx[texteSimple(s)];
        if (k && dict[k] != null) return texteSimple(dict[k]);
        if (/\p{L}{3,}\s+\p{L}{3,}\s+\p{L}{3,}/u.test(s) && !/^https?:/.test(s)) signaler(`${p} (${l.code}) JSON-LD non traduit : « ${s.slice(0, 60)} »`);
        return s;
      });
      return a + JSON.stringify(t) + c;
    });
    html = html.replace(/ data-i18n(-attr)?="[^"]*"/g, "");
  }
  // 2. Langue, racine, chemins
  html = html.replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${l.code}"${profondeur(l) ? ` data-root="${prefixeRacine(l)}"` : ""}>`);
  if (profondeur(l)) {
    const pre = prefixeRacine(l);
    html = html.replace(/(\s(?:href|src|data-src|poster)=")(assets\/[^"]*)"/g, (_, a, u) => `${a}${pre}${u}"`);
    html = html.replace(/(\s(?:srcset|data-srcset)=")([^"]*)"/g, (_, a, u) => `${a}${u.split(",").map((c) => c.trim().replace(/^assets\//, pre + "assets/")).join(", ")}"`);
    html = html.replace(/url\((['"]?)assets\//g, (_, q) => `url(${q}${pre}assets/`);
  }
  html = html.replace(/(assets\/js\/)textes\.[a-z-]+\.js/g, `$1textes.${l.code}.js`);
  html = html.replace(/assets\/css\/site\.css/g, "assets/css/site.min.css");
  html = html.replace(/(<input type="hidden" name="language" value=")[^"]*"/, `$1${l.mews}"`).replace(/language=fr-FR/g, `language=${l.mews}`);
  // 3. Polices propres à la langue (alphabets que les polices du site ne couvrent pas)
  html = html.replace(/<!--police:start-->[\s\S]*?<!--police:end-->\n?/, "");
  if (l.polices) {
    const pre = prefixeRacine(l);
    let b = "";
    if (l.polices.css) b += `<link rel="stylesheet" href="${pre}${l.polices.css}">\n`;
    b += `<style>:root{${l.polices.serif ? `--serif:${l.polices.serif};` : ""}${l.polices.sans ? `--sans:${l.polices.sans};` : ""}}</style>\n`;
    html = html.replace(/(<link rel="stylesheet" href="[^"]*assets\/css\/site\.min\.css">)/, `$1\n<!--police:start-->\n${b}<!--police:end-->`);
  }
  // 4. Balises de tête : canonical, hreflang, og
  html = html.replace(/<meta property="og:(?:url|locale|locale:alternate)" content="[^"]*">\n?/g, "");
  html = html.replace(/<link rel="(?:canonical|alternate)"[^>]*>\n?/g, "");
  html = html.replace(/<!--i18n:start-->[\s\S]*?<!--i18n:end-->\n?/, "").replace(/(<meta property="og:image"[^>]*>)\n+/, "$1\n");
  const marque = `<!--i18n:start-->\n${blocTete(l, p)}\n<!--i18n:end-->\n`;
  html = html.replace(/(<link rel="icon" type="image\/png" sizes="32x32")/, marque + "$1");
  // og:title / og:description suivent le titre et la description
  const titre = (/<title[^>]*>([\s\S]*?)<\/title>/.exec(html) || [])[1];
  const desc = (/<meta name="description" content="([^"]*)"/.exec(html) || [])[1];
  if (titre) html = html.replace(/(<meta property="og:title" content=")[^"]*"/, `$1${echapper(titre.trim()).replace(/"/g, "&quot;")}"`);
  if (desc) html = html.replace(/(<meta property="og:description" content=")[^"]*"/, `$1${desc}"`);
  // 5. Sélecteur de langue
  const sel = `<!--lang:start-->${blocLangue(l, p)}<!--lang:end-->`;
  if (/<!--lang:start-->/.test(html)) html = html.replace(/<!--lang:start-->[\s\S]*?<!--lang:end-->/, () => sel);
  else html = html.replace(/<button class="lang"[^>]*>[^<]*<\/button>/, () => sel);
  // 6. Adresse de base
  if (BASE !== BASE_APERCU) html = html.split(BASE_APERCU).join(BASE);
  return html;
}

// Français résiduel dans une page non française (repère simple, à relire)
const MOTS_FR = /\b(le|la|les|des|une|un|vous|votre|vos|pour|avec|dans|sur|est|sont|nous|ce soir|chambre|réserver|décor|décors)\b/gi;
function residuFrancais(html) {
  const t = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&\w+;/g, " ");
  const phrases = t.split(/[.!?\n·|]/).map((s) => s.trim()).filter((s) => s.length > 6);
  return phrases.filter((s) => (s.match(MOTS_FR) || []).length >= 2 && !/^[«“"]/.test(s)).slice(0, 5);
}

/* ---------- Construction ---------- */
const avert = [];
const erreurs = [];
const sortie = LANCEMENT ? "_lancement" : "";

function pageSortie(l, p) { return (LANCEMENT ? "_lancement/" : "") + (dossierDe(l) ? dossierDe(l) + "/" : "") + p; }

function retirerConceptPourLancement(html) {
  return html
    .replace(/<meta name="robots" content="noindex, nofollow">\n?/g, "")
    .replace(/<div class="concept" id="concept">[\s\S]*?<\/div>\n?/, "")
    .replace(/<p><span data-i18n="concept\.text">[\s\S]*?<\/p>\n?/, "")
    .replace(/<p><span>[^<]*<\/span> <a href="https:\/\/www\.hotelparisjadore\.com\/" rel="noopener">hotelparisjadore\.com<\/a><\/p>\n?/, "")
    .replace(/<script>document\.documentElement\.classList\.add\('js'\);try\{[\s\S]*?<\/script>/, "<script>document.documentElement.classList.add('js')</script>");
}

if (LANCEMENT) rmSync(join(RACINE, "_lancement"), { recursive: true, force: true });

// Feuille de style servie : site.css (la source, à modifier) sans commentaires ni indentation.
const css = lire("assets/css/site.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/ ?([{};,>]) ?/g, "$1").replace(/: /g, ":").replace(/;}/g, "}").trim();
ecrire("assets/css/site.min.css", "/* Fichier généré par scripts/construire.mjs depuis site.css : ne pas modifier ici. */\n" + css + "\n");

for (const l of LANGUES.filter((x) => x.actif)) {
  const dict = l.code === DEFAUT.code ? frJs : dictionnaire(l.code);
  if (!dict) { erreurs.push(`Langue active « ${l.code} » sans fichier langues/${l.code}.json`); continue; }
  const manques = new Set();
  for (const p of pages) {
    let html = construirePage(p, l, l.code === DEFAUT.code ? null : dict, manques, (m) => avert.push(m));
    if (LANCEMENT) html = retirerConceptPourLancement(html);
    if (l.code !== DEFAUT.code) for (const r of residuFrancais(html)) avert.push(`${l.code}/${p} français possible : « ${r.slice(0, 70)} »`);
    if (!LANCEMENT && l.code === DEFAUT.code) { if (html !== source[p]) ecrire(p, html); }
    else ecrire(pageSortie(l, p), html);
  }
  if (manques.size) erreurs.push(`${l.code} : ${manques.size} clé(s) manquante(s) : ${[...manques].slice(0, 12).join(", ")}${manques.size > 12 ? "…" : ""}`);
  // Dictionnaire des textes produits par le JavaScript (clés de langues/fr.json)
  const t = {};
  for (const k of Object.keys(frJs).sort()) t[k] = l.code === DEFAUT.code ? frJs[k] : dict[k] ?? frJs[k];
  const js = `/* Textes de la page (${l.nom}). Fichier généré par scripts/construire.mjs à partir de langues/${l.code === DEFAUT.code ? "fr" : l.code}.json : ne pas modifier ici. */\nwindow.PJA_T = ${JSON.stringify(t)};\n`;
  ecrire((LANCEMENT ? "_lancement/" : "") + `assets/js/textes.${l.code}.js`, js);
}

/* .htaccess : redirections des anciennes adresses (lancement/redirections.txt) et empreintes des scripts en ligne pour la CSP. */
function ecrireHtaccess() {
  const dossier = join(RACINE, "_lancement");
  const fichiers = (d) => readdirSync(join(dossier, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [] : [d ? d + "/" + e.name : e.name]));
  // Empreintes SHA-256 des scripts en ligne (hors JSON-LD), pour une CSP sans 'unsafe-inline'
  const empreintes = new Set();
  for (const d of [""].concat(ACTIVES.filter((l) => dossierDe(l)).map((l) => dossierDe(l)))) {
    for (const f of fichiers(d).filter((x) => x.endsWith(".html"))) {
      const h = readFileSync(join(dossier, f), "utf8");
      for (const m of h.matchAll(/<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)) empreintes.add(`'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
    }
  }
  // Redirections : une ligne par ancienne adresse « ancien  nouveau  # remarque »
  const regles = [];
  const fichierRedir = join(RACINE, "lancement/redirections.txt");
  if (existsSync(fichierRedir)) {
    const domaine = BASE.replace(/\/$/, "");
    for (const ligne of readFileSync(fichierRedir, "utf8").split(/\r?\n/)) {
      const l = ligne.replace(/(^|\s)#(\s.*)?$/, "").trim(); // commentaire : « # » précédé d'un espace ; « #ancre » reste dans l'adresse
      if (!l) continue;
      const [ancien, nouveau] = l.split(/\s+/);
      if (!ancien || !nouveau || !ancien.startsWith("/") || !nouveau.startsWith("/")) { erreurs.push(`redirections.txt : ligne illisible « ${l} »`); continue; }
      const [chemin, ancre] = nouveau.split("#");
      const fichier = chemin.endsWith("/") ? chemin + "index.html" : chemin;
      if (!existsSync(join(dossier, fichier.slice(1)))) { erreurs.push(`redirections.txt : ${ancien} pointe vers ${nouveau}, page absente`); continue; }
      if (ancre) {
        const h = readFileSync(join(dossier, fichier.slice(1)), "utf8");
        if (!new RegExp(`\\sid="${ancre}"`).test(h)) avert.push(`redirections.txt : ancre #${ancre} absente de ${chemin}`);
      }
      const motif = "^" + ancien.slice(1).replace(/\/$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/?$";
      regles.push(`RewriteRule ${motif} ${domaine}${nouveau} [R=301,L${ancre ? ",NE" : ""}]`);
    }
  }
  let ht = readFileSync(join(RACINE, "lancement/htaccess"), "utf8");
  ht = ht.replace("# @@REDIRECTIONS@@", regles.join("\n")).replace("@@EMPREINTES_SCRIPTS@@", [...empreintes].join(" "));
  writeFileSync(join(dossier, ".htaccess"), ht);
  console.log(`.htaccess : ${regles.length} redirection(s), ${empreintes.size} empreinte(s) de script`);
}

/* ---------- Lancement : fichiers du serveur ---------- */
if (LANCEMENT && !erreurs.length) {
  for (const d of ["assets"]) {
    for (const nom of readdirSync(join(RACINE, d))) {
      if (nom === "js") {
        mkdirSync(join(RACINE, "_lancement/assets/js"), { recursive: true });
        for (const f of readdirSync(join(RACINE, "assets/js"))) if (!/^textes\./.test(f)) cpSync(join(RACINE, "assets/js", f), join(RACINE, "_lancement/assets/js", f));
      } else cpSync(join(RACINE, d, nom), join(RACINE, "_lancement", d, nom), { recursive: true });
    }
  }
  const jour = new Date().toISOString().slice(0, 10);
  const loc = (l, p) => urlPage(l, p);
  const urls = [];
  for (const p of pages) {
    const liens = ACTIVES.map((x) => `    <xhtml:link rel="alternate" hreflang="${x.code}" href="${loc(x, p)}"/>`).concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${loc(DEFAUT, p)}"/>`).join("\n");
    for (const l of ACTIVES) urls.push(`  <url>\n    <loc>${loc(l, p)}</loc>\n    <lastmod>${jour}</lastmod>\n${liens}\n  </url>`);
  }
  writeFileSync(join(RACINE, "_lancement/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`);
  writeFileSync(join(RACINE, "_lancement/robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
  if (existsSync(join(RACINE, "lancement/llms.txt"))) cpSync(join(RACINE, "lancement/llms.txt"), join(RACINE, "_lancement/llms.txt"));
  else avert.push("lancement/llms.txt absent : llms.txt non copié");
  if (existsSync(join(RACINE, "lancement/htaccess"))) ecrireHtaccess();
  else avert.push("lancement/htaccess absent : .htaccess non écrit");
}

/* ---------- Bilan ---------- */
for (const l of LANGUES.filter((x) => !x.actif)) {
  const e = etat(l);
  if (e.absent) continue;
  if (e.manquantes.length) avert.push(`${l.code} (inactive) : ${e.manquantes.length} clé(s) manquante(s)`);
}
const uniques = [...new Set(avert)];
for (const a of uniques.slice(0, 20)) console.warn("Avertissement : " + a);
if (uniques.length > 20) console.warn(`… et ${uniques.length - 20} autre(s) avertissement(s)`);
if (erreurs.length) { for (const e of erreurs) console.error("Erreur : " + e); process.exit(1); }
console.log(`${LANCEMENT ? "Lancement" : "Aperçu"} : ${pages.length} pages x ${ACTIVES.length} langue(s)${LANCEMENT ? " dans _lancement/" : ""}. Base : ${BASE}`);
