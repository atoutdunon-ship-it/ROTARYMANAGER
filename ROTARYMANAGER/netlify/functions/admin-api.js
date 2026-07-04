'use strict';

/**
 * CERBERUS — API d'administration des licences.
 * Monté par redirection Netlify sur /api/admin/* (voir netlify.toml).
 *
 * Toutes les routes exigent un jeton de session valide :
 *   Authorization: Bearer <token CERBERUS émis par /api/admin/login>
 * Il n'existe plus de clé statique "X-Admin-Key" transmise/conservée côté client.
 *
 * Routes couvertes dans cette version (alignées sur superadmin.html + ATLAS) :
 *   GET  /api/admin/stats
 *   GET  /api/admin/licenses?page&limit&search&plan&status
 *   POST /api/admin/licenses                     { plan, billing_cycle, email, club_name, max_installs, starts_at, expires_at }
 *   POST /api/admin/licenses/:key/update          { plan, billing_cycle, club_name, email, max_installs, starts_at, expires_at }
 *   POST /api/admin/licenses/:key/revoke          { reason }        (désactiver)
 *   POST /api/admin/licenses/:key/activate                          (réactiver)
 *   POST /api/admin/licenses/:key/reset-installs
 *   POST /api/admin/change-password               { currentPassword, newPassword }
 *
 * "Bail" de licence : starts_at / expires_at définissent la période durant
 * laquelle une licence est valide. license-validate.js refuse une licence dont
 * starts_at est dans le futur (pas encore commencée) et applique la période de
 * grâce existante après expires_at (voir license-validate.js).
 *
 * Les onglets Déploiement (versions), Monitoring (logs/webhooks) et Séquences
 * email de superadmin.html appellent des routes non couvertes ici
 * (/api/version, /api/admin/logs, /api/admin/webhook-logs,
 * /api/admin/email-sequences) : elles relèvent d'un périmètre fonctionnel
 * distinct (annonces de version, marketing) et non de la faille de sécurité
 * corrigée par CERBERUS. Ces onglets affichent une erreur explicite au lieu de
 * rester silencieusement vides — ils restent à implémenter dans une itération
 * ultérieure si besoin.
 */

const crypto = require('crypto');
const { getLicense, saveLicense, listLicenses, getAdminConfig, saveAdminConfig } = require('./_lib/blobs');
const { verifyAdminAuthHeader } = require('./_lib/crypto');
const { hashPassword, verifyPassword } = require('./admin-login');

const PLANS = ['lite', 'standard', 'full'];

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

function generateLicenseKey() {
  const group = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return 'CM-' + [group(), group(), group(), group(), group()].join('-');
}

function statusOf(record) {
  if (record.revoked) return 'revoked';
  return record.billing_status || 'active';
}

function toPublicLicense(record) {
  return {
    license_key: record.key,
    club_name: record.club_name,
    email: record.email,
    plan: record.plan,
    billing_cycle: record.billing_cycle,
    status: statusOf(record),
    install_count: Array.isArray(record.installs) ? record.installs.length : 0,
    max_installs: record.max_installs,
    starts_at: record.starts_at || null,
    expires_at: record.expires_at,
    // null = modules par défaut du plan ; tableau = liste personnalisée pour ce client.
    modules: Array.isArray(record.modules) ? record.modules : null,
    revoked_reason: record.revoked_reason || null,
    created_at: record.created_at
  };
}

const KNOWN_MODULE_IDS = [
  'members', 'cotisations', 'comptabilite', 'courriers', 'assemblees',
  'projets', 'gantt', 'documents', 'newsletter', 'n8n', 'abonnements', 'commercial'
];

function sanitizeModules(input) {
  if (!Array.isArray(input)) return null;
  const cleaned = input.filter((m) => KNOWN_MODULE_IDS.includes(m));
  return cleaned; // tableau vide = aucun module métier (Lite pur), valide et volontaire
}

