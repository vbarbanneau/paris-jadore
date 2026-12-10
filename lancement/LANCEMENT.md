# Lancement du site Paris j'Adore

Ce fichier explique, dans l'ordre, comment passer de la maquette (aperçu protégé) au site officiel sur `https://www.hotelparisjadore.com/`. Rien de ce qui suit n'a été fait : la maquette n'est ni publiée ni mesurée.

## Contenu de ce dossier

| Fichier | Rôle |
|---|---|
| `llms.txt` | Texte pour les assistants d'IA, copié à la racine du site au lancement. À relire avec l'hôtel. |
| `redirections.txt` | Les 114 anciennes adresses du site officiel (pages et pages d'atterrissage, y compris `/en/`, `/ko/`, `/ru/`) et la page qui les remplace. |
| `htaccess` | Modèle du `.htaccess` (Apache mutualisé OVH) : redirections 301, https et www, en-têtes de sécurité, cache, compression. |
| `LANCEMENT.md` | Ce fichier. |

Rien n'est installé ni copié ailleurs par la simple lecture de ce dossier. Le dossier est exclu de l'aperçu protégé (`scripts/publier-apercu.mjs`).

## Étapes, dans l'ordre

1. **Valider les contenus avec l'hôtel.** La liste des points à confirmer est tenue à part. Tant qu'un chiffre est douteux, le laisser en dehors des pages.
2. **Créer les pages juridiques.** Mentions légales, politique de confidentialité et conditions générales de vente n'existent pas dans la maquette : les anciennes adresses pointent provisoirement vers `infos.html`. Écrire ces pages (texte fourni par l'hôtel ou son juriste), les ajouter à `pages` dans `scripts/construire.mjs` et mettre à jour `redirections.txt`.
3. **Décider des langues.** Le français et l'anglais sont actifs. Le coréen et le russe sont déclarés mais inactifs : leurs anciennes adresses renvoient vers la page anglaise. Pour en activer une, voir « Langues » dans `README.md`, puis remplacer ses lignes dans `redirections.txt`.
4. **Construire le lancement.** Depuis la racine du dépôt :
   `node scripts/construire.mjs --lancement`
   Le script écrit le dossier `_lancement/` : pages françaises et anglaises avec le domaine officiel, sans `noindex` ni bandeau « concept non officiel », `sitemap.xml` (avec les langues alternatives), `robots.txt`, `llms.txt` et `.htaccess`. Il s'arrête avec une erreur si une redirection pointe vers une page absente. Les avertissements (texte français resté dans une page anglaise, ancre introuvable) se lisent avant d'aller plus loin.
