'use strict';

/**
 * CERBERUS — POST /api/admin/login
 *
 * Remplace le stockage en clair d'une clé d'administration serveur dans le
 * navigateur (superadmin.html, ancien _adminKey). Le mot de passe n'est jamais
 * conservé côté client : seul un jeton CERBERUS de session (courte durée de vie,
 * aud = "admin") est renvoyé après vérification PBKDF2 côté serveur.
 *
 * Amorçage (premier login) : si aucune configuration n'existe encore dans le
 * stockage (Netlify Blobs), le mot de passe fourni est comparé à la variable
 * d'environnement ADMIN_BOOTSTRAP_PASSWORD. En cas de succès, un hash PBKDF2 est
 * calculé et persisté — ADMIN_BOOTSTRAP_PASSWORD peut ensuite être retirée des
 * variables d'environnement Netlify (voir DEPLOIEMENT.md, section CERBERUS).
 */

const crypto = require('crypto');
const { getAdminConfig, saveAdminConfig } = require('./_lib/blobs');
const { sign } = require('./_lib/crypto');

const SESSION_VALIDITY_SECONDS = 2 * 3600; // 2h
const PBKDF2_ITERATIONS = 210000;

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return { saltB64: salt.toString('base64'), hashB64: derived.toString('base64') };
}

function verifyPassword(password, saltB64, hashB64) {
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, message: 'method_not_allowed' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { ok: false, message: 'bad_request' });
  }

  const password = String(body.password || '');
  if (!password) return json(400, { ok: false, message: 'Mot de passe requis.' });

  let config;
  try {
    config = await getAdminConfig();
  } catch (e) {
    return json(502, { ok: false, message: 'Stockage indisponible.' });
  }

  if (!config) {
    // Amorçage : première configuration du mot de passe admin.
    const bootstrap = process.env.ADMIN_BOOTSTRAP_PASSWORD;
    if (!bootstrap) {
      return json(503, { ok: false, message: 'Aucun mot de passe configuré. Définissez ADMIN_BOOTSTRAP_PASSWORD dans les variables d\'environnement Netlify pour le premier accès.' });
    }
    if (password !== bootstrap) {
      return json(401, { ok: false, message: 'Mot de passe incorrect.' });
    }
    const { saltB64, hashB64 } = hashPassword(password);
    config = { saltB64, hashB64, createdAt: new Date().toISOString() };
    await saveAdminConfig(config);
  } else if (!verifyPassword(password, config.saltB64, config.hashB64)) {
    return json(401, { ok: false, message: 'Mot de passe incorrect.' });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const token = sign({ aud: 'admin', iat: nowSec, exp: nowSec + SESSION_VALIDITY_SECONDS });

  return json(200, { ok: true, token, expires_in: SESSION_VALIDITY_SECONDS });
};

module.exports.hashPassword = hashPassword;
module.exports.verifyPassword = verifyPassword;
