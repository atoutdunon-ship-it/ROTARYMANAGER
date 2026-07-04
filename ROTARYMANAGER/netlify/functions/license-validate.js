'use strict';

/**
 * CERBERUS — POST /api/license/validate
 *
 * Remplace l'ancien schéma où le client faisait confiance à un simple JSON mis en
 * cache dans localStorage (falsifiable en une ligne de console). Ici, le serveur
 * reste seul décisionnaire : il consulte l'état réel de la licence (Netlify Blobs)
 * et renvoie un jeton CERBERUS signé (ES256) que le client peut vérifier mais pas
 * fabriquer. Toute tentative de modification du jeton invalide sa signature.
 */

const { getLicense, saveLicense } = require('./_lib/blobs');
const { sign } = require('./_lib/crypto');

const KEY_RE = /^CM-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/;
const NEXT_CHECK_SECONDS = 24 * 3600;      // revalidation quotidienne
const TOKEN_VALIDITY_SECONDS = 48 * 3600;  // tolérance hors-ligne : 48h, cryptographiquement bornée (non falsifiable)
const DEFAULT_MAX_INSTALLS = 3;

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return json(405, { valid: false, reason: 'method_not_allowed' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { valid: false, reason: 'bad_request' });
  }

  const licenseKey = String(body.license_key || '').trim().toUpperCase();
  const installId = String(body.fingerprint || body.install_id || '').trim();

  if (!KEY_RE.test(licenseKey)) {
    return json(200, { valid: false, reason: 'key_not_found' });
  }
  if (!installId) {
    return json(400, { valid: false, reason: 'missing_install_id' });
  }

  let record;
  try {
    record = await getLicense(licenseKey);
  } catch (e) {
    return json(502, { valid: false, reason: 'storage_unavailable' });
  }

  if (!record) return json(200, { valid: false, reason: 'key_not_found' });
  if (record.revoked) return json(200, { valid: false, reason: 'revoked' });
  if (record.billing_status === 'cancelled') return json(200, { valid: false, reason: 'cancelled' });

  const now = new Date();

  // Bail (période autorisée) : refuse une licence dont la période n'a pas
  // encore commencé — définie depuis le module ATLAS (starts_at / expires_at).
  if (record.starts_at && new Date(record.starts_at) > now) {
    return json(200, { valid: false, reason: 'not_started', starts_at: record.starts_at });
  }

  let gracePeriod = false;
  if (record.expires_at) {
    const expiresAt = new Date(record.expires_at);
    if (expiresAt < now) {
      // Tolérance de 7 jours après expiration (période de grâce commerciale, pas offline)
      const graceEnd = new Date(expiresAt.getTime() + 7 * 24 * 3600 * 1000);
      if (now > graceEnd) return json(200, { valid: false, reason: 'expired' });
      gracePeriod = true;
    }
  }

  // Device binding : liste des installations connues pour cette licence
  const maxInstalls = record.max_installs || DEFAULT_MAX_INSTALLS;
  record.installs = Array.isArray(record.installs) ? record.installs : [];
  const existing = record.installs.find((i) => i.install_id === installId);

  if (!existing) {
    if (record.installs.length >= maxInstalls) {
      return json(200, { valid: false, reason: 'max_installs_reached', max: maxInstalls });
    }
    record.installs.push({
      install_id: installId,
      first_seen: now.toISOString(),
      last_seen: now.toISOString(),
      hostname: body.hostname || null,
      platform: body.platform || null
    });
  } else {
    existing.last_seen = now.toISOString();
    existing.hostname = body.hostname || existing.hostname;
    existing.platform = body.platform || existing.platform;
  }

  try {
    await saveLicense(licenseKey, record);
  } catch (e) {
    // Non bloquant pour la validation en cours, mais on log l'anomalie.
    console.error('CERBERUS: échec de sauvegarde de licence', licenseKey, e.message);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: licenseKey,
    plan: record.plan || 'lite',
    billing_cycle: record.billing_cycle || null,
    club_name: record.club_name || null,
    starts_at: record.starts_at || null,
    expires_at: record.expires_at || null,
    grace_period: gracePeriod,
    // Liste de modules personnalisée pour ce client (définie depuis ATLAS) —
    // remplace les modules par défaut du plan quand elle est présente.
    modules: Array.isArray(record.modules) ? record.modules : null,
    install_id: installId,
    iat: nowSec,
    exp: nowSec + TOKEN_VALIDITY_SECONDS
  };

  const token = sign(payload);

  return json(200, {
    valid: true,
    plan: payload.plan,
    billing_cycle: payload.billing_cycle,
    expires_at: payload.expires_at,
    grace_period: gracePeriod,
    club_name: payload.club_name,
    next_check: NEXT_CHECK_SECONDS,
    token
  });
};
