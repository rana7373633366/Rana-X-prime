
/**
 * Mute Command - Close group (only admins can send)
 * Shahin Rana Contact Card + Styled Messages
 */

const axios = require('axios');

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
      } catch (e) {
        console.log('[Mute] Profile picture unavailable');
      }

      const replyWithCard = async (text) => {
        return sock.sendMessage(chatId, {
          text,
          contextInfo: {
            stanzaId: `SHAHIN-${Date.now()}`,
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
      };

      // ==============================
      // FIRST MESSAGE
      // ==============================

      await replyWithCard(
        '✅ *ᴏᴋ ʙoss -গুরুপ বন্ধ করে দিলাম .. ✨🤍*'
      );

      // ==============================
      // CLOSE GROUP
      // ==============================

      await sock.groupSettingUpdate(chatId, 'announcement');

      // ==============================
      // FINAL SUCCESS MESSAGE
      // ==============================

      await replyWithCard(
`*—𝐀ꜱꜱʟꫝᴍᴜꫝʟꫝɪᴋᴜᴍ ᴇᴠᴇʀʏᴏɴᴇ🤍*

— *𝐆ᴏʀᴜᴩ 𝐎ꜰꜰ*!¡

*— 𝐎ᴩᴇɴ 𝐓ɪᴍᴇ ꫝᴅᴍɪɴ ᴀꜱʟᴇ!¡❤️‍🩹*🕊️

*— 𝐀ʟʟꫝʜ 𝐇ᴀꜰᴇᴢ 𝐀𝚕𝚕:)🎀🌼*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`
      );

    } catch (error) {
      console.error('mute command error:', error);

      await extra.reply(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐆ʀᴏᴜᴘ 𝐂ʟᴏsᴇ 𝐅ꫝɪʟᴇᴅ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐄ʀʀᴏʀ : ${error.message} 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐂ʜᴇᴄᴋ 𝐁ᴏᴛ 𝐀ᴅᴍɪɴ 𝐏ᴇʀᴍɪssɪᴏɴ. 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`
      );
    }
  }
};
