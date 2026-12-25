# Stockapp

PWA de suivi des dates de péremption, pensée pour l'écran d'accueil d'un iPhone.

Les données restent sur le téléphone. Le seul appel réseau est la recherche d'un code-barres inconnu sur
[Open Food Facts](https://world.openfoodfacts.org).

## Développement

Node 22.12 ou plus récent est requis.

```sh
npm install
npm run dev
npm test
npm run build
```

## Déploiement

Chaque `git push` publie sur GitHub Pages :

| Branche | Dossier publié | Rôle |
| --- | --- | --- |
| `main` | `/stockapp/app/` | production |
| `dev` | `/stockapp/dev/` | essais |
