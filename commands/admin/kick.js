/**
 * Kick Command
 * Remove mentioned or replied users from the group
 * Styled Replies + Funny Kick Message + Contact Card Preview
 * PN/LID Self-Kick Protection Preserved
 */

const config = require('../../config');
const handler = require('../../handler');

module.exports = {
  name: 'kick',
  aliases: ['remove', 'fuck'],
  category: 'admin',
  description: 'Kick mentioned/replied members from the group',
  usage: '.kick @user',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      const chatId = extra.from;
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      const mentioned = ctx?.mentionedJid || [];
      let usersToKick = [];

      // ==============================
      // FIND TARGET USERS
      // ==============================

      if (mentioned && mentioned.length > 0) {
        usersToKick = mentioned;
      } else if (ctx?.participant && ctx.stanzaId && ctx.quotedMessage) {
        usersToKick = [ctx.participant];
      }

      if (usersToKick.length === 0) {
        return extra.reply(
          `⎯꯭𝆭̽👤᭡᪳𓆪𝐍ᴏ 𝐔sᴇʀ 𝐒ᴇʟᴇᴄᴛᴇᴅ!\n\n` +
          `⎯꯭𝆭̽💚᭡᪳𓆪যাকে গ্রুপ থেকে বের করতে চাও তাকে মেনশন করো অথবা তার মেসেজে রিপ্লাই দাও।\n\n` +
          `⎯꯭𝆭̽💡᭡᪳𓆪𝐄xꫝᴍᴘʟᴇ : .kick @user`
        );
      }

      // ==============================
      // BOT ID INFORMATION
      // ==============================

      const botId = sock.user?.id || '';
      const botLid = sock.user?.lid || '';

      const botPhoneNumber = botId.includes(':')
        ? botId.split(':')[0]
        : (botId.includes('@') ? botId.split('@')[0] : botId);

      const botIdFormatted = botPhoneNumber + '@s.whatsapp.net';

      const botLidNumeric = botLid.includes(':')
        ? botLid.split(':')[0]
        : (botLid.includes('@') ? botLid.split('@')[0] : botLid);

      const botLidWithoutSuffix = botLid.includes('@')
        ? botLid.split('@')[0]
        : botLid;

      // ==============================
      // GROUP METADATA
      // ==============================

      const metadata = await sock.groupMetadata(chatId);
      const participants = metadata.participants || [];

      // ==============================
      // SELF-KICK PREVENTION
      // ==============================

      const isTryingToKickBot = usersToKick.some((userId) => {
        const userPhoneNumber = userId.includes(':')
          ? userId.split(':')[0]
          : (userId.includes('@') ? userId.split('@')[0] : userId);

        const userLidNumeric = userId.includes('@lid')
          ? userId.split('@')[0].split(':')[0]
          : '';

        const directMatch = (
          userId === botId ||
          userId === botLid ||
          userId === botIdFormatted ||
          userPhoneNumber === botPhoneNumber ||
          (userLidNumeric && botLidNumeric &&
            userLidNumeric === botLidNumeric)
        );

        if (directMatch) return true;

        const participantMatch = participants.some((p) => {
          const pPhoneNumber = p.phoneNumber
            ? p.phoneNumber.split('@')[0]
            : '';

          const pId = p.id ? p.id.split('@')[0] : '';
          const pLid = p.lid ? p.lid.split('@')[0] : '';
          const pFullId = p.id || '';
          const pFullLid = p.lid || '';

          const pLidNumeric = pLid.includes(':')
            ? pLid.split(':')[0]
            : pLid;

          const isThisParticipantBot = (
            pFullId === botId ||
            pFullLid === botLid ||
            pLidNumeric === botLidNumeric ||
            pPhoneNumber === botPhoneNumber ||
            pId === botPhoneNumber ||
            p.phoneNumber === botIdFormatted ||
            (botLid && pLid && botLidWithoutSuffix === pLid)
          );

          if (!isThisParticipantBot) return false;

          return (
            userId === pFullId ||
            userId === pFullLid ||
            userPhoneNumber === pPhoneNumber ||
            userPhoneNumber === pId ||
            userId === p.phoneNumber ||
            (pLid && userLidNumeric &&
              userLidNumeric === pLidNumeric) ||
            (userLidNumeric && pLidNumeric &&
              userLidNumeric === pLidNumeric)
          );
        });

        return participantMatch;
      });

      if (isTryingToKickBot) {
        return extra.reply(
          `⎯꯭𝆭̽❌᭡᪳𓆪𝐍ᴏᴏᴏ! 𝐖ʜᴀᴛ 𝐀ʀᴇ 𝐘ᴏᴜ 𝐃ᴏɪɴɢ? 😂\n\n` +
          `⎯꯭𝆭̽🤖᭡᪳𓆪নিজের বটকেই গ্রুপ থেকে বের করতে চাও নাকি? 😭\n` +
          `⎯꯭𝆭̽💚᭡᪳𓆪আমাকে কিক দেওয়া যাবে না!`
        );
      }

      // ==============================
      // KICK USERS
      // ==============================

      await sock.groupParticipantsUpdate(
        chatId,
        usersToKick,
        'remove'
      );

      // ==============================
      // FUNNY KICK MESSAGE
      // ==============================

      const usernames = usersToKick.map(
        (jid) => `@${jid.split('@')[0]}`
      );

      const verb = extra.commandName === 'fuck'
        ? 'fu*ked'
        : 'kicked';

      const funnyMessages = [
        '🚪 দরজা খোলা আছে, এবার বাইরে গিয়ে একটু ঘুরে এসো! 😂',
        '🧳 ব্যাগ গুছিয়ে বিদায় নাও, আজকের মতো ছুটি! 🤣',
        '🐸 গ্রুপের শান্তি ফিরিয়ে আনতে তোমাকে একটু বিরতি দেওয়া হলো! 😂',
        '🚀 তোমার গ্রুপ ভ্রমণ আপাতত অন্য সার্ভারে! 🤣',
        '📦 প্যাকেট রেডি, এবার বিদায়ের পালা! 😂'
      ];

      const funnyMessage =
        funnyMessages[Math.floor(Math.random() * funnyMessages.length)];

      const text =
        `⎯꯭𝆭̽🌀᭡᪳𓆪𝐊ɪᴄᴋ 𝐒ᴜᴄᴄᴇssғᴜʟ! 𝆺𝅥𝆬⎯꯭𝆭̽🤍\n\n` +
        `⎯꯭𝆭̽👤᭡᪳𓆪𝐔sᴇʀ : ${usernames.join(', ')}\n\n` +
        `⎯꯭𝆭̽🚪᭡᪳𓆪𝐀ᴄᴛɪᴏɴ : *${verb}*\n\n` +
        `⎯꯭𝆭̽😂᭡᪳𓆪${funnyMessage}\n\n` +
        `⎯꯭𝆭̽🫀᭡᪳𓆪𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ 𝆺𝅥𝆬⎯꯭𝆭̽💗`;

      await sock.sendMessage(
        chatId,
        {
          text,
          mentions: usersToKick
        },
        { quoted: msg }
      );

    } catch (error) {
      console.error('Kick command error:', error);

      await extra.reply(
        `⎯꯭𝆭̽❌᭡᪳𓆪𝐊ɪᴄᴋ 𝐅ꫝɪʟᴇᴅ!\n\n` +
        `⎯꯭𝆭̽💚᭡᪳𓆪মেম্বারকে গ্রুপ থেকে বের করা যায়নি।\n` +
        `বটের অ্যাডমিন পারমিশন আছে কি না যাচাই করো।\n\n` +
        `⎯꯭𝆭̽⚠️᭡᪳𓆪𝐄ʀʀᴏʀ : ${error.message}\n\n` +
        `⎯꯭𝆭̽🫀᭡᪳𓆪𝐗-𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ`
      );
    }
  },
};
