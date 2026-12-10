# Concept de refonte : Paris j'Adore Hotel & Spa

Proposition de site 2026-2027 pour Paris j'Adore Hotel & Spa (5 étoiles, Paris 17e). Site statique (HTML, CSS et JavaScript). Les pages traduites sont produites par `scripts/construire.mjs` (Node seul, aucune dépendance), et déjà présentes dans le dépôt.

**Concept non officiel, `noindex`, photos propriété de l'établissement.**

## Adresse

https://vbarbanneau.github.io/paris-jadore/ (GitHub Pages, branche `gh-pages`). L'aperçu en ligne est **protégé par un mot de passe** : la branche `main` garde le site en clair, seule la version chiffrée est publiée.

## Voir en local

À la racine du dépôt :

```
python -m http.server
```

puis ouvrir http://localhost:8000/.

## Modifier les textes

- Le français se trouve directement dans les fichiers HTML (page à la racine), balisé par `data-i18n="clé"` (texte) ou `data-i18n-attr="attribut:clé"` (attribut).
- L'anglais se trouve dans `langues/en.json` : une ligne `"clé": "texte"` par texte, classée par ordre alphabétique.
- Les textes que le JavaScript affiche (domotique, filtres, comparateur, fiches de chambres, composer sa nuit) ont leur source française dans `langues/fr.json`. Ils sont copiés dans `assets/js/textes.<langue>.js`, fichier généré.
- Après toute modification d'un texte ou d'une page française : `node scripts/construire.mjs`. Cela met à jour les pages de `en/` et les fichiers `assets/js/textes.*.js`. Ne jamais modifier à la main un fichier de `en/`.
- La feuille de style se modifie dans `assets/css/site.css` ; les pages servent `assets/css/site.min.css`, régénéré par la même commande (la relancer après toute modification du style).
- Les chambres, leurs images et leurs équipements sont décrits dans `assets/js/data.js` (données neutres) et dans les clés `room.<décor>.*` des dictionnaires.

## Langues

Les langues sont déclarées dans `langues.json` : le français (langue de base), l'anglais (actif), le coréen et le russe (déclarés, `actif: false`). Une langue active a ses pages dans un dossier (`/en/…`), avec `hreflang`, `canonical` et un sélecteur de langue en vrais liens.

Pour ajouter ou activer une langue (par exemple le coréen) :

1. Déclarer la langue dans `langues.json` (code, nom, `dossier`, code Mews, polices) : c'est déjà fait pour `ko` et `ru`.
2. `node scripts/construire.mjs --langue ko` crée `langues/ko.json` avec toutes les clés (texte français en attente). Ajouter `--force` pour recréer un fichier existant.
3. Traduire les valeurs de `langues/ko.json`. `node scripts/construire.mjs --etat` donne l'avancement de chaque langue et liste les clés manquantes.
4. Mettre `"actif": true` dans `langues.json`, puis `node scripts/construire.mjs`. Le script s'arrête si une clé manque, et signale les phrases qui semblent encore françaises.

La langue de la page vient de `<html lang>` : le JavaScript ne change plus de langue en direct.

## Construire / lancer

```
node scripts/construire.mjs             pages traduites pour l'aperçu (adresse GitHub Pages)
node scripts/construire.mjs --etat      avancement des langues, sans rien écrire
node scripts/construire.mjs --lancement site prêt pour le FTP dans _lancement/ (domaine officiel)
```

`--lancement` écrit `_lancement/` (ignoré par Git) : pages sans `noindex` ni bandeau « concept non officiel », `sitemap.xml` avec les langues alternatives, `robots.txt`, `llms.txt` et `.htaccess` (redirections des anciennes adresses, https, www, en-têtes de sécurité, cache, compression). Les sources de ces fichiers sont dans `lancement/`, avec `LANCEMENT.md` (étapes et plan de mesure). Rien n'est mis en ligne par ce script.

## Mesurer la vitesse

Lighthouse mobile, accueil, `chambres.html`, une chambre et `/en/`. Le site doit être servi **compressé** (gzip) comme le fera OVH : un serveur de test sans compression donne un LCP plus lent (environ 3 s sur l'accueil).

## Polices

Les polices (Bodoni Moda, Jost, Pinyon Script) sont dans `assets/fonts/`, au format woff2 latin, licence SIL OFL (voir `assets/fonts/LICENCES.txt`). Aucun appel à Google Fonts.

## Publier l'aperçu (protégé par mot de passe)

```
node scripts/publier-apercu.mjs
```

- Le mot de passe est lu dans `%USERPROFILE%\.sites-apercus\paris-jadore.txt`. Il n'est jamais dans le dépôt.
- Chaque page HTML est chiffrée avec [StatiCrypt](https://github.com/robinmoisson/staticrypt) 3.5.4 ; les CSS, scripts et images sont copiés tels quels (ils restent lisibles par qui connaît leur adresse).
- L'écran de mot de passe est `scripts/apercu-protege.html`. Le visiteur saisit le mot de passe une fois ; « Se souvenir de moi » (coché par défaut) lui évite de le ressaisir sur les autres pages.
- Le résultat est poussé sur la branche `gh-pages`, dont l'historique est remplacé à chaque publication. `node scripts/publier-apercu.mjs --local` prépare l'aperçu chiffré dans `_apercu/` sans le publier.
- `.staticrypt.json` contient le sel du chiffrement (pas un secret) : le garder fixe évite de redemander le mot de passe après chaque publication.
