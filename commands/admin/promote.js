/**
 * Promote Command - Make member admin
 * Shahin Rana Contact Card + Styled Messages
 */

const { findParticipant } = require('../../utils/jidHelper');

module.exports = {
  name: 'promote',
  aliases: ['makeadmin'],
  category: 'admin',
  description: 'Promote member to admin',
  usage: '.promote @user',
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

      const replyWithCard = async (text, mentions = []) => {
        return sock.sendMessage(chatId, {
          text,
          mentions,
          contextInfo: {
            stanzaId: quotedContact.key.id,
            participant: botJid,
            remoteJid: chatId,
            quotedMessage: quotedContact.message
          }
        });
      };

      // ==============================
      // FIND TARGET USER
      // ==============================

      let target;
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      const mentioned = ctx?.mentionedJid || [];

      if (mentioned.length > 0) {
        target = mentioned[0];
      } else if (ctx?.participant && ctx.stanzaId && ctx.quotedMessage) {
        target = ctx.participant;
      } else {
        return replyWithCard(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐔sᴇʀ 𝐍ᴏᴛ 𝐒ᴇʟᴇᴄᴛᴇᴅ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳কাউকে মেনশন অথবা রিপ্লাই করে Promote করো। 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐄xᴀᴍᴘʟᴇ: .promote @user 𝆺𝅥𝆬⎯꯭𝆭̽🤍*`
        );
      }

      // ==============================
      // FETCH FRESH GROUP METADATA
      // ==============================

      const freshMetadata = await sock.groupMetadata(chatId);

      const foundParticipant = findParticipant(
        freshMetadata.participants,
        target
      );

      if (!foundParticipant) {
        return replyWithCard(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐔sᴇʀ 𝐍ᴏᴛ 𝐅ᴏᴜɴᴅ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳এই মেম্বারকে গ্রুপে খুঁজে পাওয়া যায়নি। 𝆺𝅥𝆬⎯꯭𝆭̽🤍*`
        );
      }

      // ==============================
      // CHECK ALREADY ADMIN
      // ==============================

      if (
        foundParticipant.admin === 'admin' ||
        foundParticipant.admin === 'superadmin'
      ) {
        return replyWithCard(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐀ʟʀᴇᴀᴅʏ 𝐀ᴅᴍɪɴ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳এই মেম্বার আগে থেকেই গ্রুপের Admin আছে। 𝆺𝅥𝆬⎯꯭𝆭̽🤍*`
        );
      }

      // ==============================
      // PROMOTE USER
      // ==============================

      await sock.groupParticipantsUpdate(
        chatId,
        [target],
        'promote'
      );

      // ==============================
      // SUCCESS MESSAGE
      // ==============================

      await replyWithCard(
`*⎯꯭𝆭̽🌸᭡᪳👑 𝐔sᴇʀ 𝐏ʀᴏᴍᴏᴛᴇᴅ! 💖𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳🎉 @${target.split('@')[0]} 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳এখন থেকে এই মেম্বার গ্রুপের একজন Admin! 👑🌷𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐂ᴏɴɢʀᴀᴛᴜʟᴀᴛɪᴏɴs! 🥳💗𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`,
        [target]
      );

    } catch (error) {
      console.error('promote command error:', error);

      await extra.reply(
`*⎯꯭𝆭̽🌸᭡᪳❌ 𝐏ʀᴏᴍᴏᴛᴇ 𝐅ᴀɪʟᴇᴅ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🌸᭡᪳𝐄ʀʀᴏʀ: ${error.message} 𝆺𝅥𝆬⎯꯭𝆭̽🤍*

*⎯꯭𝆭̽🫀᭡᪳𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗*`
      );
    }
  }
};




