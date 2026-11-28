
/**
 * Kickall Command - Remove all non-admin members
 */

module.exports = {
  name: 'kickall',
  aliases: ['allkick', 'removeall'],
  category: 'admin',
  desc: 'Remove all non-admin members from the group',
  usage: '.kickall',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  execute: async (sock, msg, args, extra) => {
    try {
      const chatId = extra.from;

      // Check group
      if (!extra.isGroup) {
        return extra.reply('❌ This command is only for groups.');
      }

      // Check admin permission
      if (!extra.isAdmin && !extra.isOwner) {
        return extra.reply('❌ Only group admins can use this command.');
      }

      // Check bot admin
      if (!extra.isBotAdmin) {
        return extra.reply('❌ Bot must be an admin.');
      }

      // Get group metadata
      const metadata =
        extra.groupMetadata || await sock.groupMetadata(chatId);

      if (!metadata || !metadata.participants) {
        return extra.reply('❌ Unable to get group participants.');
      }

      const participants = metadata.participants;

      // Get bot JID
      const botJid = sock.user?.id
        ? sock.user.id.split(':')[0].split('@')[0] + '@s.whatsapp.net'
        : null;

      // Get owner JID
      const ownerJid = extra.isOwner
        ? extra.sender
        : null;

      // Find all non-admin members
      const targets = participants
        .filter(user => {
          const isAdmin =
            user.admin === 'admin' ||
            user.admin === 'superadmin' ||
            user.isAdmin === true;

          const jid = user.id || user.jid;

          if (!jid) return false;

          const normalizedJid = jid.split(':')[0];

          // Exclude admins
          if (isAdmin) return false;

          // Exclude bot
          if (
            botJid &&
            normalizedJid === botJid.split(':')[0]
          ) return false;

          // Exclude owner
          if (
            ownerJid &&
            normalizedJid === ownerJid.split(':')[0]
          ) return false;

          return true;
        })
        .map(user => user.id || user.jid);

      if (!targets.length) {
        return extra.reply('✅ No non-admin members found.');
      }

      // Remove all targets
      await sock.groupParticipantsUpdate(
        chatId,
        targets,
        'remove'
      );

      // Success message
      await sock.sendMessage(
        chatId,
        {
          text:
            `*𝐗⎯͢^᪲𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ-♡ 𝐂ʟᴇꫝɴ 𝐓ʜᴇ 𝐆ʀᴏᴜᴘ ♡♻️✅*\n\n` +
            `✅ 𝐑ᴇᴍᴏᴠᴇ: ${targets.length}`,
          mentions: [extra.sender]
        },
        { quoted: msg }
      );

    } catch (error) {
      console.error('[KICKALL ERROR]', error);

      return extra.reply(
        '❌ Failed to remove members. Check bot permissions or API support.'
      );
    }
  }
};
