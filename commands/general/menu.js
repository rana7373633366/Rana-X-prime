
/**
 * Menu Command
 * Two Step Menu System
 * Header → Full Menu Button → All Commands
 * CommonJS Baileys Version
 */

const os = require('os');
const { Jimp, JimpMime } = require('jimp');
const config = require('../../config');
const { loadCommands } = require('../../utils/commandLoader');

let sharp;

try {
  sharp = require('sharp');
} catch (e) {
  sharp = null;
}

// ==============================
// MENU SETTINGS
// ==============================

const BOT_NAME = '𝐗-𝐒ʜꫝʜɪɴ-𝐁ᴏᴛ🫶❤️‍🩹';

const BOT_PIC_URL =
  'https://i.ibb.co.com/23hFyWLh/file-00000000fcf48211b0fc9e44ba3ea555-1.webp';




const FOOTER =
  '*Made with love by X-𝐒ʜꫝʜɪɴ♡𝐑ꫝɴꫝ♡😩🫶*';

const readMore = '\u200E'.repeat(4001);

// ==============================
// RUNTIME
// ==============================

function runtime(secs) {
  const pad = s => String(s).padStart(2, '0');

  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);

  return `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
}

// ==============================
// RAM
// ==============================

function getRAM() {
  const used = (
    (os.totalmem() - os.freemem()) / 1073741824
  ).toFixed(2);

  const total = (
    os.totalmem() / 1073741824
  ).toFixed(2);

  return `${used} / ${total} GB`;
}

// ==============================
// THUMBNAIL
// ==============================

async function getThumbnail() {
  try {
    const response = await fetch(BOT_PIC_URL);

    if (!response.ok) {
      throw new Error(`Image HTTP ${response.status}`);
    }

    const buffer = Buffer.from(
      await response.arrayBuffer()
    );

    if (sharp) {
      return await sharp(buffer)
        .resize(300, 300, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toBuffer();
    }

    const image = await Jimp.read(buffer);

    image.cover({
      w: 300,
      h: 300
    });

    return await image.getBuffer(JimpMime.jpeg, {
      quality: 80
    });

  } catch (error) {
    console.error('Thumbnail error:', error.message);
    return Buffer.alloc(0);
  }
}

// ==============================
// GROUP COMMANDS
// ==============================

function getGroupedCommands(extra) {
  const commands = loadCommands();
  const categories = {};

  commands.forEach((cmd, name) => {
    if (!cmd || cmd.name !== name) return;

    const category = (
      cmd.category || 'other'
    ).toLowerCase();

    if (!categories[category]) {
      categories[category] = [];
    }

    categories[category].push(cmd);
  });

  return categories;
}

// ==============================
// CATEGORY TITLES
// ==============================

const categoryTitles = {
  general: 'ɢᴇɴᴇʀᴀʟ',
  ai: 'ᴀɪ',
  group: 'ɢʀᴏᴜᴘ',
  admin: 'ᴀᴅᴍɪɴ',
  owner: 'ᴏᴡɴᴇʀ',
  media: 'ᴍᴇᴅɪᴀ',
  fun: 'ғᴜɴ',
  economy: 'ᴇᴄᴏɴᴏᴍʏ',
  utility: 'ᴜᴛɪʟɪᴛʏ',
  anime: 'ᴀɴɪᴍᴇ',
  textmaker: 'ᴛᴇxᴛᴍᴀᴋᴇʀ'
};

// ==============================
// HEADER
// ==============================

function getMenuHeader(extra, commands) {
  const prefix = config.prefix || '.';

  const ownerNames = Array.isArray(config.ownerName)
    ? config.ownerName
    : [config.ownerName];

  const displayOwner = ownerNames[0] || 'Bot Owner';

  const userName =
    extra.pushName ||
    extra.sender?.split('@')[0] ||
    'User';

  const time = new Date().toLocaleTimeString(
    'en-GB',
    {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }
  );

  return `
*╭══ ${BOT_NAME}*
*┃🌸 ʀᴜɴ     :* ${runtime(process.uptime())}
*┃🫀 ᴍᴏᴅᴇ    :* PUBLIC ❤️‍🩹
*┃👀 ᴘʀᴇғɪx  :* ${prefix}
*┃🔖 ʀᴀᴍ     :* ${getRAM()}
*┃🌨️ ᴛɪᴍᴇ    :* ${time}
*┃🫂 ᴜsᴇʀ    :* ${userName}
*┃👑 ᴏᴡɴᴇʀ   :* ${displayOwner}
*┃📊 ᴄᴏᴍᴍᴀɴᴅs:* ${commands.size}
*╰════════════⊷*
*⎯꯭𓆩𐏓꯭⤹🥹💗 WELCOME TO ${BOT_NAME} ⤹𓆪*
`;
}

// ==============================
// FULL MENU
// ==============================

function getFullMenu(extra, categories) {
  const prefix = config.prefix || '.';

  const orderedCats = Object.keys(categories).sort();

  let menuText = `
