'use strict';

/**
 * CERBERUS — accès au stockage persistant (Netlify Blobs).
 * Remplace le serveur Node.js/SQLite documenté initialement (DEPLOIEMENT.md) par
 * un stockage clé-valeur managé par Netlify, sans VPS à administrer.
 */

const { getStore } = require('@netlify/blobs');

function licensesStore() {
  return getStore('cerberus-licenses');
}

function adminStore() {
  return getStore('cerberus-admin');
}

async function getLicense(key) {
  const store = licensesStore();
  return (await store.get(key, { type: 'json' })) || null;
}

async function saveLicense(key, record) {
  await licensesStore().setJSON(key, record);
}

async function listLicenses() {
  const store = licensesStore();
  const { blobs } = await store.list();
  const out = [];
  for (const b of blobs) {
    const rec = await store.get(b.key, { type: 'json' });
    if (rec) out.push(rec);
  }
  return out.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

async function getAdminConfig() {
  return (await adminStore().get('config', { type: 'json' })) || null;
}

async function saveAdminConfig(config) {
  await adminStore().setJSON('config', config);
}

module.exports = {
  licensesStore, adminStore,
  getLicense, saveLicense, listLicenses,
  getAdminConfig, saveAdminConfig
};
