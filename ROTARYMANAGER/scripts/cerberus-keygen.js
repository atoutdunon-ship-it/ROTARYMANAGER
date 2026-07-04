#!/usr/bin/env node
'use strict';

/**
 * CERBERUS — génération d'une nouvelle paire de clés ES256 (ECDSA P-256).
 *
 * À exécuter UNE SEULE FOIS (ou en cas de rotation volontaire de clé — ce qui
 * invalide tous les jetons déjà émis et nécessite un redéploiement du client
 * avec la nouvelle clé publique).
 *
 * Usage :
 *   node scripts/cerberus-keygen.js
 *
 * Sortie :
 *   1. Une clé PRIVÉE (PEM) à coller dans Netlify → Site settings → Environment
 *      variables → CERBERUS_PRIVATE_KEY_PEM. Ne JAMAIS la committer dans git,
 *      ne JAMAIS la partager. Conservez-en une copie hors ligne (coffre-fort de
 *      mots de passe) : sa perte empêche l'émission de nouveaux jetons.
 *   2. Une clé PUBLIQUE (JWK) à coller dans js/license.js, constante
 *      CERBERUS_PUBLIC_KEY_JWK. Cette clé est publique par construction : elle
 *      permet de VÉRIFIER un jeton, jamais d'en fabriquer un.
 */

const crypto = require('crypto');

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicJwk = publicKey.export({ format: 'jwk' });

console.log('='.repeat(70));
console.log('CERBERUS — nouvelle paire de clés ES256 générée');
console.log('='.repeat(70));
console.log('\n1) Variable d\'environnement Netlify CERBERUS_PRIVATE_KEY_PEM :\n');
console.log(privatePem);
console.log('2) Constante CERBERUS_PUBLIC_KEY_JWK dans js/license.js :\n');
console.log(JSON.stringify(publicJwk));
console.log('\n' + '='.repeat(70));
