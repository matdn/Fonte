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

Hébergée ainsi, l'app garde ses données sur chaque appareil. Pour passer de l'un à l'autre : Réglages, Exporter puis Importer.
À chaque modification mise en ligne, change `V` dans `sw.js`.
