#!/usr/bin/env bash
# deploy-netlify.sh — Déploiement manuel sur Netlify (sans dépôt git), via Netlify CLI.
#
# Usage : ./scripts/deploy-netlify.sh
#
# Ce script :
#   1. Vérifie que Netlify CLI est installé
#   2. Vérifie la cohérence des versions (sw.js / js/config.js)
#   3. Installe les dépendances des fonctions CERBERUS (npm install), requis
#      pour que Netlify CLI puisse empaqueter netlify/functions/ (@netlify/blobs)
#   4. Rappelle les variables d'environnement à vérifier sur Netlify
#   5. Déploie en production (netlify deploy --prod)
#
# Prérequis (une seule fois) :
#   npm install -g netlify-cli
#   netlify login
#   netlify link   (associe ce dossier à votre site Netlify existant)

set -euo pipefail

echo "=================================================="
echo "  CLUB MANAGER Pro — Déploiement Netlify (CERBERUS)"
echo "=================================================="

# 1. Netlify CLI présent ?
if ! command -v netlify &> /dev/null; then
  echo ""
  echo "Erreur : Netlify CLI n'est pas installé."
  echo "Installez-le avec : npm install -g netlify-cli"
  exit 1
fi

# 2. Cohérence des versions
SW_FILE="sw.js"
CFG_FILE="js/config.js"
SW_VER=$(grep "APP_VERSION" "$SW_FILE" | head -1 | grep -oE "[0-9]+\.[0-9]+\.[0-9]+")
CFG_VER=$(grep "APP_VERSION" "$CFG_FILE" | grep -oE "[0-9]+\.[0-9]+\.[0-9]+" | head -1)
if [ "$SW_VER" != "$CFG_VER" ]; then
  echo ""
  echo "Erreur : versions désynchronisées — sw.js=$SW_VER, config.js=$CFG_VER"
  echo "Corrigez avant de déployer (voir scripts/release.sh pour un exemple de mise à jour)."
  exit 1
fi
echo "Version à déployer : v$SW_VER"

# 3. Dépendances des fonctions CERBERUS (obligatoire pour l'empaquetage esbuild)
echo ""
echo "Installation des dépendances (@netlify/blobs)..."
npm install --no-audit --no-fund

# 4. Rappel des variables d'environnement Netlify
echo ""
echo "--------------------------------------------------------------------"
echo "Avant de continuer, vérifiez sur Netlify (Site settings →"
echo "Environment variables) que ces variables sont configurées :"
echo ""
echo "  CERBERUS_PRIVATE_KEY_PEM     (valeur dans .env.cerberus, en local)"
echo "  ADMIN_BOOTSTRAP_PASSWORD     (uniquement le tout premier déploiement —"
echo "                                à retirer après votre premier login sur"
echo "                                superadmin.html)"
echo "--------------------------------------------------------------------"
echo ""
read -p "Ces variables sont configurées, on continue ? (o/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Oo]$ ]]; then
  echo "Déploiement annulé."
  exit 1
fi

# 5. Déploiement en production
echo ""
echo "Déploiement en production..."
netlify deploy --prod --message "Deploy v$SW_VER (CERBERUS)"

echo ""
echo "=================================================="
echo "  Déploiement terminé — v$SW_VER"
echo "  Pensez à tester : activation d'une licence de test,"
echo "  connexion à superadmin.html, puis retirer"
echo "  ADMIN_BOOTSTRAP_PASSWORD si c'était le premier déploiement."
echo "=================================================="