5. **Contrôler `_lancement/` en local.** Ouvrir l'accueil, `chambres.html`, une chambre, les trois pages « moments » et `/en/`. Vérifier la réservation (dates, bouton Réserver, ouverture de Mews sur la liste des chambres) sans la finaliser.
6. **Sauvegarder le site actuel.** Télécharger l'ensemble des fichiers du site officiel (FTP OVH) et garder une copie de son `.htaccess`.
7. **Mettre en ligne** (FTP OVH, dans le dossier du domaine) : le contenu de `_lancement/`, `.htaccess` compris (fichier caché : activer l'affichage des fichiers cachés du client FTP). Si WordPress est remplacé, mettre ses fichiers de côté plutôt que les supprimer.
8. **Vérifier aussitôt.**
   - `http://hotelparisjadore.com/chambres-avec-jacuzzi-privatif/` doit arriver en une seule redirection sur `https://www.hotelparisjadore.com/chambres.html`.
   - Tester une dizaine d'anciennes adresses (dont `/en/`, `/ko/home/`, `/hotel-coquin-paris/`) et `/robots.txt`, `/sitemap.xml`, `/llms.txt`.
   - Ouvrir la console du navigateur : aucune erreur de CSP (« Content Security Policy ») ne doit apparaître. En cas de blocage, la politique est dans `lancement/htaccess`.
   - Refaire une mesure Lighthouse mobile sur l'accueil, `chambres.html` et une chambre.
9. **Search Console.** Ajouter la propriété du domaine, envoyer `https://www.hotelparisjadore.com/sitemap.xml`, puis surveiller pendant quelques semaines les erreurs 404 et les pages exclues. Corriger les redirections manquantes dans `redirections.txt`, reconstruire, remettre en ligne.
10. **Le HSTS.** Le modèle commence à `max-age=300` (5 minutes). Quand tout fonctionne en https depuis une à deux semaines, passer à `31536000` dans `lancement/htaccess`, reconstruire, remettre en ligne. Ne pas ajouter `includeSubDomains` ni `preload` sans avoir vérifié les sous-domaines de l'hôtel (messagerie, outils tiers).
11. **Ensuite seulement**, publier le site à la presse et dans les réseaux, et retirer l'aperçu protégé.

## Réservation Mews

Quand les deux dates sont choisies, le bouton Réserver ouvre Mews avec `mewsRoute=rooms` (liste des chambres) en plus des dates, des adultes et de la langue. Sans dates, il ouvre le moteur à son point d'entrée habituel. Le script ne finalise jamais une réservation.

## Plan de mesure (rien n'est installé)

Objectif : savoir ce qui mène à une réservation, sans traceur tant que l'hôtel n'a pas choisi son outil.

**Décider d'abord de l'outil et du consentement.** Deux voies, à faire valider par l'hôtel (ou son DPO) :
- un outil de mesure d'audience configuré pour l'exemption de consentement de la CNIL (mesure strictement statistique, hébergée en Europe, sans croisement de données), ou
- un outil classique avec bandeau de consentement : sans accord du visiteur, aucun événement n'est envoyé.
Dans les deux cas : mettre à jour la politique de confidentialité, élargir la CSP du `.htaccess` pour cet outil et lui seul, et ne jamais charger un script externe avant ce choix.

**Événements à suivre**, un par action utile (nom suggéré, entre parenthèses) :
- recherche de dates puis clic sur Réserver, avec la langue et la page d'origine (`reserver_chambres`) ;
- clic sur un décor depuis l'accueil, la liste ou un comparateur (`voir_decor`), avec le nom du décor ;
- clic sur l'un des trois moments de l'accueil (`moment_ouvrir`) : demande en mariage, nuit de noces, escapade ;
- clic sur « Composer votre nuit » (`composer_ouvrir`), puis envoi par e-mail ou par WhatsApp (`composer_envoyer`), copie du message (`composer_copier`) ;
- appel : clic sur un lien `tel:`, avec son emplacement (en-tête, pied de page, page) (`appel`) ;
- clics sortants vers la réservation du spa (Chidesk), la table du restaurant (Zenchef), les bons cadeaux (Secretbox), WhatsApp (`sortant_spa`, `sortant_resto`, `sortant_cadeau`, `sortant_whatsapp`) ;
- changement de langue (`langue_changer`) ;
- consultation de la FAQ de `chambres.html` et d'`infos.html` (`faq_ouvrir`).

**Mews.** À demander à Mews : le moteur de réservation peut-il renvoyer une conversion (réservation confirmée) à l'outil choisi, et avec quelle règle de consentement ? Sans cela, on mesure l'intention (clic sur Réserver) et l'hôtel rapproche les réservations Mews de ces clics à la main, par semaine.

**Chaque semaine** (premier mois), puis chaque mois : visites par langue, clics sur Réserver, appels, moments les plus ouverts, pages d'entrée, pages de sortie, erreurs 404 de la Search Console. Une décision par lecture : par exemple remonter dans l'accueil le moment le plus ouvert, ou corriger une page d'entrée qui ne mène à rien.

**Vitesse.** Refaire une mesure Lighthouse mobile après chaque changement important (accueil, `chambres.html`, une chambre, `/en/`). Seuils retenus : performance 90 ou plus, LCP sous 2,5 s, CLS sous 0,1, accessibilité 95 ou plus. Mesurer avec compression active : c'est ce que fera OVH (le `.htaccess` l'active).
