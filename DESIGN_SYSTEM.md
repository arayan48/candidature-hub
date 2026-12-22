# Charte graphique — Candidature Hub

## Principes
- Interface de travail sobre, dense mais lisible, sans effets décoratifs gratuits ni textes superflus.
- Mode clair et mode sombre natifs, contrastes WCAG AA vérifiés sur chaque surface.
- Aucun emoji en guise d'icône : uniquement des icônes vectorielles trait fin (Lucide).

## Palette (OKLCH, teinte d'ancrage 142°)
- **Fonds (Clair / Sombre)** :
  - Canevas : `oklch(0.968 0.004 140)` / `oklch(0.09 0 0)`
  - Surface : `oklch(0.982 0.003 140)` / `oklch(0.148 0.004 140)`
  - Carte élevée : `oklch(1 0 0)` / `oklch(0.178 0.005 140)`
- **Accent principal (Vert forêt sobre)** : `oklch(0.44 0.115 142)` / `oklch(0.65 0.13 142)`
- **Sémantique** :
  - Positif / Offre : Vert (`--good`)
  - Entretien / Relance : Ambre (`--warn`)
  - Refus / Alerte : Rouge (`--bad`)
  - Stage / Info : Bleu ardoise (`--accent`)

## Typographie
- **Interface** : `Inter`, fallback système (`-apple-system`, `Segoe UI`, `sans-serif`).
- **Données chiffrées, dates, tokens, code** : `JetBrains Mono`, `ui-monospace`.
- Échelle : Titre page `21px (650)`, Titre section `15px (600)`, Corps `13.5px`, Métadonnées `12px`.

## Espacement & Rayons
- Grille de base : `4px` (`8 / 12 / 16 / 20 / 24px`).
- Rayons : `7px` (boutons, champs), `11px` (cartes, tableaux), `16px` (modales).

## Logo
- Monogramme géométrique représentant un dossier structuré + coche de validation.
- Déclinaisons dans `public/` : `logo.svg`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `manifest.webmanifest`.
