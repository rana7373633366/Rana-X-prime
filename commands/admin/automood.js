
/**
 * Auto Mood - Automatically sends random mood replies
 */

const database = require('../../database');
const axios = require('axios');

// ================= CONTACT CARD =================

async function sendMoodCard(sock, from, text) {
  const botNumber = sock.user.id
    .split(':')[0]
    .split('@')[0];

  const botJid = `${botNumber}@s.whatsapp.net`;

  const contactName = '⎯͢^᪲𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ𐙚';

  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${contactName}`,
    `N:${contactName};;;;`,
    `TEL;type=CELL;type=VOICE;waid=${botNumber}:+${botNumber}`,
    'END:VCARD'
  ].join('\n');

  let jpegThumbnail;

  try {
    const ppUrl = await sock.profilePictureUrl(botJid, 'image');

    if (ppUrl) {
      const response = await axios.get(ppUrl, {
        responseType: 'arraybuffer'
      });

      jpegThumbnail = Buffer.from(response.data);
    }
  } catch (e) {}

  return sock.sendMessage(from, {
    text,
    contextInfo: {
      stanzaId: `MOOD-${Date.now()}`,
      participant: botJid,
      remoteJid: 'status@broadcast',
      quotedMessage: {
        contactMessage: {
          displayName: contactName,
          vcard,
          ...(jpegThumbnail ? { jpegThumbnail } : {})
        }
      }
    }
  });
}

// ================= AUTO MOOD COMMAND =================

module.exports = {
  name: 'automood',
  aliases: ['moodauto'],
  category: 'admin',
  description: 'Enable or disable automatic mood replies',
  usage: '.automood on/off',
  groupOnly: true,
  adminOnly: true,

  async execute(sock, msg, args, extra) {
    const { from, reply } = extra;

    const action = (args[0] || '').toLowerCase();

    // ================= ON =================

    if (action === 'on') {
      database.updateGroupSettings(from, {
        autoMood: true
      });

      await sendMoodCard(
        sock,
        from,
        '✅*𝐀ᴜᴛᴏ ᴍᴏᴏᴅ ʜꫝs ʙᴇᴇɴ ᴛᴜʀɴᴇᴅ 𝐎ɴ*'
      );

      return;
    }

    // ================= OFF =================

    if (action === 'off') {
      database.updateGroupSettings(from, {
        autoMood: false
      });

      await sendMoodCard(
        sock,
        from,
        '❌*𝐀ᴜᴛᴏ ᴍᴏᴏᴅ ʜꫝs ʙᴇᴇɴ ᴛᴜʀɴᴇᴅ 𝐎ғғ*'
      );

      return;
    }

    // ================= SETTINGS =================

    const settings = database.getGroupSettings(from);

    return reply(
      '🌸 *𝐀ᴜᴛᴏ 𝐌ᴏᴏᴅ 𝐒ᴇᴛᴛɪɴɢs*\n\n' +
      `📌 𝐒ᴛᴀᴛᴜs: ${settings.autoMood ? '✅ 𝐎ɴ' : '❌ 𝐎ғғ'}\n\n` +
      '🔹 𝐓ᴏ 𝐄ɴᴀʙʟᴇ: *.automood on*\n' +
      '🔹 𝐓ᴏ 𝐃ɪsᴀʙʟᴇ: *.automood off*'
    );
  }
};
