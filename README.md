# Candidature Hub

Plateforme web auto-hébergeable pour centraliser et suivre ses recherches d'alternance, de stage, de job étudiant ou de CDI/CDD.

## Fonctionnalités

- **Suivi de candidatures** : double vue **Tableau** et **Kanban**, filtres par type (Alternance, Stage, Job étudiant, CDI/CDD) et statut, priorité, rémunération, rythme d'alternance, export CSV.
- **Fiche détaillée par offre** : checklist de préparation, contacts recruteurs, entretiens liés, relances et historique complet.
- **Agenda & Relances** : détection automatique des candidatures à relancer, gestion des entretiens avec export calendrier `.ics` (Apple Calendar, Google Calendar, Outlook), modèles d'e-mails personnalisés prêts à copier.
- **Documents (CV & Lettres)** : importation PDF / DOCX / TXT, versioning, taux de conversion par CV, liaison directe aux candidatures.
- **Analyseur ATS intégré** : évaluation des CV et lettres de motivation face à une offre d'emploi (5 modes de filtrage, surlignage visuel, mots-clés manquants, sauvegarde du score sur la candidature).
- **Statistiques** : entonnoir de conversion, activité hebdomadaire avec objectif réglable, performance par CV et comparaison des scores ATS.
- **Authentification multi-utilisateurs** : comptes isolés (e-mail + mot de passe `scrypt`), connexion/liaison **Google OAuth 2.0** et **GitHub OAuth**, gestion des sessions actives.
- **Serveur MCP (`/mcp`)** : protocole Streamable HTTP avec tokens personnels hachés (SHA-256), permissions granulaires par scope, expiration, révocation immédiate et journal d'accès.

## Déploiement rapide

### Docker (serveur dédié, VPS, Coolify)

```bash
cp .env.example .env
docker compose up -d --build
```

L'application est disponible sur `http://localhost:3000`. Les données SQLite sont conservées dans le volume `/app/data`.

### NAS (Synology, ZimaOS, CasaOS, Unraid)

```bash
cp .env.example .env
docker compose -f docker-compose.nas.yml up -d --build
```

La base SQLite est enregistrée directement dans `./data/candidature-hub.db`.

### Installation locale (Node.js 22+)

```bash
npm install
npm run build
npm start
```

En mode développement :

```bash
npm run dev:server   # API + /mcp sur :3000
npm run dev:client   # Frontend Vite sur :5173
```

## Activer Google et GitHub OAuth

Renseigne les variables correspondantes dans `.env` (ou dans les variables d'environnement de ton hébergeur) :

- **Google** : créer un identifiant OAuth 2.0 dans Google Cloud Console avec l'URI de redirection `{PUBLIC_URL}/api/auth/oauth/google/callback`, puis définir `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`.
- **GitHub** : créer une OAuth App dans GitHub Developer Settings avec l'URI `{PUBLIC_URL}/api/auth/oauth/github/callback`, puis définir `GITHUB_CLIENT_ID` et `GITHUB_CLIENT_SECRET`.

Les boutons de connexion et l'association dans **Paramètres** apparaissent automatiquement dès que les variables sont configurées.

## Connexion d'un client MCP

1. Ouvre l'onglet **MCP** dans l'application et génère un token en choisissant les permissions souhaitées.
2. Configure ton client MCP :

```json
{
  "mcpServers": {
    "candidature-hub": {
      "url": "https://ton-domaine.tld/mcp",
      "headers": {
        "Authorization": "Bearer ch_live_..."
      }
    }
  }
}
```

## Sécurité

- Mots de passe hachés avec `scrypt` et sel aléatoire par utilisateur.
- Sessions stockées côté serveur (cookies `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS).
- Tokens MCP stockés uniquement sous forme de hash SHA-256, avec vérification de scope sur chaque outil.
- En-têtes HTTP de sécurité (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) et limitation de débit sur l'authentification et `/mcp`.
- Isolation stricte des données par utilisateur.
