
/**
 * Group Ban Storage
 * Persistent per-group ban list
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'group-bans.json');

function readBans() {
  try {
    if (!fs.existsSync(FILE)) return {};
    return JSON.parse(fs.readFileSync(FILE, 'utf8')) || {};
  } catch (error) {
    console.error('[GroupBan] Read error:', error.message);
    return {};
  }
}

function saveBans(data) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tempFile = FILE + '.tmp';
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2));
    fs.renameSync(tempFile, FILE);
    return true;
  } catch (error) {
    console.error('[GroupBan] Save error:', error.message);
    return false;
  }
}

function getGroupBans(groupId) {
  const data = readBans();
  return Array.isArray(data[groupId]) ? data[groupId] : [];
}

function isBanned(groupId, userIds) {
  const ids = Array.isArray(userIds) ? userIds : [userIds];
  const banned = getGroupBans(groupId);

  return banned.find(entry =>
    entry.ids?.some(id => ids.includes(id))
  ) || null;
}

function addBan(groupId, ids, name = '') {
  const data = readBans();

  if (!Array.isArray(data[groupId])) data[groupId] = [];

  const uniqueIds = [...new Set(ids.filter(Boolean))];

  if (data[groupId].some(entry =>
    entry.ids?.some(id => uniqueIds.includes(id))
  )) {
    return { success: false, reason: 'already' };
  }

  data[groupId].push({
    ids: uniqueIds,
    name,
    date: new Date().toISOString()
  });

  if (!saveBans(data)) {
    return { success: false, reason: 'save' };
  }

  return { success: true };
}

function removeBan(groupId, ids) {
  const data = readBans();
  if (!Array.isArray(data[groupId])) return false;

  const targets = Array.isArray(ids) ? ids : [ids];

  const before = data[groupId].length;

  data[groupId] = data[groupId].filter(entry =>
    !entry.ids?.some(id => targets.includes(id))
  );

  if (before === data[groupId].length) return false;

  return saveBans(data);
}

module.exports = {
  getGroupBans,
  isBanned,
  addBan,
  removeBan
};