exports.handler = async function (event) {
  const admin = verifyAdminAuthHeader(event.headers.authorization || event.headers.Authorization);
  if (!admin) return json(401, { error: 'unauthorized' });

  // event.path inclut le chemin complet ; on retire le préfixe de la fonction/redirection.
  const path = (event.path || '').replace(/^\/api\/admin\/?/, '').replace(/^\/\.netlify\/functions\/admin-api\/?/, '');
  const segments = path.split('/').filter(Boolean);
  const method = event.httpMethod;
  const qs = event.queryStringParameters || {};

  try {
    // GET /api/admin/stats  (et GET /api/admin racine, par tolérance)
    if (method === 'GET' && (segments.length === 0 || (segments.length === 1 && segments[0] === 'stats'))) {
      const licenses = await listLicenses();
      const total = licenses.length;
      const active = licenses.filter((l) => statusOf(l) === 'active').length;
      const suspended = licenses.filter((l) => statusOf(l) === 'suspended').length;
      const revoked = licenses.filter((l) => statusOf(l) === 'revoked').length;
      const cancelled = licenses.filter((l) => statusOf(l) === 'cancelled').length;
      const byPlan = PLANS.map((plan) => ({ plan, c: licenses.filter((l) => l.plan === plan && statusOf(l) === 'active').length }));

      return json(200, {
        total_licenses: total,
        active_licenses: active,
        version: '1.0.0-cerberus',
        stats: {
          total, active, suspended, revoked, cancelled, byPlan,
          recentValidations: [] // journal de validations non implémenté dans cette version
        }
      });
    }

    // GET /api/admin/licenses/:key — une licence précise (utilisé par le
    // formulaire d'édition d'ATLAS pour éviter toute ambiguïté avec la
    // recherche floue de la liste).
    if (method === 'GET' && segments[0] === 'licenses' && segments.length === 2) {
      const key = decodeURIComponent(segments[1] || '');
      const record = await getLicense(key);
      if (!record) return json(404, { error: 'not_found' });
      return json(200, { license: toPublicLicense(record) });
    }

    // GET /api/admin/licenses
    if (method === 'GET' && segments[0] === 'licenses' && segments.length === 1) {
      let licenses = await listLicenses();

      if (qs.search) {
        const s = qs.search.toLowerCase();
        licenses = licenses.filter((l) =>
          (l.club_name || '').toLowerCase().includes(s) ||
          (l.email || '').toLowerCase().includes(s) ||
          l.key.toLowerCase().includes(s)
        );
      }
      if (qs.plan) licenses = licenses.filter((l) => l.plan === qs.plan);
      if (qs.status) licenses = licenses.filter((l) => statusOf(l) === qs.status);

      const total = licenses.length;
      const page = Math.max(1, parseInt(qs.page, 10) || 1);
      const limit = Math.max(1, parseInt(qs.limit, 10) || 20);
      const start = (page - 1) * limit;
      const pageItems = licenses.slice(start, start + limit).map(toPublicLicense);

      return json(200, { total, licenses: pageItems });
    }

    // POST /api/admin/licenses
    if (method === 'POST' && segments[0] === 'licenses' && segments.length === 1) {
      const body = JSON.parse(event.body || '{}');
      const plan = PLANS.includes(body.plan) ? body.plan : 'standard';
      const key = generateLicenseKey();
      const record = {
        key,
        plan,
        billing_cycle: body.billing_cycle || 'monthly',
        club_name: body.club_name || null,
        email: body.email || null,
        max_installs: parseInt(body.max_installs, 10) || 3,
        starts_at: body.starts_at || null,
        expires_at: body.expires_at || null,
        modules: sanitizeModules(body.modules),
        revoked: false,
        billing_status: 'active',
        installs: [],
        created_at: new Date().toISOString()
      };
      await saveLicense(key, record);
      // send_email (body.send_email) : notification par e-mail non implémentée
      // dans cette version — la clé est retournée pour transmission manuelle.
      return json(201, { license_key: key, license: toPublicLicense(record) });
    }

    // POST /api/admin/licenses/:key/update — modifie le "bail" (période) et/ou
    // les caractéristiques d'une licence existante, sans passer par
    // revoke+recreate. Seuls les champs fournis sont modifiés.
    if (method === 'POST' && segments[0] === 'licenses' && segments[2] === 'update') {
      const key = decodeURIComponent(segments[1] || '');
      const record = await getLicense(key);
      if (!record) return json(404, { error: 'not_found' });
      const body = JSON.parse(event.body || '{}');

      if (body.plan !== undefined) record.plan = PLANS.includes(body.plan) ? body.plan : record.plan;
      if (body.billing_cycle !== undefined) record.billing_cycle = body.billing_cycle;
      if (body.club_name !== undefined) record.club_name = body.club_name;
      if (body.email !== undefined) record.email = body.email;
      if (body.max_installs !== undefined) record.max_installs = parseInt(body.max_installs, 10) || record.max_installs;
      if (body.starts_at !== undefined) record.starts_at = body.starts_at || null;
      if (body.expires_at !== undefined) record.expires_at = body.expires_at || null;
      // body.modules : tableau = liste personnalisée ; null/absent = revenir aux
      // modules par défaut du plan. Le champ doit être explicitement présent
      // dans le corps de la requête pour être pris en compte (permet de ne pas
      // toucher aux modules lors d'une mise à jour qui ne les concerne pas).
      if (body.modules !== undefined) record.modules = sanitizeModules(body.modules);
      record.updated_at = new Date().toISOString();

      await saveLicense(key, record);
      return json(200, { ok: true, license: toPublicLicense(record) });
    }

    // POST /api/admin/licenses/:key/revoke  (désactiver)
    if (method === 'POST' && segments[0] === 'licenses' && segments[2] === 'revoke') {
      const key = decodeURIComponent(segments[1] || '');
      const record = await getLicense(key);
      if (!record) return json(404, { error: 'not_found' });
      const body = JSON.parse(event.body || '{}');
      record.revoked = true;
      record.revoked_reason = body.reason || null;
      record.revoked_at = new Date().toISOString();
      await saveLicense(key, record);
      return json(200, { ok: true });
    }

    // POST /api/admin/licenses/:key/activate  (réactiver une licence désactivée)
    if (method === 'POST' && segments[0] === 'licenses' && segments[2] === 'activate') {
      const key = decodeURIComponent(segments[1] || '');
      const record = await getLicense(key);
      if (!record) return json(404, { error: 'not_found' });
      record.revoked = false;
      record.revoked_reason = null;
      record.revoked_at = null;
      record.reactivated_at = new Date().toISOString();
      await saveLicense(key, record);
      return json(200, { ok: true, license: toPublicLicense(record) });
    }

    // POST /api/admin/licenses/:key/reset-installs
    if (method === 'POST' && segments[0] === 'licenses' && segments[2] === 'reset-installs') {
      const key = decodeURIComponent(segments[1] || '');
      const record = await getLicense(key);
      if (!record) return json(404, { error: 'not_found' });
      record.installs = [];
      await saveLicense(key, record);
      return json(200, { ok: true });
    }

    // POST /api/admin/change-password
    if (method === 'POST' && segments[0] === 'change-password') {
      const body = JSON.parse(event.body || '{}');
      const config = await getAdminConfig();
      if (!config || !verifyPassword(String(body.currentPassword || ''), config.saltB64, config.hashB64)) {
        return json(401, { ok: false, message: 'Mot de passe actuel incorrect.' });
      }
      if (!body.newPassword || String(body.newPassword).length < 8) {
        return json(400, { ok: false, message: 'Le nouveau mot de passe doit faire au moins 8 caractères.' });
      }
      const { saltB64, hashB64 } = hashPassword(String(body.newPassword));
      await saveAdminConfig({ saltB64, hashB64, createdAt: config.createdAt, updatedAt: new Date().toISOString() });
      return json(200, { ok: true });
    }

    return json(404, { error: 'route_not_found', message: 'Cette route n\'est pas encore implémentée côté serveur CERBERUS.' });
  } catch (e) {
    console.error('CERBERUS admin-api error', e);
    return json(500, { error: 'internal_error' });
  }
};
