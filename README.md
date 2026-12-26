# Fonte

Entraînements, repas végétariens et progression. Site statique, sans compilation.

- `js/data.js` : exercices, séances, ingrédients, recettes (tout est modifiable ici)
- `js/core.js` : calculs (programme, charges, calories, menus)
- `js/store.js` : stockage local et synchronisation
- `js/app.js`, `js/draw.js`, `css/app.css` : interface

## L'installer comme app hors ligne

1. Héberge ce dossier sur une adresse en https (GitHub Pages, Netlify, Cloudflare Pages).
2. iPhone : ouvre l'adresse dans Safari, Partager, « Sur l'écran d'accueil ».
3. Mac : Safari, Fichier, « Ajouter au Dock ». Ou Chrome, icône d'installation.

## Synchroniser iPhone et Mac avec Supabase

1. Crée un projet gratuit sur https://supabase.com (région Europe).
2. SQL Editor : colle `supabase/schema.sql`, puis Run.
3. Authentication, URL Configuration : mets l'adresse de l'app dans « Site URL » et dans « Redirect URLs ».
4. Mets l'URL du projet et la clé « publishable » (ou « anon ») dans `js/config.js`. Jamais la clé « secret » ou « service_role ».
5. Dans `sw.js`, change `V`, puis mets en ligne.
6. Dans l'app : Réglages, Se connecter, Créer un compte. Même compte sur l'autre appareil.
7. Une fois ton compte créé, tu peux fermer les inscriptions dans Authentication.

Sans `js/config.js` rempli, chaque appareil garde ses propres données (Réglages, Exporter puis Importer).
L'app fonctionne hors ligne et envoie les changements au retour du réseau. Si deux appareils modifient le même élément, le plus récent gagne.

À chaque modification mise en ligne, change `V` dans `sw.js`.
