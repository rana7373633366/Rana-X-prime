/**
 * Owner Command - Contact Preview Card
 */

const config = require('../../config');
const axios = require('axios');

module.exports = {
  name: 'owner',
  aliases: ['creator', 'dev', 'botowner'],
  category: 'general',
  description: 'Show bot owner information',
  usage: '.owner',
  ownerOnly: false,

  execute: async (sock, msg, args, extra) => {
    try {
      const chatId = extra?.from || msg.key.remoteJid;

      const ownerNames = Array.isArray(config.ownerName)
        ? config.ownerName
        : [config.ownerName].filter(Boolean);

      const ownerNumbers = Array.isArray(config.ownerNumber)
        ? config.ownerNumber
        : [config.ownerNumber].filter(Boolean);

      const ownerName = ownerNames[0] || 'Shahin Rana';

      const cleanNumbers = ownerNumbers
        .map(number => String(number).replace(/\D/g, ''))
        .filter(Boolean);

      if (!cleanNumbers.length) {
        return extra.reply(
          '*⎯꯭𝆭̽🌸᭡᪳Owner Number পাওয়া যায়নি 😔𝆺𝅥𝆬⎯꯭𝆭̽🤍*'
        );
      }

      // Bot number
      const botNumber = sock.user.id.split(':')[0].split('@')[0];
      const botJid = `${botNumber}@s.whatsapp.net`;

      // Contact name
      const contactName = '⎯͢^᪲𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ𐙚';

      // Get bot profile picture
      let thumbnail;

      try {
        const profilePicUrl = await sock.profilePictureUrl(
          botJid,
          'image'
        );

        if (profilePicUrl) {
          const response = await axios.get(profilePicUrl, {
            responseType: 'arraybuffer',
            timeout: 15000
          });

          thumbnail = Buffer.from(response.data);
        }
      } catch (picError) {
        console.log('Profile picture error:', picError.message);
      }

      // Owner information
      const ownerInfo = [
        '*⎯꯭𝆭̽🌸᭡᪳𝐎ᴡɴᴇʀ 𝐈ɴғᴏʀᴍᴀᴛɪᴏɴ𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '',
        `*⎯꯭𝆭̽🌸᭡᪳👤 Name : ${ownerName}𝆺𝅥𝆬⎯꯭𝆭̽🤍*`,
        '*⎯꯭𝆭̽🌸᭡᪳📍 Location : Sylhet𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '*⎯꯭𝆭̽🌸᭡᪳🎓 Education : Inter 1st Year𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '*⎯꯭𝆭̽🌸᭡᪳💍 Relationship : Married𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '*⎯꯭𝆭̽🌸᭡᪳🎯 Hobby : Janina𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '',
        '*⎯꯭𝆭̽🌸᭡᪳🤖 Bot Name : X-Shahin𝆺𝅥𝆬⎯꯭𝆭̽🤍*',
        '',
        '*⎯꯭𝆭̽🌸᭡᪳⎯᳝֟፝֟𝐒ʜꫝʜɪɴ-♡𝐑ꫝɴꫝ♡😩🫶💗𝆺𝅥𝆬⎯꯭𝆭̽🤍*'
      ].join('\n');

      // Send with same Contact Preview Card style
      await sock.sendMessage(chatId, {
        text: ownerInfo,
        contextInfo: {
          externalAdReply: {
            title: contactName,
            body: `+${botNumber} • Contact`,
            mediaType: 1,
            renderLargerThumbnail: false,
            showAdAttribution: false,
            ...(thumbnail ? { thumbnail } : {})
          }
        }
      }, { quoted: msg });

    } catch (error) {
      console.error('Owner command error:', error);

      return extra.reply(
        '*⎯꯭𝆭̽🌸᭡᪳Owner Information পাঠাতে সমস্যা হয়েছে 😔𝆺𝅥𝆬⎯꯭𝆭̽🤍*'
      );
    }
  }
};
