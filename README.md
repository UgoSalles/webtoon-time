# Webtoon Time

Appli web pour iPhone qui suit mes webtoons et manhwas en français, plus One Piece et Black Clover. Les nouveaux chapitres français s'ajoutent tout seuls, non lus.

**Lien : https://ugosalles.github.io/webtoon-time/**

## Installer sur iPhone

1. Ouvre le lien dans **Safari**.
2. Touche **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Lance l'appli depuis son icône : elle s'ouvre en plein écran, même hors connexion après la première ouverture.

La progression reste sur le téléphone. Pense à l'exporter de temps en temps depuis **Réglages**.

## D'où viennent les données

| Donnée | Source |
|---|---|
| Numéros et dates des chapitres français | Pages « Nouveautés » et « Planning » d'Anime-sama |
| Couvertures, thèmes, autres titres, plateforme officielle | API AniList, appelée par l'appli |
| Résumés français | Traduction automatique des résumés AniList |

- Seuls des numéros et des dates sont relevés : aucun chapitre n'est téléchargé, affiché ni hébergé.
- Les numéros peuvent être en avance sur les plateformes officielles.
- L'historique commence le 1er janvier 2026. Les chapitres plus anciens sont comptés, sans date.
- Une date **annoncée** vient du planning. Une date **estimée** vient du rythme des dernières sorties, seulement s'il est régulier. Sinon l'appli affiche « Date inconnue ».

## Fonctionnement

- `.github/workflows/collect.yml` lance `collector/collect.mjs` toutes les 3 heures et publie `catalogue.json` sur la branche `data`. L'appli lit ce fichier à chaque ouverture.
- `.github/workflows/deploy.yml` publie l'appli sur GitHub Pages à chaque `push` sur `main`.
- Si la source tombe en panne, le relevé échoue sans rien effacer et l'appli garde les dernières données valides.

**Anime-sama change d'adresse ?** Modifie `base` dans `collector/config.json`. Si le site refuse l'accès, le relevé s'arrête : il ne contourne aucun blocage.

## Développer

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```
