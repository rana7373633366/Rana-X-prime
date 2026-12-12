
/**
 * KNIGHT BOT MINI
 * Human Chat AI - Nayan API
 * Bangla + Banglish + English
 * CommonJS / Baileys
 */

const axios = require('axios');
const config = require('../../config');
const database = require('../../database');

// ================= CONFIG =================

const API_CONFIG_URL =
  'https://raw.githubusercontent.com/MOHAMMAD-NAYAN-OFFICIAL/Nayan/main/api.json';

const MAX_MESSAGES = 10;

const chatMemory = new Map();

let cachedApiBase = null;
let apiCacheTime = 0;
let apiRequest = null;

// ================= GREETINGS =================

const DIRECT_REPLIES = [
  '💫 ⎯͢✧ আহা, আমাকে ডাকছো কেন? 😇',
  '🌸 ⎯͢✧ কী গো, বলো শুনছি! 🐱',
  '😡 ⎯͢✧ বার বার আমাকে ডাকছো কেনো হুম? 😂',
  '🕌 ⎯͢✧ আসসালামু আলাইকুম, বলেন আপনার জন্য কী করতে পারি! 🌸',
  '👑 ⎯͢✧ আমি কিন্তু VIP বট বুঝছেন! 😎',
  '🍛 ⎯͢✧ ডাকলেন আসলাম... এখন কী খবর? 🤭',
  '💫 ⎯͢✧ বস শাহিন রানার বট হাজির! 🐱',
  '🌷 ⎯͢✧ এতো ডাকলে কিন্তু অভিমান করবো! 😒',
  '⚡ ⎯͢✧ বস শাহিন রানার পাওয়ারফুল বট উপস্থিত! 😎',
  '🤖 ⎯͢✧ আমি অনলাইনে আছি, বলেন কী করতে হবে!',
  '😌 ⎯͢✧ আহা, আবার আমাকে মনে পড়ছে নাকি?',
  '🔥 ⎯͢✧ X-Shahin Bot always ready! 🌷',
  '🥳 ⎯͢✧ হ্যাঁ বলো, কী নিয়ে গল্প করবো?',
  '🐱 ⎯͢✧ তোমার ডাকে হাজির হয়ে গেলাম!'
];

function getDirectReply() {
  return DIRECT_REPLIES[
    Math.floor(Math.random() * DIRECT_REPLIES.length)
  ];
}

// ================= API CONFIG =================

async function getApiBase() {
  // Cache API URL for 5 minutes
  if (
    cachedApiBase &&
    Date.now() - apiCacheTime < 5 * 60 * 1000
  ) {
    return cachedApiBase;
  }

  if (apiRequest) {
    return apiRequest;
  }

  apiRequest = (async () => {
    const response = await axios.get(API_CONFIG_URL, {
      timeout: 20000
    });

    const api = response.data?.api;

    if (!api || typeof api !== 'string') {
      throw new Error('API URL not found in api.json');
    }

    cachedApiBase = api.replace(/\/+$/, '');
    apiCacheTime = Date.now();

    return cachedApiBase;
  })();

  try {
    return await apiRequest;
  } finally {
    apiRequest = null;
  }
}

