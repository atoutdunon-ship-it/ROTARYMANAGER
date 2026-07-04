#!/usr/bin/env bash
# push.sh — Point d'entrée unique pour mettre en ligne CLUB MANAGER Pro
# (déploiement Netlify, sans dépôt git).
#
# Usage, depuis le Terminal :
#   cd "/Users/manu/PROJET DEV/ROTARYMANAGER"
#   ./push.sh
#
# Ce script délègue à scripts/deploy-netlify.sh, qui :
#   1. Vérifie Netlify CLI et la cohérence des versions (sw.js / config.js)
#   2. Installe les dépendances des fonctions CERBERUS (npm install)
#   3. Rappelle de vérifier les variables d'environnement Netlify
#   4. Déploie en production (netlify deploy --prod)

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
exec ./scripts/deploy-netlify.sh "$@"
