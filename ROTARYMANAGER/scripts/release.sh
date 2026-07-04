#!/usr/bin/env bash
# release.sh — Publication d'une nouvelle version de Club Manager Pro
#
# Usage: ./scripts/release.sh <version> [channel]
#   version : ex. 2.2.0
#   channel : stable (défaut) | beta
#
# Ce script :
#   1. Vérifie qu'on est sur la branche main et sans changements non commités
#   2. Met à jour APP_VERSION dans sw.js et config.js
#   3. Crée un commit de version + tag git
#   4. Pousse sur origin/main → déclenche GitHub Actions (déploiement auto)

set -euo pipefail

VERSION="${1:-}"
CHANNEL="${2:-stable}"

if [ -z "$VERSION" ]; then
  echo "Usage: $0 <version> [stable|beta]"
  echo "Ex:    $0 2.2.0"
  exit 1
fi

# Valider le format semver
if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Erreur : version invalide '$VERSION'. Format attendu : X.Y.Z"
  exit 1
fi

echo "=================================================="
echo "  CLUB MANAGER Pro — Release v$VERSION ($CHANNEL)"
echo "=================================================="

# 1. Vérifications git
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" != "main" ]; then
  echo "Erreur : vous devez être sur la branche 'main' (actuelle : $BRANCH)"
  exit 1
fi

if ! git diff-index --quiet HEAD --; then
  echo "Erreur : il reste des changements non commités. Faites 'git commit' avant de releaser."
  git status --short
  exit 1
fi

# 2. Mettre à jour sw.js
SW_FILE="sw.js"
sed -i.bak "s/const APP_VERSION   = '[0-9]*\.[0-9]*\.[0-9]*'/const APP_VERSION   = '$VERSION'/" "$SW_FILE"
rm -f "${SW_FILE}.bak"
echo "✓ sw.js → $VERSION"

# 3. Mettre à jour config.js
CFG_FILE="js/config.js"
sed -i.bak "s/APP_VERSION: '[0-9]*\.[0-9]*\.[0-9]*'/APP_VERSION: '$VERSION'/" "$CFG_FILE"
rm -f "${CFG_FILE}.bak"
echo "✓ config.js → $VERSION"

# 4. Vérifier que les deux fichiers sont cohérents
SW_VER=$(grep "APP_VERSION" "$SW_FILE" | head -1 | grep -oE "[0-9]+\.[0-9]+\.[0-9]+")
CFG_VER=$(grep "APP_VERSION" "$CFG_FILE" | grep -oE "[0-9]+\.[0-9]+\.[0-9]+")
if [ "$SW_VER" != "$VERSION" ] || [ "$CFG_VER" != "$VERSION" ]; then
  echo "Erreur : la mise à jour des versions a échoué (sw=$SW_VER cfg=$CFG_VER)"
  exit 1
fi

# 5. Commit + tag
git add "$SW_FILE" "$CFG_FILE"
git commit -m "chore: release v$VERSION ($CHANNEL)"
git tag -a "v$VERSION" -m "Club Manager Pro v$VERSION"
echo "✓ Commit + tag v$VERSION créés"

# 6. Push → déclenche GitHub Actions
git push origin main
git push origin "v$VERSION"
echo "✓ Poussé sur origin/main → GitHub Actions va déployer automatiquement"

echo ""
echo "  Release v$VERSION lancée avec succès."
echo "  Suivez le déploiement sur : https://github.com/votre-org/club-manager-pro/actions"
echo ""