// ================= HELPERS =================

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripBotMention(text, sock) {
  let cleaned = String(text || '');

  const botName = config.botName;

  if (botName) {
    cleaned = cleaned.replace(
      new RegExp(`@${escapeRegex(botName)}`, 'gi'),
      ''
    );
  }

  const botNumber = sock?.user?.id
    ?.split(':')[0]
    ?.split('@')[0];

  if (botNumber) {
    cleaned = cleaned.replace(
      new RegExp(`@\\+?${escapeRegex(botNumber)}`, 'g'),
      ''
    );
  }

  return cleaned
    .replace(/@\+?\d{10,15}/g, '')
    .replace(/[\u200B-\u200D\uFEFF\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[!?.,،।]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isBotCalling(text) {
  return [
    'বট',
    'হেই বট',
    'হ্যালো বট',
    'ওই বট',
    'এই বট',
    'bot',
    'hey bot',
    'hello bot',
    'hi bot',
    'oi bot',
    'hey chatbot'
  ].includes(normalizeText(text));
}

function getMemoryKey(chatId, senderId) {
  return `${chatId}:${senderId}`;
}

function getHistory(chatId, senderId) {
  const key = getMemoryKey(chatId, senderId);

  if (!chatMemory.has(key)) {
    chatMemory.set(key, []);
  }

  return chatMemory.get(key);
}

// ================= TYPING =================

function getTypingDelay(count) {
  return Math.min(Math.max(500, count * 35), 4000);
}

async function showTyping(sock, chatId, ms = 1200) {
  try {
    await sock.sendPresenceUpdate('composing', chatId);

    await new Promise(resolve => setTimeout(resolve, ms));

    await sock.sendPresenceUpdate('paused', chatId);
  } catch (error) {
    console.error('[chatbot] Typing Error:', error.message);
  }
}

// ================= AI API =================

async function askAI(message, senderId) {
  const apiBase = await getApiBase();

  // Use the same sender number to continue API conversation
  const number = String(senderId || 'unknown')
    .split(':')[0]
    .split('@')[0];

  const response = await axios.get(
    `${apiBase}/sim`,
    {
      params: {
        type: 'ask',
        ask: message,
        number
      },
      timeout: 45000
    }
  );

  const data = response.data;

  const answer =
    data?.data?.msg ||
    data?.data?.message ||
    data?.msg ||
    data?.message ||
    data?.response ||
    data?.reply;

  if (!answer || typeof answer !== 'string') {
    console.error(
      '[chatbot] Invalid API Response:',
      JSON.stringify(data, null, 2)
    );

    throw new Error('Invalid AI API response');
  }

  return answer.trim();
}

// ================= MAIN CHAT =================

async function handleChat(sock, msg, text, senderId) {
  const chatId = msg.key.remoteJid;

  const cleanedMessage = stripBotMention(text, sock);

  // Direct bot call
  if (!cleanedMessage || isBotCalling(cleanedMessage)) {
    const reply = getDirectReply();

    await showTyping(
      sock,
      chatId,
      getTypingDelay(reply.length)
    );

    return sock.sendMessage(
      chatId,
      { text: reply },
      { quoted: msg }
    );
  }

  const history = getHistory(chatId, senderId);

  try {
    await sock.sendPresenceUpdate('composing', chatId);

    // Ask AI API
    const response = await askAI(
      cleanedMessage,
      senderId
    );

    // Save local history
    history.push({
      role: 'User',
      text: cleanedMessage
    });

    history.push({
      role: 'Bot',
      text: response
    });

    while (history.length > MAX_MESSAGES * 2) {
      history.shift();
    }

    await showTyping(
      sock,
      chatId,
      getTypingDelay(response.length)
    );

    return await sock.sendMessage(
      chatId,
      { text: response },
      { quoted: msg }
    );

  } catch (error) {
    console.error('\n========== KNIGHT CHATBOT ERROR ==========');
    console.error('Message:', error.message);
    console.error('Status:', error.response?.status);
    console.error(
      'API Response:',
      JSON.stringify(error.response?.data, null, 2)
    );
    console.error('Code:', error.code);
    console.error('===========================================\n');

    return sock.sendMessage(
      chatId,
      {
        text:
          '❌ ⎯͢✧ বটের সাথে কথা বলতে সমস্যা হচ্ছে ꫝᥫ᭡ 🐱\n\nএকটু পরে আবার চেষ্টা করো!'
      },
      { quoted: msg }
    );
  }
}

// ================= COMMAND =================

module.exports = {
  name: 'chatbot',
  aliases: ['cb'],
  category: 'admin',

  description: 'Nayan Human Chat AI',

  usage: '.chatbot on/off',

  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  handleChat,

  async execute(sock, msg, args, extra) {
    const match = (args[0] || '')
      .toLowerCase()
      .trim();

    const chatId = extra.from;

    if (!match) {
      const enabled =
        database.getGroupSettings(chatId).chatbot;

      await showTyping(sock, chatId);

      return extra.reply(
        `💞 HUMAN CHATBOT SETUP 💞\n\n` +
        `Status: ${enabled ? '✅ ON' : '❌ OFF'}\n\n` +
        `• .chatbot on — Enable\n` +
        `• .chatbot off — Disable\n\n` +
        `Mention or Reply to the bot to chat! 🥰`
      );
    }

    if (!extra.isAdmin && !extra.isOwner) {
      return extra.reply(config.messages.adminOnly);
    }

    if (match === 'on') {
      if (database.getGroupSettings(chatId).chatbot) {
        return extra.reply('💗 Chatbot already enabled!');
      }

      database.updateGroupSettings(chatId, {
        chatbot: true
      });

      return extra.reply(
        '💞 Human Chatbot Enabled!\n\nএখন আমাকে Mention অথবা Reply করে গল্প করতে পারবে! 🥰'
      );
    }

    if (match === 'off') {
      if (!database.getGroupSettings(chatId).chatbot) {
        return extra.reply('💗 Chatbot already disabled!');
      }

      database.updateGroupSettings(chatId, {
        chatbot: false
      });

      return extra.reply('Chatbot Disabled! ❤️');
    }

    return extra.reply(
      'Invalid command!\n\nUse .chatbot on or .chatbot off'
    );
  }
};