*╭══ ${BOT_NAME}*
*┃📜 FULL COMMAND MENU*
*┃👀 PREFIX :* ${prefix}
*╰════════════⊷*
`;

  menuText += readMore;

  for (const category of orderedCats) {

    let list = categories[category];

    if (category === 'economy') {
      list = list.filter(
        cmd => !cmd.ownerOnly || extra.isOwner
      );
    }

    if (!list.length) continue;

    const title =
      categoryTitles[category] ||
      category.toUpperCase();

    menuText += `
*╭-•🫀 Ξ ⤹• ${title} ᴄᴏᴍᴍᴀɴᴅs𓂃ꜛ⸙*
`;

    list.forEach(cmd => {
      menuText += `*┋  ➠ ${prefix}${cmd.name}*\n`;
    });

    menuText +=
      `*╰─────────────────♡︎*\n\n`;
  }

  menuText += `
*━━━━━━━━━━━━━━━━━━*
*💖 ${BOT_NAME}*


`;

  return menuText;
}

// ==============================
// SEND MENU MESSAGE
// ==============================

async function sendMenu(sock, msg, extra, menuText, thumbnail, full = false) {

  const prefix = config.prefix || '.';

  await sock.relayMessage(
    extra.from,
    {
      buttonsMessage: {
        buttons: full
          ? [
              {
                buttonId: `${prefix}menu`,
                buttonText: {
                  displayText: '🏠 Main Menu'
                },
                type: 1
              }
            ]
          : [
              {
                buttonId: `${prefix}ping`,
                buttonText: {
                  displayText: '💖 Ping'
                },
                type: 1
              },
              {
                buttonId: `${prefix}menu full`,
                buttonText: {
                  displayText: '📜 Full Menu'
                },
                type: 1
              }
            ],

        contentText: menuText,

        footerText: FOOTER,

        contextInfo: {
          mentionedJid: [extra.sender],
          forwardingScore: 1,
          isForwarded: true
        },

        headerType: 6,

        locationMessage: {
          degreesLatitude: 0,
          degreesLongitude: 0,
          name: `${BOT_NAME} • 🟢 Online`,
          address: full
            ? 'All Commands Available'
            : `Type ${prefix}menu full for all commands`,
          jpegThumbnail: thumbnail
        },

        viewOnce: true
      }
    },
    {
      additionalNodes: [
        {
          tag: 'biz',
          attrs: {},
          content: [
            {
              tag: 'interactive',
              attrs: {
                type: 'native_flow',
                v: '1'
              },
              content: [
                {
                  tag: 'native_flow',
                  attrs: {
                    v: '9',
                    name: 'mixed'
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  );
}

// ==============================
// MENU COMMAND
// ==============================

module.exports = {

  name: 'menu',
  aliases: ['help', 'commands'],

  category: 'general',

  description: 'Show bot menu',

  usage: '.menu',

  async execute(sock, msg, args, extra) {

    try {

      // REACTION
      await sock.sendMessage(extra.from, {
        react: {
          text: '📜',
          key: msg.key
        }
      });

      // LOADING
      await sock.sendMessage(
        extra.from,
        {
          text: '.⋆⏤͟͟͞͞❤️‍🩹𐙚𝐋ᴏꫝᴅɪɴɢ...⤹• 𓂃ꜛ⸙'
        },
        {
          quoted: msg
        }
      );

      // COMMAND DATA
      const commands = loadCommands();
      const categories = getGroupedCommands(extra);

      // THUMBNAIL
      const thumbnail = await getThumbnail();

      // CHECK FULL MENU
      const isFullMenu =
        String(args[0] || '').toLowerCase() === 'full';

      // ==============================
      // FULL MENU
      // ==============================

      if (isFullMenu) {

        const fullMenuText = getFullMenu(
          extra,
          categories
        );

        await sendMenu(
          sock,
          msg,
          extra,
          fullMenuText,
          thumbnail,
          true
        );

        return;
      }

      // ==============================
      // FIRST MENU HEADER
      // ==============================

      const headerText = getMenuHeader(
        extra,
        commands
      );

      await sendMenu(
        sock,
        msg,
        extra,
        headerText,
        thumbnail,
        false
      );

    } catch (error) {

      console.error('menu.js error:', error);

      await extra.reply(
        `❌ Menu Error: ${error.message}`
      );
    }
  }
};
