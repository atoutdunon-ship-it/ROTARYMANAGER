'use strict';

/**
 * CERBERUS — primitives cryptographiques serveur.
 *
 * Schéma : ECDSA P-256 / SHA-256 (ES256), signature encodée IEEE-P1363 (r||s),
 * compatible nativement avec crypto.subtle.verify() côté navigateur (Web Crypto).
 *
 * Un jeton CERBERUS a la forme : <header_b64url>.<payload_b64url>.<signature_b64url>
 * Il ne peut être émis que par le détenteur de la clé privée (CERBERUS_PRIVATE_KEY_PEM,
 * variable d'environnement Netlify — jamais présente dans le code livré au client).
 * Le client ne connaît que la clé publique (JWK), intégrée dans js/license.js : elle
 * permet de VÉRIFIER un jeton mais pas d'en fabriquer un nouveau.
 */

const crypto = require('crypto');

function b64url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  str = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64');
}

function getPrivateKey() {
  const pem = process.env.CERBERUS_PRIVATE_KEY_PEM;
  if (!pem) {
    throw new Error('CERBERUS_PRIVATE_KEY_PEM absente — configurer la variable d\'environnement Netlify (voir DEPLOIEMENT.md, section CERBERUS).');
  }
  return crypto.createPrivateKey(pem);
}

function getPublicKey() {
  // La clé publique EC se dérive directement de la clé privée : un seul secret à gérer.
  return crypto.createPublicKey(getPrivateKey());
}

/**
 * Signe un payload arbitraire (objet JSON sérialisable) et retourne un jeton CERBERUS.
 */
function sign(payload) {
  const header = { alg: 'ES256', typ: 'CERB' };
  const h64 = b64url(JSON.stringify(header));
  const p64 = b64url(JSON.stringify(payload));
  const signingInput = h64 + '.' + p64;
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: getPrivateKey(),
    dsaEncoding: 'ieee-p1363'
  });
  return signingInput + '.' + b64url(signature);
}

/**
 * Vérifie un jeton CERBERUS (signature + expiration). Retourne le payload décodé si
 * valide, sinon null. Utilisé côté serveur (ex. admin-api.js) pour valider les jetons
 * de session admin émis par admin-login.js.
 */
function verify(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h64, p64, s64] = parts;

  let header, payload;
  try {
    header = JSON.parse(b64urlDecode(h64).toString('utf8'));
    payload = JSON.parse(b64urlDecode(p64).toString('utf8'));
  } catch (e) {
    return null;
  }
  if (!header || header.alg !== 'ES256') return null;

  let signature;
  try {
    signature = b64urlDecode(s64);
  } catch (e) {
    return null;
  }

  let ok;
  try {
    ok = crypto.verify('sha256', Buffer.from(h64 + '.' + p64), {
      key: getPublicKey(),
      dsaEncoding: 'ieee-p1363'
    }, signature);
  } catch (e) {
    return null;
  }
  if (!ok) return null;

  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null;

  return payload;
}

/**
 * Extrait et vérifie un jeton d'admin depuis un header Authorization: Bearer <token>.
 * Retourne le payload si le jeton est valide et porte aud === 'admin', sinon null.
 */
function verifyAdminAuthHeader(authHeader) {
  if (!authHeader || authHeader.indexOf('Bearer ') !== 0) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verify(token);
  if (!payload || payload.aud !== 'admin') return null;
  return payload;
}

module.exports = { sign, verify, verifyAdminAuthHeader, b64url, b64urlDecode };
