
/**
 * Tag All Command - Mention all group members with Contact Card
 */

module.exports = {
  name: 'tagall',
  aliases: ['mentionall', 'everyone'],
  category: 'admin',
  description: 'Tag all group members',
  usage: '.tagall <message>',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      const message = args.join(' ') || 'ATTENTION EVERYONE';

      const participants = extra.groupMetadata.participants;
      const groupName = extra.groupMetadata.subject || 'Unknown Group';
      const totalMembers = participants.length;

      if (totalMembers === 0) {
        return extra.reply('❌ No members found in this group.');
      }

      // ==============================
      // CONTACT CARD INFO
      // ==============================

      const botNumber = sock.user.id
        .split(':')[0]
        .split('@')[0];

      const contactName =
        '⎯͢^᪲𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ𐙚';

      const vcard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${contactName}`,
        `N:${contactName};;;;`,
        `TEL;type=CELL;type=VOICE;waid=${botNumber}:+${botNumber}`,
        'END:VCARD'
      ].join('\n');

      // ==============================
      // EMOJIS
      // ==============================

      const emojis = [
        "⚡", "✨", "🎖️", "💎", "🔱",
        "💗", "❤‍🩹", "👻", "🌟", "🪄",
        "🎋", "🪼", "🍿", "👀", "👑",
        "🦋", "🐋", "🌻", "🌸", "🔥",
        "🍉", "🍧", "🍨", "🍦", "🧃",
        "🪀", "🎾", "🪇", "🎲", "🎡",
        "🧸", "🎀", "🎈", "🩵", "♥️",
        "🚩", "🏳️‍🌈", "🏖️", "🔪", "🎏",
        "🫐", "🍓", "💋", "🍄", "🎐",
        "🍇", "🐍", "🪻", "🪸", "💀"
      ];

      const getEmoji = () =>
        emojis[Math.floor(Math.random() * emojis.length)];

      // ==============================
      // SEPARATE ADMINS AND MEMBERS
      // ==============================

      const admins = participants.filter(
        p => p.admin === 'admin' || p.admin === 'superadmin'
      );

      const others = participants.filter(
        p => !admins.includes(p)
      );

      // ==============================
      // TAG ALL TEXT
      // ==============================

      let text = `*▢ GROUP : ${groupName}*\n`;
      text += `*▢ MEMBERS : ${totalMembers}*\n`;
      text += `*▢ MESSAGE : ${message}*\n\n`;
      text += `╭┈─「 ɦเ αℓℓ ƒɾเεɳ∂ร 🥰 」┈❍\n`;

      // Tag normal members
      for (const participant of others) {
        text += `│${getEmoji()} ᩧ𝆺ྀི𝅥 @${participant.id.split('@')[0]}\n`;
      }

      // Tag admins
      for (const participant of admins) {
        text += `│${getEmoji()} ᩧ𝆺ྀི𝅥 @${participant.id.split('@')[0]}\n`;
      }

      text += `╰────────────❍`;

      // ==============================
      // MENTION ALL
      // ==============================

      const mentions = participants.map(p => p.id);

      // ==============================
      // CONTACT CARD QUOTE
      // ==============================

      const quotedContact = {
        key: {
          remoteJid: extra.from,
          fromMe: true,
          id: `CONTACT_${Date.now()}`,
          participant: sock.user.id
        },
        message: {
          contactMessage: {
            displayName: contactName,
            vcard: vcard
          }
        },
        messageTimestamp: Math.floor(Date.now() / 1000)
      };

      // ==============================
      // SEND TAGALL WITH CARD PREVIEW
      // ==============================

      await sock.sendMessage(
        extra.from,
        {
          text,
          mentions
        },
        {
          quoted: quotedContact
        }
      );

    } catch (error) {
      await extra.reply(`❌ Error: ${error.message}`);
    }
  }
};
