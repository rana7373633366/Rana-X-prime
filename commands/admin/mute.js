/**
 * Mute Command - Close group (only admins can send)
 * Shahin Rana Contact Card + Bold Styled Message
 */

module.exports = {
  name: 'mute',
  aliases: ['close', 'closegroup'],
  category: 'admin',
  description: 'Close group (only admins can send messages)',
  usage: '.mute',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      const chatId = extra.from;

      // ==============================
      // SHAHIN RANA CONTACT CARD
      // ==============================

      const botNumber = sock.user.id.split(':')[0].split('@')[0];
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

      const quotedContact = {
        key: {
          remoteJid: chatId,
          fromMe: true,
          id: `SHAHIN-${Date.now()}`,
          participant: botJid
        },
        message: {
          contactMessage: {
            displayName: contactName,
            vcard
          }
        }
      };

      const replyWithCard = async (text) => {
        return sock.sendMessage(chatId, {
          text,
          contextInfo: {
            stanzaId: quotedContact.key.id,
            participant: botJid,
            remoteJid: chatId,
            quotedMessage: quotedContact.message
          }
        });
      };

      // ==============================
      // CLOSE GROUP
      // ==============================

      await sock.groupSettingUpdate(chatId, 'announcement');

      // ==============================
      // SUCCESS MESSAGE
      // ==============================

      await replyWithCard(
`*⎯꯭𝆭̽🌸᭡᪳🔒 𝐆ʀᴏᴜᴘ 𝐂ʟᴏsᴇᴅ 💖𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳—𝐀ꜱꜱʟᴀᴍᴜᴀʟᴀɪᴋᴜᴍ ᴇᴠᴇʀʏᴏɴᴇ🤍𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳▢ 𝐆ʀᴏᴜᴘ 𝐎ꜰꜰ..!!🌷❤️‍🩹𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳▢ \`\`\`𝐎ᴘᴇɴ 𝐓ɪᴍᴇ — 𝐀ᴅᴍɪɴ 𝐀ꜱʟᴇ🌷\`\`\`𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳▢ 𝐀ʟʟᴀʜ 𝐇ᴀꜰᴇᴢ :) 🎀🦥𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳▢ 𝐀ʟʟ 🤲🏻😌𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳▢ 𝐘ᴏᴜʀ 𝐅ᴀᴠᴏʀɪᴛᴇ 𝐀ᴅᴍɪɴ 🤍𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳✅ 𝐎ɴʟʏ 𝐀ᴅᴍɪɴs 𝐂ᴀɴ 𝐒ᴇɴᴅ 𝐌ᴇssᴀɢᴇs 💔𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`
      );

    } catch (error) {
      console.error('mute command error:', error);

      await extra.reply(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐆ʀᴏᴜᴘ 𝐂ʟᴏsᴇ 𝐅ꫝɪʟᴇᴅ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐄ʀʀᴏʀ : ${error.message} 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳বটের অ্যাডমিন পারমিশন আছে কি না যাচাই করো। 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`
      );
    }
  }
};
 


