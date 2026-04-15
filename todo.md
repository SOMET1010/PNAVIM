# PNAVIM — Programme Zones Blanches 2026

## Outil de Consolidation et de Priorisation des Localités

### Architecture
- **Frontend** : React + TypeScript + TailwindCSS + shadcn/ui
- **Backend** : Express + tRPC + Drizzle ORM
- **Base de données** : MySQL / TiDB
- **Auth** : Manus OAuth
- **IA** : Gemini 2.5 Flash (via Forge API)

### Modules implémentés

- [x] **Tableau de bord** — Vue d'ensemble avec statistiques clés
- [x] **Import de données** — Upload Excel/CSV avec mapping des colonnes
- [x] **Localités** — Consultation avec filtres (région, département, recherche)
- [x] **Scoring** — Configuration des critères et pondérations
- [x] **Résultats & Export** — Top 50 prioritaires + export CSV
- [x] **Assistant IA** — Chat contextuel pour analyse et recommandations

### Sources de données supportées
- ANSTAT (statistiques nationales)
- ARTCI (régulation télécoms)
- PNCR (couverture réseau)
- PADCI (développement communautaire)
- MTNIT (opérateur MTN)
- AIGF (administration générale)

### Critères de scoring
1. Couverture réseau (zones blanches prioritaires)
2. Population (taille de la localité)
3. Services sociaux (école, santé, administration)
4. Énergie / Électricité
5. Accessibilité
6. Zone stratégique (frontalière)

### Prochaines étapes
- [ ] Déploiement et migration DB
- [ ] Tests avec données réelles
- [ ] Optimisation des performances pour grands volumes
- [ ] Carte interactive (Leaflet/Mapbox)
- [ ] Rapports PDF automatisés
