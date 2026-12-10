// Publie l'aperçu du site sur GitHub Pages (branche gh-pages), protégé par un mot de passe.
// Usage : node scripts/publier-apercu.mjs
//
// - Le mot de passe est lu dans %USERPROFILE%\.sites-apercus\<site>.txt : il n'est jamais dans le dépôt.
// - Chaque page HTML est chiffrée avec StatiCrypt (scripts/apercu-protege.html est l'écran de mot de passe) ;
//   les CSS, scripts et images sont copiés tels quels.
// - La branche main garde le site en clair ; seule gh-pages est servie par GitHub Pages.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

const SITE = "paris-jadore";
const racine = process.cwd();
const travail = join(racine, "_apercu");
const clair = join(travail, SITE);
const chiffre = join(travail, "chiffre");
const publie = join(chiffre, SITE); // StatiCrypt recrée le nom du dossier d'entrée sous le dossier de sortie

const motDePasse = readFileSync(join(homedir(), ".sites-apercus", `${SITE}.txt`), "utf8").trim();
if (!motDePasse) throw new Error(`Mot de passe vide dans ~/.sites-apercus/${SITE}.txt`);

// Sous Windows, npx passe par le shell : chaque argument est mis entre guillemets.
const win = process.platform === "win32";
const q = (a) => (win ? `"${a}"` : a);
const git = (args, cwd = publie) =>
  execFileSync("git", ["-c", "core.autocrlf=false", ...args], { cwd, stdio: "inherit" });
const lire = (args) => execFileSync("git", args, { cwd: racine, encoding: "utf8" }).trim();

const origine = lire(["remote", "get-url", "origin"]);
const version = lire(["rev-parse", "--short", "HEAD"]);

// 1. Copie du site en clair, sans les fichiers de travail.
const exclus = new Set([".git", ".gitignore", ".gitattributes", ".staticrypt.json", "README.md", "_apercu", "_briefs", "_captures", "node_modules", "scripts", "lancement", "_lancement", "langues", "langues.json"]);
rmSync(travail, { recursive: true, force: true });
mkdirSync(clair, { recursive: true });
for (const nom of readdirSync(racine)) {
  if (!exclus.has(nom)) cpSync(join(racine, nom), join(clair, nom), { recursive: true });
}

// 2. Chiffrement de chaque page HTML.
execFileSync(
  "npx",
  [
    "--yes", "staticrypt@3.5.4", clair, "--recursive",
    "--directory", chiffre,
    "--config", ".staticrypt.json", // relatif : StatiCrypt le résout depuis le dossier courant
    "--template", join(racine, "scripts", "apercu-protege.html"),
    "--template-title", "Aperçu privé",
    "--template-instructions", "Ce site est un aperçu privé. Saisissez le mot de passe qui vous a été communiqué.",
    "--template-placeholder", "Mot de passe",
    "--template-button", "Ouvrir",
    "--template-remember", "Se souvenir de moi sur cet appareil",
    "--template-error", "Mot de passe incorrect.",
    "--template-toggle-show", "Afficher le mot de passe",
    "--template-toggle-hide", "Masquer le mot de passe",
    "--short",
  ].map(q),
  { cwd: racine, stdio: "inherit", shell: win, env: { ...process.env, STATICRYPT_PASSWORD: motDePasse } },
);

// 3. Aperçu seulement : il ne doit pas apparaître dans les moteurs de recherche.
writeFileSync(join(publie, "robots.txt"), "User-agent: *\nDisallow: /\n");
writeFileSync(join(publie, ".nojekyll"), "");

if (process.argv.includes("--local")) {
  console.log(`Aperçu chiffré prêt, non publié : ${publie}`);
  process.exit(0);
}

// 4. Publication sur gh-pages (historique remplacé à chaque fois : seul le dernier aperçu compte).
git(["init", "-q", "-b", "gh-pages"]);
git(["add", "-A"]);
git(["commit", "-q", "-m", `Aperçu protégé (${version})`]);
git(["push", "-q", "--force", origine, "gh-pages"]);
rmSync(travail, { recursive: true, force: true });

console.log(`Aperçu publié : https://vbarbanneau.github.io/${SITE}/`);
