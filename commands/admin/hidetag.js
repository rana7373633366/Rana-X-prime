
/**
 * HideTag Command
 * Silently tag all group members without listing them
 * Supports text, images, videos, and stickers
 */

const { downloadMediaMessage } = require('@whiskeysockets/baileys');

module.exports = {
  name: 'hidetag',
  aliases: ['tag'],
  description: 'Silently tag all members in the group',
  usage: '.tag <message> (or reply to media)',
  category: 'admin',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      const groupId = extra.from || msg.key.remoteJid;

      // Bot information
      const botNumber = sock.user.id.split(':')[0].split('@')[0];
      const botJid = `${botNumber}@s.whatsapp.net`;

      const contactName = '⎯͢^᪲𝐒ʜꫝʜɪɴ 𝐑ꫝɴꫝ𐙚';

      // Contact Card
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
          remoteJid: groupId,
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

      // Send message with Contact Card Preview
      const sendWithCard = async (content) => {
        return sock.sendMessage(groupId, {
          ...content,
          contextInfo: {
            ...(content.contextInfo || {}),
            stanzaId: quotedContact.key.id,
            participant: botJid,
            remoteJid: groupId,
            quotedMessage: quotedContact.message
          }
        });
      };

      // Get group members
      const groupMetadata = await sock.groupMetadata(groupId);
      const participants = groupMetadata.participants || [];

      const mentions = participants
        .map((p) => p.id || p.lid)
        .filter(Boolean);

      // Check if message is a reply to media
      const ctxInfo =
        msg.message?.extendedTextMessage?.contextInfo;

      let targetMessage = msg;

      if (ctxInfo?.quotedMessage) {
        targetMessage = {
          key: {
            remoteJid: groupId,
            id: ctxInfo.stanzaId,
            participant: ctxInfo.participant
          },
          message: ctxInfo.quotedMessage
        };
      }

      // Check media type
      const mediaMessage =
        targetMessage.message?.imageMessage ||
        targetMessage.message?.videoMessage ||
        targetMessage.message?.stickerMessage;

      if (mediaMessage) {
        // Download and resend media with mentions
        try {
          const mediaBuffer = await downloadMediaMessage(
            targetMessage,
            'buffer',
            {},
            {
              logger: undefined,
              reuploadRequest: sock.updateMediaMessage
            }
          );

          // Image
          if (targetMessage.message?.imageMessage) {
            const text =
              args.join(' ') ||
              targetMessage.message.imageMessage.caption ||
              '';

            await sendWithCard({
              image: mediaBuffer,
              caption: text,
              mentions
            });
          }

          // Video
          else if (targetMessage.message?.videoMessage) {
            const text =
              args.join(' ') ||
              targetMessage.message.videoMessage.caption ||
              '';

            await sendWithCard({
              video: mediaBuffer,
              caption: text,
              mentions
            });
          }

          // Sticker
          else if (targetMessage.message?.stickerMessage) {
            await sendWithCard({
              sticker: mediaBuffer,
              mentions
            });

            // Send text separately if provided
            const text = args.join(' ');

            if (text) {
              await sendWithCard({
                text,
                mentions
              });
            }
          }

        } catch (mediaError) {
          console.error(
            'Error downloading media for hidetag:',
            mediaError
          );

          // Fallback to text with mentions
          const text = args.join(' ') || ' ';

          await sendWithCard({
            text,
            mentions
          });
        }

      } else {
        // Reply to text message
        if (ctxInfo?.quotedMessage) {
          const quotedText =
            ctxInfo.quotedMessage.conversation ||
            ctxInfo.quotedMessage.extendedTextMessage?.text ||
            args.join(' ') ||
            ' ';

          await sendWithCard({
            text: quotedText,
            mentions
          });
        }

        // Plain text message
        else {
          const text = args.join(' ') || ' ';

          await sendWithCard({
            text,
            mentions
          });
        }
      }

    } catch (error) {
      console.error('HideTag command error:', error);
      await extra.reply('❌ Failed to tag members.');
    }
  }
};
