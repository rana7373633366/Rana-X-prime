
/**
 * Group User Ban System
 *
 * .ban @user
 * .unban @user
 * .banlist
 */

const groupBan = require('../../utils/groupBan');

module.exports = {
  name: 'ban',
  aliases: ['unban', 'banlist'],
  category: 'admin',
  description: 'Ban, unban and view banned group members',
  usage: '.ban @user | .unban @user | .banlist',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  execute: async (sock, msg, args, extra) => {
    const {
      from,
      groupMetadata,
      commandName,
      findParticipant
    } = extra;

    // Common reply design
    const sendDesign = async (title, user, message) => {
      return sock.sendMessage(from, {
        text:
          `*⎯꯭𓆩𐏓꯭⤹ ${title}*\n` +
          `${user ? `@${user.split('@')[0]}\n` : ''}` +
          `\`𝆺𝅥🤌 ꯭${message}🤤٭ ꯭🫰𝆺𝅥\``,
        mentions: user ? [user] : []
      }, { quoted: msg });
    };

    try {
      const action = (commandName || 'ban').toLowerCase();

      // Get mentioned or replied user
      const content =
        msg.message?.extendedTextMessage ||
        msg.message?.imageMessage ||
        msg.message?.videoMessage ||
        msg.message?.ephemeralMessage?.message?.extendedTextMessage ||
        {};

      const ctx = content.contextInfo || {};

      const target =
        ctx.mentionedJid?.[0] ||
        ctx.participant ||
        null;

      // BAN LIST
      if (action === 'banlist') {
        const list = groupBan.getGroupBans(from);

        if (!list.length) {
          return sendDesign(
            'ᴜꜱᴇʀ ʙᴀɴ ʟɪꜱᴛ',
            null,
            'এই গ্রুপে কোনো Ban করা সদস্য নেই'
          );
        }

        let text =
          `*⎯꯭𓆩𐏓꯭⤹ ᴜꜱᴇʀ ʙᴀɴ ʟɪꜱᴛ*\n\n`;

        const mentions = [];

        list.forEach((user, index) => {
          const id = user.ids?.[0];

          if (id) {
            text += `${index + 1}. @${id.split('@')[0]}\n`;
            mentions.push(id);
          } else {
            text += `${index + 1}. Unknown User\n`;
          }
        });

        text +=
          `\n\`𝆺𝅥🤌 ꯭এই গ্রুপের Ban তালিকা🤤٭ ꯭🫰𝆺𝅥\``;

        return sock.sendMessage(from, {
          text,
          mentions
        }, { quoted: msg });
      }

      // TARGET CHECK
      if (!target) {
        return sendDesign(
          'ᴜꜱᴇʀ ʙᴀɴ',
          null,
          action === 'unban'
            ? 'যাকে Unban করতে চান তাকে Mention অথবা Reply করুন'
            : 'যাকে Ban করতে চান তাকে Mention অথবা Reply করুন'
        );
      }

      // Find participant
      const participant = findParticipant
        ? findParticipant(
            groupMetadata?.participants || [],
            target
          )
        : groupMetadata?.participants?.find(
            p => p.id === target || p.lid === target
          );

      const ids = [...new Set([
        target,
        participant?.id,
        participant?.lid,
        participant?.userJid
      ].filter(Boolean))];

      // UNBAN
      if (action === 'unban') {
        const removed = groupBan.removeBan(from, ids);

        if (!removed) {
          return sendDesign(
            'ᴜꜱᴇʀ ᴜɴʙᴀɴ ꜰᴀɪʟᴇᴅ',
            target,
            'এই সদস্য Ban তালিকায় নেই'
          );
        }

        return sendDesign(
          'ᴜꜱᴇʀ ᴜɴʙᴀɴ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟʟ',
          target,
          'এখন থেকে আপনি আবার এই গ্রুপে মেসেজ করতে পারবেন'
        );
      }

      // ADMIN PROTECTION
      if (
        participant?.admin === 'admin' ||
        participant?.admin === 'superadmin'
      ) {
        return sendDesign(
          'ᴜꜱᴇʀ ʙᴀɴ ꜰᴀɪʟᴇᴅ',
          target,
          'গ্রুপ Admin-কে Ban করা যাবে না'
        );
      }

      // BOT PROTECTION
      const botIds = [
        sock.user?.id,
        sock.user?.lid
      ].filter(Boolean);

      if (
        findParticipant &&
        findParticipant(
          [participant].filter(Boolean),
          botIds
        )
      ) {
        return sendDesign(
          'ᴜꜱᴇʀ ʙᴀɴ ꜰᴀɪʟᴇᴅ',
          target,
          'Bot-কে Ban করা যাবে না'
        );
      }

      // ADD BAN
      const result = groupBan.addBan(
        from,
        ids,
        participant?.notify || ''
      );

      if (!result.success) {
        return sendDesign(
          'ᴜꜱᴇʀ ʙᴀɴ ꜰᴀɪʟᴇᴅ',
          target,
          result.reason === 'already'
            ? 'এই সদস্যকে আগেই Ban করা হয়েছে'
            : 'Ban সংরক্ষণ করা যায়নি'
        );
      }

      // =========================================
      // BAN SUCCESS - YOUR EXACT DESIGN
      // =========================================
      return sock.sendMessage(from, {
        text:
          `*⎯꯭𓆩𐏓꯭⤹ ᴜꜱᴇʀ ʙᴀɴ ꜱᴜᴄᴄᴇꜱꜰᴜʟʟ*\n` +
          `@${target.split('@')[0]}\n` +
          '`𝆺𝅥🤌 ꯭এখন থেকে আপনি এই গুরুপে মেসেজ করতে পারবেন না🤤٭ ꯭🫰𝆺𝅥`',
        mentions: [target]
      }, { quoted: msg });

    } catch (error) {
      console.error('[Ban Command Error]', error);

      return sendDesign(
        'ᴜꜱᴇʀ ʙᴀɴ ᴇʀʀᴏʀ',
        null,
        'Command চালাতে সমস্যা হয়েছে'
      );
    }
  }
};
