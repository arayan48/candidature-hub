# Candidature Hub

Application web auto-hébergeable pour suivre ses candidatures (**Alternance**, **Stage**, **Job étudiant**), archiver ses CV en mémoire, analyser ses CV face aux offres via un moteur ATS intégré, et exposer un serveur **MCP** (`/mcp`) sécurisé par tokens approuvés.

## Fonctionnalités

- **Tableau de candidatures** : suivi par type (Alternance, Stage, Job étudiant), statut en un clic (À postuler, Postulé, Entretien, Positif, Négatif, Sans réponse), dates, lien de l'offre, CV lié et score ATS.
- **Mémoire de CV** : import de CV (PDF, DOCX, TXT) ou collage direct, classement par cible, réutilisation dans l'analyseur ATS et liaison aux candidatures.
- **Analyseur ATS intégré** : analyse de CV et lettres de motivation face à une offre d'emploi avec 5 modes de filtrage, surlignage visuel et enregistrement direct du score sur la candidature.
- **Endpoint `/mcp` sécurisé** :
  - Protocole MCP Streamable HTTP sur `POST /mcp`.
  - Authentification obligatoire par `Authorization: Bearer <token>`.
  - Tokens générés et révocables depuis l'interface (**Accès IA / MCP**), stockés hachés (SHA-256) avec permissions granulaires (`read:applications`, `write:applications`, `read:cvs`, `write:cvs`, `run:ats`) et expiration optionnelle.
  - Journal d'audit des appels MCP.

## Démarrage avec Docker

```bash
docker compose up -d --build
```

L'application est accessible sur `http://localhost:3000`. Au premier accès, définis ton mot de passe administrateur (ou renseigne `ADMIN_PASSWORD` dans `.env`).

Les données (SQLite) sont persistées dans le volume `/app/data`.

## Développement local

Nécessite Node.js 22+.

```bash
npm install
npm run dev:server   # API + /mcp sur :3000
npm run dev:client   # Frontend Vite sur :5173
```

## Connexion d'un client MCP

1. Ouvre l'onglet **Accès IA / MCP** dans l'application.
2. Crée un token en choisissant ses permissions.
3. Ajoute l'endpoint dans ton client MCP :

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
