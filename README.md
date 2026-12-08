# Concept de refonte : Paris j'Adore Hotel & Spa

Proposition de site 2026-2027 pour Paris j'Adore Hotel & Spa (5 étoiles, Paris 17e). Site statique (HTML, CSS et JavaScript, sans étape de build).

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

- Le français se trouve directement dans les fichiers HTML.
- L'anglais se trouve dans `assets/js/i18n.js`.

## Publier l'aperçu (protégé par mot de passe)

```
node scripts/publier-apercu.mjs
```

- Le mot de passe est lu dans `%USERPROFILE%\.sites-apercus\paris-jadore.txt`. Il n'est jamais dans le dépôt.
- Chaque page HTML est chiffrée avec [StatiCrypt](https://github.com/robinmoisson/staticrypt) 3.5.4 ; les CSS, scripts et images sont copiés tels quels (ils restent lisibles par qui connaît leur adresse).
- L'écran de mot de passe est `scripts/apercu-protege.html`. Le visiteur saisit le mot de passe une fois ; « Se souvenir de moi » (coché par défaut) lui évite de le ressaisir sur les autres pages.
- Le résultat est poussé sur la branche `gh-pages`, dont l'historique est remplacé à chaque publication. `node scripts/publier-apercu.mjs --local` prépare l'aperçu chiffré dans `_apercu/` sans le publier.
- `.staticrypt.json` contient le sel du chiffrement (pas un secret) : le garder fixe évite de redemander le mot de passe après chaque publication.
