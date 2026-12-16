/**
 * Message Handler - Processes incoming messages and executes commands
 */

const config = require('./config');
const database = require('./database');
const { loadCommands } = require('./utils/commandLoader');
const { addMessage } = require('./utils/groupstats');
const { tryAutoLevelUp, formatLevelUpMessage, linkJids } = require('./utils/economy');
const { jidDecode, jidEncode } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const chatbotCmd = require('./commands/admin/chatbot');
const { containsBadWord } = require('./utils/badwords');
const { writeExifImg } = require('./utils/exif');
const { msgHasLink } = require('./utils/linkDetect');
const APIs = require('./utils/api');
const { resolveJoinLeaveTarget, toMention } = require('./utils/funHelpers');
const { rememberFromMessage, rememberContact } = require('./utils/nameCache');
const groupStatusTracker = require('./utils/groupStatusTracker');
const groupBan = require('./utils/groupBan');
const islamicQuote = require('./commands/utility/islamicquote');

// Group metadata cache to prevent rate limiting
const groupMetadataCache = new Map();
// ================= MOOD CONTACT CARD =================

async function sendMoodWithCard(sock, from, moodText) {
    const axios = require('axios');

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
    } catch (e) {}

    return sock.sendMessage(from, {
        text: moodText,
        contextInfo: {
            stanzaId: `MOOD-${Date.now()}`,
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
}

// ================= AUTO MOOD =================

// Auto Mood message counter
const autoMoodCounters = new Map();

    const AUTO_MOOD_MESSAGES = [
  // ===== তোমার দেওয়া পুরোনো মেসেজ =====

  "ঝাং 🫵থুমালে য়ামি রাইতে পালুপাসি উম্মম্মাহ-🌺🤤💦",
  "চুনা ও চুনা আমার বস রানা এর হবু বউ রে কেও দেকছো খুজে পাচ্ছি না😪🤧😭",
  "স্বপ্ন তোমারে নিয়ে দেখতে চাই তুমি যদি আমার হয়ে থেকে যাও-💝🌺🌻",
  "জান হাঙ্গা করবা-🙊😝🌻",
  "জান মেয়ে হলে চিপায় আসো বস রানার থেকে অনেক ভালোবাসা শিখছি তোমার জন্য-🙊🙈😽",
  "ইসস এতো ডাকো কেনো লজ্জা লাগে তো-🙈🖤🌼",
  "আমার বস রানার পক্ষ থেকে তোমারে এতো এতো ভালোবাসা-🥰😽🫶 আমার বস শাহীন রানা ইসলামে'র জন্য দোয়া করবেন-💝💚🌺🌻",
  "- ভালোবাসা নামক আব্লামি করতে মন চাইলে আমার বস রানা এর ইনবক্স চলে যাও-🙊🥱",
  "আমার জান তুমি শুধু আমার আমি তোমারে ৩৬৫ দিন ভালোবাসি-💝🌺😽",
  "কিরে প্রেম করবি তাহলে বস রানার ইনবক্সে গুতা দে 😘🤌",
  "জান আমার বস রানা কে বিয়ে করবা-🙊😘🥳",
  "-আন্টি-🙆-আপনার মেয়ে-👰‍♀️-রাতে আমারে মজার গল্প শোনাতে বলে🫣😂",
  "oii-🥺🥹-এক🥄 চামচ ভালোবাসা দিবা-🤏🏻🙂",
  "-আপনার সুন্দরী বান্ধুবীকে ফিতরা হিসেবে আমার বস রানা কে দান করেন-🥱🐰🍒",
  "-ও মিম ও মিম-😇-তুমি কেন চুরি করলা সাদিয়ার ফর্সা হওয়ার ক্রীম-🌚🤧",
  "-অনুমতি দিলাম-𝙋𝙧𝙤𝙥𝙤𝙨𝙚 কর বস রানা কে-🐸😾🔪",
  "-𝙂𝙖𝙮𝙚𝙨-🤗-যৌবনের কসম দিয়ে আমারে 𝐁𝐥𝐚𝐜𝐤𝐦𝐚𝐢𝐥 করা হচ্ছে-🥲🤦‍♂️🤧",
  "-𝗢𝗶𝗶 আন্টি-🙆‍♂️-তোমার মেয়ে চোখ মারে-🥺🥴🐸",
  "তাকাই আছো কেন চুমু দিবা-🙄🐸😘",
  "আজকে প্রপোজ করে দেখো রাজি হইয়া যামু-😌🤗😇",
  "-আমার গল্পে তোমার নানি সেরা-🙊🙆‍♂️🤗",
  "কি বেপার আপনি শ্বশুর বাড়িতে যাচ্ছেন না কেন-🤔🥱🌻",
  "দিনশেষে পরের 𝐁𝐎𝐖 সুন্দর-☹️🤧",
  "-তাবিজ কইরা হইলেও ফ্রেম এক্কান করমুই তাতে যা হই হোক-🤧🥱🌻",
  "-ছোটবেলা ভাবতাম বিয়ে করলে অটোমেটিক বাচ্চা হয়-🥱-ওমা এখন দেখি কাহিনী অন্যরকম-😦🙂🌻",
  "প্রেম করতে চাইলে বস রানার ইনবক্সে চলে যা",
  "-আজ একটা বিন নেই বলে ফেসবুকের নাগিন-🤧-গুলোরে আমার বস রানা ধরতে পারছে না-🐸🥲",
  "-চুমু থাকতে তোরা বিড়ি খাস কেন বুঝা আমারে-😑😒🐸⚒️",
  "—যে ছেড়ে গেছে-😔-তাকে ভুলে যাও-🙂-আমার বস রানা এর সাথে প্রেম করে তাকে দেখিয়ে দাও-🙈🐸🤗",
  "—হাজারো লুচ্চা লুচ্চির ভিরে-🙊আমার বস রানা এক নিস্পাপ ভালো মানুষ-🥱🤗🙆‍♂️",
  "-রূপের অহংকার করো না-🙂❤️চকচকে সূর্যটাও দিনশেষে অন্ধকারে পরিণত হয়-🤗💜",
  "সুন্দর মাইয়া মানেই-🥱আমার বস রানার বউ-😽🫶আর বাকি গুলো আমার বেয়াইন-🙈🐸🤗",
  "এত অহংকার করে লাভ নেই-🌸মৃত্যুটা নিশ্চিত শুধু সময়টা অ'নিশ্চিত-🖤🙂",
  "-দিন দিন কিছু মানুষের কাছে অপ্রিয় হয়ে যাইতেছি-🙂😿🌸",
  "ভালোবাসার নামক আবলামি করতে চাইলে বস রানার ইনবক্সে গুতা দিন🤣😼",
  "মেয়ে হলে বস রানার ইনবক্সে চলে যা 🤭🤣",
  "হুদাই আমারে শয়তানে লারে-😝😑☹️",
  "-𝗜 𝗟𝗢𝗩𝗘 𝗬𝗢𝗨-😽-আহারে ভাবছো তোমারে প্রোপজ করছি-🥴-থাপ্পর দিয়া কিডনী লক করে দিব-😒-ভুল পড়া বের করে দিবো-🤭🐸",
  "-আমি একটা দুধের শিশু-😇-🫵𝗬𝗢𝗨🐸💦",
  "-কতদিন হয়ে গেলো বিছনায় মুতি না-😿-মিস ইউ নেংটা কাল-🥺🤧",
  "-বালিকা━👸-𝐃𝐨 𝐲𝐨𝐮-🫵-বিয়া-𝐦𝐞-😽-আমি তোমাকে-😻-ভালো বন্ধু হইতে সাহায্য করব-🙈🥱",
  "-এই আন্টির মেয়ে-🫢🙈-𝐔𝐦𝐦𝐦𝐦𝐦𝐦𝐦𝐦𝐦𝐦𝐦𝐡-😽🫶-এতো মিষ্টি কেন-🤔-সেই মিষ্টি-😋",
  "-ইস কেউ যদি বলতো-🙂-আমার শুধু তোমাকেই লাগবে-💜🌸",
  "-ওই বেডি তোমার বাসায় না আমার বস রানা মেয়ে দেখতে গেছিলো-🙃-নাস্তা আনারস আর দুধ দিছো-🙄🤦‍♂️-বইন কইলেই তো হয় বয়ফ্রেন্ড আছে-🥺🤦‍♂-আমার বস রানা কে জানে মারার কি দরকার-🙄🤧",
  "-একদিন সে ঠিকই ফিরে তাকাবে-😇-আর মুচকি হেসে বলবে ওর মতো আর কেউ ভালবাসেনি-🙂😅",
  "-হুদাই গ্রুপে আছি-🥺🐸-কেও ইনবক্সে নক দিয়ে বলে না জান তোমারে আমি অনেক ভালোবাসি-🥺🤧",
  "কি'রে গ্রুপে দেখি একটাও বেডি নাই-🤦‍🥱💦",
  "-দেশের সব কিছুই চুরি হচ্ছে-🙄-শুধু আমার বস রানা এর মনটা ছাড়া-🥴😑😏",
  "-🫵তোমারে প্রচুর ভাল্লাগে-😽-সময় মতো প্রপোজ করমু বুঝছো-🔨😼-ছিট খালি রাইখো- 🥱🐸🥵",
  "-আজ থেকে আর কাউকে পাত্তা দিমু না -!😏-কারণ আমি ফর্সা হওয়ার ক্রিম কিনছি -!🙂🐸",

  // ===== নতুন ১০০টি মেসেজ =====

  "এই যে শুনছেন-🫵 আপনার হাসিটা একটু ধার দিবেন-আমার মন খারাপটা ঠিক করবো-🥺🌸",
  "গ্রুপে এত নীরবতা কেন-সবাই কি একসাথে পরীক্ষার হলে বসে আছো-🤧📚",
  "ওই তুমি এত কিউট কেন-আমার ফোনের চার্জও লজ্জায় কমে যায়-🙈🔋",
  "একটা কথা বলি-রাগ করবেন না-আপনার মাথায় কি বুদ্ধি WiFi দিয়ে চলে-🐸😂",
  "আমারে কেউ পাত্তা দেয় না-তাই নিজের সাথেই প্রেম করার সিদ্ধান্ত নিলাম-🙂🤝",
  "এই গ্রুপে প্রেম কম-নাটক বেশি-আর অভিনেতা সবাই-🎭🤣",
  "কেউ কি আছো-একটু হাসি দিয়ে যাও-মনটা আজকে লো ব্যাটারি-🥺🔋",
  "তুমি অনলাইনে আসলেই আমার নোটিফিকেশনগুলো উৎসব করে-🙈📱",
  "এত ভাব নিলে হবে-তোমারে তো এখনো গুগল ম্যাপেও খুঁজে পাইনি-🐸🗺️",
  "আমার কপালে প্রেম নাই-শুধু মেসেজ Seen হওয়ার ভাগ্য আছে-🥲",
  "ওই বেডি-তুমি কি চাঁদ-নাকি আমার চোখের ভুল-🌙😂",
  "গ্রুপে যারা চুপচাপ থাকে-তারাই নাকি সবচেয়ে বড় কাহিনী-👀🤧",
  "এক কাপ চা আর একটুখানি শান্তি চাই-মানুষজন সব মাথা খারাপ করে দেয়-☕😩",
  "তোমারে দেখে মনে হয়-তুমি হাসির দোকানের মালিক-😹🌼",
  "কেউ আমারে বুঝে না-এমনকি আমার ফোনের অটোকারেক্টও না-😭📱",
  "এই যে মিষ্টি মানুষ-একটু হাসেন-আপনার হাসির জন্য WiFi ফ্রি-😽📶",
  "আমার জীবনটা সিনেমা হলে-আমি নিজেই কমেডি চরিত্র-🎬🤣",
  "প্রেমের বাজারে দাম বেশি-তাই আপাতত সিঙ্গেলই থাকি-🥱",
  "ওই গ্রুপের মানুষ-একটু আওয়াজ করো-নাকি সবাই ঘুমের দেশে-😴",
  "তোমার একটা রিপ্লাইয়ের জন্য-আমার আঙুল এখনো অপেক্ষায়-🥺📩",
  "বেশি সুন্দর হওয়ার দরকার নাই-আমার চোখ এমনিতেই দুর্বল-🙈",
  "কেউ কি আমাকে একটু আদর করে বলবে-ভাই আগে পড়াশোনা কর-📚😂",
  "আমি রাগ করলে ভয় পাবা না-কারণ রাগের পরেই ক্ষুধা লাগে-🍔😤",
  "এত চুপ কেন-তোমাদের কিবোর্ড কি ছুটিতে গেছে-⌨️🐸",
  "আমার মনটা আজকে পাখি-কিন্তু ডানা দুইটা ছুটিতে-🐦🥲",
  "এই গ্রুপে সবাই VIP-শুধু আমি ভুল করে ঢুকে পড়েছি-🤣",
  "তুমি কি জানো-তোমার হাসির জন্য আলাদা একটা Emoji দরকার-🥰",
  "আমারে কেউ মিস করে না-তাই নিজেই নিজেকে মিস করি-😭",
  "ওই তুমি-একটু কম কিউট হও-আমার আত্মবিশ্বাস কমে যায়-🙈",
  "জীবনে শান্তি চাই-আর গ্রুপে একটু ভালো WiFi চাই-🤧📶",
  "যে আমার মেসেজের রিপ্লাই দেয় না-তার ফোনে চার্জ ১% হোক-🔋😂",
  "আজকে মন ভালো-কারণ কোনো কারণ ছাড়াই ভালো-😌🌸",
  "তুমি অনলাইনে থাকো-আর আমি সাহস খুঁজতে থাকি-🥺",
  "গ্রুপের এডমিন কোথায়-একটু হাসির অনুমতি লাগবে-🤣",
  "আমার ভাগ্য এত খারাপ-লটারি কিনলেও দোকান বন্ধ থাকে-😭",
  "কেউ কি আছো-আমার বোরিং জীবনটা একটু রঙিন করবে-🎨",
  "তোমার নামটা সুন্দর-আর তোমার ভাবটা তার থেকেও সুন্দর-🐸",
  "আমি খুব ভালো মানুষ-শুধু মাঝে মাঝে প্রমাণ দিতে ভুলে যাই-😇",
  "এই গ্রুপে ঢুকলে মনে হয়-নাটকের নতুন সিজন শুরু হয়েছে-🎭",
  "একটু ভালোবাসা দিলে-সারাজীবন বিরক্ত করবো-😽",
  "যারা আমারে Ignore করে-তাদের জন্য আমার পক্ষ থেকে এক বালতি শুভেচ্ছা-🥱",
  "আজকে কারো সাথে ঝগড়া করবো না-কারণ আমার ঘুম পাচ্ছে-😴",
  "ওই সুন্দরী-তোমার হাসির শব্দ কি Bluetooth দিয়ে পাঠানো যায়-🙈",
  "আমার মনটা ভালো করার দায়িত্ব-আজকে তোমাদের সবার-🥹",
  "কেউ প্রেম করো আর না করো-গ্রুপে এসে হাজিরা দাও-😂",
  "আমার মেসেজ দেখে হাসলে-একটা রিপ্লাই দিতেই হবে-😼",
  "তোমার এত attitude কেন-তুমি কি WiFi এর পাসওয়ার্ড-🐸",
  "একটা কথা মনে রাখবা-হাসতে থাকো, কারণ রাগ করলে আরো কিউট লাগে-🌸",
  "আমি কারো পেছনে ঘুরি না-শুধু নোটিফিকেশনের পেছনে ঘুরি-📱",
  "এই যে ভাই-আপনার প্রেমের খবর কি Google News এ এসেছে-🤣",
  "একটু কথা বলো-নইলে আমি নিজের সাথেই তর্ক শুরু করবো-🤧",
  "আমার কপাল দেখে জ্যোতিষীও ছুটি নিয়েছে-😭",
  "তোমরা এত সুন্দর করে কথা বলো কীভাবে-আমার তো শব্দই হারিয়ে যায়-🙊",
  "ওই গ্রুপের রাজা-আজকে প্রজাদের একটু হাসাও-👑",
  "তোমার মেসেজ আসলে-মনটা এমন খুশি হয় যেন বেতন পেয়েছি-💸",
  "কেউ আমাকে বিরক্ত করো না-আমি নিজেই যথেষ্ট বিরক্ত-😌",
  "সিঙ্গেলদের জন্য আলাদা একটা জাতীয় দিবস হওয়া উচিত-🥲",
  "আমি মানুষ ভালো-শুধু আমার টাইমিংটা একটু খারাপ-😂",
  "তোমারে দেখে মনে হয়-তুমি হাসির Premium Version-😽",
  "একটু চুপ থাকি-দেখি কেউ খোঁজ নেয় কি না-🥺",
  "গ্রুপে এত সুন্দর মানুষ-আমার চোখেরও বিশ্রাম দরকার-🙈",
  "আজকে কারো মন খারাপ থাকলে-আমার কাছে পাঠাও, মজা করে ঠিক করে দেবো-🤣",
  "আমার ফোনের গ্যালারিতে ছবি কম-স্ক্রিনশট বেশি-😭",
  "কেউ কি জানো-মন ভালো করার দোকান কোথায়-🌼",
  "তোমার ভাব দেখে মনে হচ্ছে-তুমি নিজেরই Celebrity-🐸",
  "একটা হাসি দাও-না হলে Emoji দিয়ে কাজ চালাবো-😹",
  "আমি কিন্তু খুব শান্ত-শুধু আমার মাথার ভেতর মেলা বসে আছে-🎡",
  "ওই তুমি-আমার স্বপ্নে আসার আগে অনুমতি নিয়ে আসবা-😂",
  "যে আমাকে ভালোবাসবে-তাকে আগে আমার পাগলামি সহ্য করতে হবে-🤭",
  "আজকে সবাইকে ভালোবাসা দিলাম-কালকে আবার ঝগড়া করবো-🥰",
  "গ্রুপের সবাই কোথায়-নাকি সবাই একসাথে চার্জে বসে আছো-🔌",
  "তোমার নাম শুনলেই মনটা বলে-আবার কে এলো-🙈",
  "আমার জীবনটা একদম Simple-শুধু সমস্যাগুলো Advanced-🤧",
  "তুমি এত হাসো কেন-তোমার কি দুঃখের সাথে চুক্তি শেষ-😂",
  "কেউ আমাকে একটা ভালো খবর দাও-খারাপ খবরের স্টক শেষ-🥺",
  "এই যে চুপচাপ মানুষ-তোমার মনে কি গোপন সিনেমা চলে-👀",
  "আমি আজকে অনেক ব্যস্ত-নিজের অলসতাকে সামলাচ্ছি-😴",
  "তোমার সাথে কথা বললে-সময়টা কেমন জানি উধাও হয়ে যায়-🌸",
  "একটু পাত্তা দাও-আমি কিন্তু সহজে পাওয়া যায় না-🥱",
  "আমার হাসির পেছনে অনেক কাহিনী-তবে বেশিরভাগই ফালতু-🤣",
  "কেউ কি আমারে একটা সুন্দর ডাকনাম দিবা-যেটা শুনে রাগ না হয়-😹",
  "গ্রুপে আজকে প্রেমের বাতাস-আমার শুধু হাঁচি আসছে-🤧",
  "তুমি কি চা-কারণ তোমারে দেখলেই মনটা গরম হয়ে যায়-☕😂",
  "আমি কারো Crush না-আমি সবার মাথাব্যথা-🐸",
  "একটু ভালো ব্যবহার করো-আমি কিন্তু প্রশংসায় দুর্বল-🙈",
  "আজকে মন খারাপের ছুটি-সবাই হাসির কাজে যোগ দাও-😄",
  "তোমার একটা Hi-আমার সারাদিনের Mood ঠিক করে দিতে পারে-💝",
  "কেউ কি আছো-একটু গল্প করবো, ঘুম আসছে না-🌙",
  "আমার ভাগ্যে প্রেম নাই-তবে Meme আছে অনেক-🤣",
  "যে বেশি ভাব নেয়-তার জন্য আলাদা একটা চেয়ার রাখা উচিত-👑",
  "তোমরা সবাই ভালো থেকো-আর আমাকে একটু বিরক্ত করো-😽",
  "এই গ্রুপে আমি VIP না-তবুও Entry ফ্রি-😂",
  "একটু হাসো-জীবনটা এমনিতেই অনেক সিরিয়াস-🌻",
  "আজকে যার মন ভালো-সে অন্যদেরও একটু ভালো করে দাও-💚",
  "আমি কাউকে ভুলে যাই না-শুধু মাঝে মাঝে নাম মনে পড়ে না-🤧",
  "তোমার হাসি সুন্দর-তবে তোমার রাগের Emoji আরো সুন্দর-🙈",
  "গ্রুপে যারা ঘুমাচ্ছো-স্বপ্নে আমারে দেখে ভয় পাইও না-🤣",
  "শেষ কথা-সবাই ভালোবাসা নিও, আর দুষ্টুমি কম করো-😽🫶",

  // ===== নতুন ১০০টি GROUP FUNNY MESSAGES =====

  "ওই গ্রুপবাসী-হাজিরা দাও-নাকি সবাই বিয়ের দাওয়াতে গেছো-🤣🍗",
  "গ্রুপে এত চুপচাপ কেন-এখানে কি পরীক্ষার হল চলছে-🤫📚",
  "যারা Single আছো-হাত তোলো-একসাথে দুঃখ ভাগ করি-🥲🙋",
  "এই গ্রুপের মানুষগুলা WiFi এর মতো-দরকারের সময় Offline-😭📶",
  "ওই বেডি-তোমার হাসি দেখে আমার ফোনও Hang হয়ে গেছে-😂📱",
  "কেউ কি আছো-একটু ঝগড়া করবো-মনটা অনেক শান্ত হয়ে গেছে-🐸",
  "গ্রুপে নতুন প্রেম শুরু হয়েছে-পুরোনো প্রেমিকরা সাবধান-🤣💔",
  "আমার মেসেজের রিপ্লাই দাও-আমি কি দেয়ালে লিখতেছি নাকি-😒",
  "এখানে যারা বেশি ভাব নেয়-তাদের জন্য আলাদা মিউজিয়াম দরকার-🏛️😂",
  "একটা কথা বলি-তোমার মাথায় কি Google চলে-এত ভাবনা আসে কেমনে-🤔",
  "গ্রুপে সবাই সুন্দর-শুধু আমার নেটওয়ার্কটা অসুন্দর-😭",
  "আজকে কারো সাথে কথা বলবো না-শুধু সবার মেসেজ পড়বো-👀",
  "তুমি এত চুপ কেন-তোমার কিবোর্ড কি অভিমান করেছে-⌨️🥺",
  "আমার জীবনে প্রেম আসেনি-তবে Spam Message অনেক এসেছে-🤣",
  "এই গ্রুপে প্রেমের চেয়ে ঝগড়ার Chemistry বেশি-🧪🐸",
  "ওই ভাই-তোমার হাসি দেখে মনে হচ্ছে WiFi ফ্রি পেয়েছো-😂",
  "যে বেশি সুন্দর সে বেশি ভাব নেয়-আর আমি শুধু তাকিয়ে থাকি-🙈",
  "আমার ভাগ্য এত খারাপ-ঘুমালেও স্বপ্নে নেট শেষ হয়ে যায়-😭",
  "গ্রুপের সবাই ভালো-শুধু আমার মাথাটা একটু নষ্ট-😇",
  "কেউ আমাকে একটু গুরুত্ব দাও-আমি কিন্তু VIP হওয়ার স্বপ্ন দেখি-👑",
  "ওই বেডি-তুমি কি চাঁদ-নাকি রাতের বেলা অনলাইন থাকো-🌙",
  "গ্রুপে এত সুন্দর মানুষ-আমার চোখের জন্য সানগ্লাস লাগবে-😎",
  "আমি খুবই ভদ্র-শুধু আমার দুষ্টুমিটা একটু বেশি-😇🐸",
  "একটা রিপ্লাইয়ের আশায় বসে আছি-এদিকে মশাও বিরক্ত করছে-🦟",
  "যারা Seen করে রিপ্লাই দেয় না-তাদের জন্য আলাদা আইন চাই-⚖️",
  "আমার মনটা আজকে ভালো-কারণ কেউ এখনো বকা দেয়নি-😂",
  "ওই গ্রুপের কিং-একটু হাসির ব্যবস্থা করেন-👑🤣",
  "তোমার নামটা সুন্দর-তবে তোমার ভাবটা একটু বেশি সুন্দর-😏",
  "সিঙ্গেল থাকা একটা শিল্প-আর আমি সেই শিল্পের মাস্টার-🥲",
  "এই গ্রুপে কেউ কি মানুষ-নাকি সবাই নাটকের চরিত্র-🎭",
  "একটু হাসো-ফ্রি তে দাঁত দেখানোর সুযোগ প্রতিদিন আসে না-😁",
  "আমার ফোনে চার্জ কম-তবুও মানুষের মেসেজের অপেক্ষা বেশি-🔋",
  "তুমি অনলাইনে আসলেই আমার মনটা Notification দেয়-💝",
  "আজকে প্রেম করবো না-শুধু অন্যদের প্রেম দেখে শিখবো-🤣",
  "আমার কপালে সুখ কম-তবে Meme অনেক-😂",
  "এই গ্রুপে সবাই ব্যস্ত-শুধু আমি অলসতার চাকরি করি-😴",
  "ওই তুমি-একটু কম হাসো-আমার হাসির প্রতিযোগিতা কঠিন হয়ে যাচ্ছে-😹",
  "কেউ কি আমারে এক কাপ চা খাওয়াবে-মনটা চায়ের জন্য কান্না করছে-☕",
  "গ্রুপে যারা ঘুমায়-তাদের স্বপ্নে Admin আসুক-🤣",
  "আমার সাথে কথা বললে সাবধান-একবার শুরু হলে থামতে পারবো না-🤭",
  "প্রেমের বাজারে দাম বেশি-তাই আপাতত বন্ধুত্ব কিনছি-😌",
  "কেউ কি জানো-হাসির দোকান কোথায়-আজকে একটু বেশি দরকার-😂",
  "তোমার ভাব দেখে মনে হচ্ছে-তুমি নিজের এলাকার সেলিব্রিটি-😎",
  "আমার মন খারাপ হলে-আমি ফ্রিজ খুলে তাকিয়ে থাকি-😭",
  "এই গ্রুপে সবাই পাগল-আমি শুধু প্রতিষ্ঠাতা সদস্য-🐸",
  "একটু পাত্তা দাও-আমারও অনুভূতি আছে-যদিও মাঝে মাঝে কাজ করে না-🥲",
  "যারা বেশি কথা বলে-তাদের জন্য মাইকের ব্যাটারি শেষ হোক-🤣",
  "আমার প্রেমের গল্প শুরু হওয়ার আগেই Internet Connection চলে যায়-📶",
  "ওই ভাই-তোমার হাসি কি কিস্তিতে পাওয়া যায়-😂",
  "আজকে কাউকে বিরক্ত করবো না-শুধু একটু বেশি মেসেজ দিবো-🤭",
  "গ্রুপে এত সুন্দর সুন্দর নাম-আমার নামটা দেখে নিজেরই দুঃখ লাগে-😭",
  "তুমি কি জানো-আমার ফোন তোমার মেসেজের জন্য অপেক্ষা করে-📱",
  "কেউ আমাকে একটা ভালো পরামর্শ দাও-আমি সেটা না মেনে চলবো-🤣",
  "আমার মাথায় অনেক বুদ্ধি-শুধু দরকারের সময় পাওয়া যায় না-🤧",
  "এই গ্রুপে প্রেম করলে আগে Admin এর অনুমতি লাগবে-😂",
  "একটা কথা মনে রেখো-আমাকে হাসালে তোমারও হাসি বন্ধ হবে না-😹",
  "যে আমাকে Ignore করে-তার জন্য শুভকামনা, দূর থেকে-🥱",
  "আমার জীবনটা সিনেমা-শুধু পরিচালক এখনো ছুটিতে-🎬",
  "ওই বেডি-তুমি এত সুন্দর কেন-আমার চোখে কি সমস্যা-🙈",
  "গ্রুপের সবাই কোথায়-নাকি একসাথে ঘুমের প্রতিযোগিতা চলছে-😴",
  "আমার একটা প্রেম দরকার-না হলে অন্তত ভালো একটা Meme দাও-😂",
  "কেউ কি আমারে একটু বুঝবে-আমি নিজেও নিজেকে বুঝি না-🤯",
  "তোমার একটা Hi-আমার পুরো দিনটা সুন্দর করতে পারে-🌸",
  "আমি কারো Crush না-আমি শুধু গ্রুপের Notification-🤣",
  "এই গ্রুপে ঢুকলেই মনে হয়-হাসির কারখানায় চাকরি পেয়েছি-🏭",
  "তোমার রাগটা সুন্দর-তবে রাগের সময় একটু দূরে থাকি-🐸",
  "আজকে সবাইকে ভালোবাসা দিলাম-কালকে আবার খোঁচা দিবো-🥰",
  "যারা চুপচাপ আছে-তাদের মনে নিশ্চয়ই বড় কোনো ষড়যন্ত্র-👀",
  "আমার ঘুমের সাথে প্রেম চলছে-মানুষের সাথে হচ্ছে না-😴",
  "ওই ভাই-তোমার কথা শুনে আমার Calculator ও হাসছে-🤣",
  "একটু কথা বলো-নইলে আমি নিজের সাথে Group Call দিবো-😂",
  "আমি খুব শান্ত মানুষ-শুধু আমার চিন্তাগুলো একটু দুষ্টু-😇",
  "এই গ্রুপে যারা প্রেম করে-তারা আমাদের মতো সিঙ্গেলদের সম্মান করো-🥲",
  "তোমার মেসেজের অপেক্ষায় থাকতে থাকতে-ফোনও ক্লান্ত হয়ে গেছে-📱",
  "কেউ কি আমাকে একটা সুন্দর Nickname দিবা-যেটা শুনে রাগ না হয়-😹",
  "আমার ভাগ্য দেখে মনে হয়-ভাগ্যও আমাকে Block করেছে-😭",
  "আজকে মন ভালো করার দায়িত্ব-গ্রুপের সব সদস্যের-😌",
  "ওই সুন্দর মানুষ-একটু হাসো-তোমার হাসির Fan Club খুলবো-🙈",
  "গ্রুপে এত নাটক-Netflix এরও লজ্জা লাগবে-🎬😂",
  "আমি কাউকে ভয় পাই না-শুধু আম্মুর ডাক শুনলে দৌড়াই-🏃",
  "যে বেশি ভাব নেয়-তার জন্য একটা আয়না পাঠানো দরকার-🪞",
  "একটু শান্তি চাই-আর চাই কেউ যেন বারবার মেনশন না করে-🤣",
  "আমার মনটা WiFi এর মতো-সবার সাথে Connect হয় না-📶",
  "কেউ কি আছো-আজকে একটু ফালতু গল্প করবো-🤭",
  "তুমি এত Online থাকো কেন-ফোনের সাথে কি আত্মীয়তা আছে-😂",
  "গ্রুপের সবাইকে সালাম-যারা ঘুমাচ্ছো তাদের স্বপ্নেও সালাম-😴",
  "আমার হাসি দেখে ভুল বুঝো না-ভেতরে আমি অনেক অলস-🤣",
  "প্রেম করতে গেলে সাহস লাগে-আর আমার সাহস এখনো Loading-⏳",
  "এই গ্রুপে আমি সবচেয়ে নিরীহ-প্রমাণ চাইলে পরে দিবো-😇",
  "যারা আমার মেসেজ পড়ে হাসো-তাদের জন্য এক বস্তা ভালোবাসা-💝",
  "আমার জীবনে সমস্যা অনেক-তবে হাসির অভাব নাই-😂",
  "ওই গ্রুপবাসী-একটু আওয়াজ করো-তোমাদের উপস্থিতি পরীক্ষা নিচ্ছি-📢",
  "আজকে কারো সাথে রাগ করবো না-কারণ রাগ করার Energy নাই-🥱",
  "একটা কথা-সুন্দর হওয়া অপরাধ না, কিন্তু ভাব নেওয়া অপরাধ-🐸",
  "তোমার সাথে কথা বললে-আমার সময় কোথায় যায় বুঝি না-🌸",
  "আমার ফোনের Gallery তে ছবি কম-আর অপ্রয়োজনীয় Screenshot বেশি-🤣",
  "সবাই ভালো থেকো-আর গ্রুপে মাঝে মাঝে একটু হাসাহাসি করো-💚"
];
const CACHE_TTL = 60000; // 1 minute cache

// Load all commands
const commands = loadCommands();

/**
 * KNIGHT BOT MINI
 * FULL UNICODE EMOJI AUTO REPLY
 * Group + Inbox | Always ON
 */

const emojiReplies = {
  love: [
    '❤️ অনেক ভালোবাসা রইলো!',
    '🥰 মনটা ভালো করে দিলে!',
    '💕 ভালোবাসা ছড়িয়ে পড়ুক!',
    '😍 বাহ! চমৎকার!'
  ],

  happy: [
    '😊 সবসময় হাসিখুশি থেকো!',
    '😂 হাসতে থাকো!',
    '🥳 আজকে আনন্দের দিন নাকি?',
    '😁 তোমার হাসি সুন্দর থাকুক!'
  ],

  sad: [
    '🥺 মন খারাপ করো না!',
    '😢 আশা করি সব ঠিক হয়ে যাবে।',
    '💔 মন ভালো রাখার চেষ্টা করো।',
    '😔 ভালো সময় আসবেই!'
  ],

  angry: [
    '😡 রাগ কমাও, শান্ত হও!',
    '😤 এত রাগ কেন?',
    '😅 ঠান্ডা মাথায় ভাবো!'
  ],

  thinking: [
    '🤔 কী ভাবছো?',
    '🧐 কোনো রহস্য আছে নাকি?',
    '🤨 ব্যাপারটা কী?'
  ],

  animals: [
    '🐼 কী সুন্দর!',
    '🐱 মিউ মিউ!',
    '🐶 ঘেউ ঘেউ!',
    '🦋 প্রকৃতির সৌন্দর্য!'
  ],

  food: [
    '🍕 খাবারের কথা মনে করিয়ে দিলে!',
    '😋 খেতে ইচ্ছে করছে!',
    '🍫 মিষ্টি কিছু খাওয়া হোক!'
  ],

  sports: [
    '⚽ খেলা হবে নাকি?',
    '🏆 জয়ের জন্য শুভকামনা!',
    '🏏 ক্রিকেট পছন্দ নাকি?'
  ],

  travel: [
    '✈️ ঘুরতে যাওয়ার প্ল্যান?',
    '🌍 পৃথিবীটা অনেক সুন্দর!',
    '🚗 কোথাও যাচ্ছো নাকি?'
  ],

  weather: [
    '🌈 দিনটা সুন্দর কাটুক!',
    '☀️ রোদ ঝলমলে দিন!',
    '🌧️ বৃষ্টি উপভোগ করো!'
  ],

  objects: [
    '💡 নতুন কোনো আইডিয়া?',
    '🎧 গান শুনছো বুঝি?',
    '📱 ফোন নিয়ে ব্যস্ত নাকি?'
  ],

  flags: [
    '🇧🇩 বাংলাদেশ! ❤️',
    '🌍 পৃথিবীর সব দেশের জন্য শুভকামনা!'
  ],

  symbols: [
    '✨ চমৎকার একটি চিহ্ন!',
    '💫 দারুণ!',
    '🔰 সুন্দর!'
  ],

  people: [
    '🙋 কী খবর?',
    '👏 বাহ! খুব ভালো!',
    '🤝 বন্ধুত্ব অটুট থাকুক!'
  ],

  default: [
    '😊 সুন্দর একটি ইমোজি!',
    '✨ বাহ! চমৎকার!',
    '🌸 তোমার জন্য শুভেচ্ছা!',
    '💫 ইমোজিটা ভালো লাগলো!',
    '❤️ অনেক ভালোবাসা!'
  ]
};

// Detect exactly one Unicode emoji grapheme
function getSingleEmoji(text) {
  if (!text || typeof text !== 'string') return null;

  const value = text.trim();

  if (typeof Intl.Segmenter !== 'function') {
    console.error('[Emoji] Intl.Segmenter is not supported.');
    return null;
  }

  const segmenter = new Intl.Segmenter('en', {
    granularity: 'grapheme'
  });

  const segments = [...segmenter.segment(value)];

  // Exactly one visible grapheme
  if (segments.length !== 1) return null;

  const emoji = segments[0].segment;

  // Supports pictographs, flags and keycap emoji
  const isEmoji =
    /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(emoji);

  return isEmoji ? emoji : null;
}

// Categorize common emojis; unknown emojis use default replies
function getEmojiCategory(emoji) {
  if (/❤️|♥|💕|💖|💗|💓|💞|💘|💝|😍|🥰|😘|💋|🫶|💌/u.test(emoji))
    return 'love';

  if (/😀|😃|😄|😁|😆|😅|😂|🤣|😊|🙂|🙃|😉|😎|🤩|🥳|😇|😋/u.test(emoji))
    return 'happy';

  if (/😢|😭|😞|😔|😟|😥|😪|🥺|☹|🙁|💔|😿/u.test(emoji))
    return 'sad';

  if (/😡|😠|🤬|😤|👿|💢/u.test(emoji))
    return 'angry';

  if (/🤔|🤨|🧐|🤷|😕|😐|🤯/u.test(emoji))
    return 'thinking';

  if (/🐱|🐶|🐼|🐻|🐰|🦊|🐸|🐵|🦁|🐯|🐮|🐷|🐔|🦋|🐝|🐢|🐬|🐳|🦄/u.test(emoji))
    return 'animals';

  if (/🍎|🍏|🍊|🍋|🍌|🍉|🍇|🍓|🍒|🥭|🍍|🍕|🍔|🍟|🌭|🍿|🍩|🍫|🍰|☕|🍜|🍱/u.test(emoji))
    return 'food';

  if (/⚽|🏀|🏈|⚾|🎾|🏐|🏏|🏆|🥇|🏅|🎮|🎯/u.test(emoji))
    return 'sports';

  if (/✈|🚗|🚕|🚙|🚌|🚆|🚄|🚢|🚲|🏝|🏖|🗺|🌍|🌎|🌏/u.test(emoji))
    return 'travel';

  if (/☀|🌤|⛅|🌥|☁|🌧|⛈|🌩|❄|☃|🌈|🌪|🌙|⭐|🌟/u.test(emoji))
    return 'weather';

  if (/📱|💻|⌚|📷|🎧|🎵|🎶|📚|📖|💡|🔑|🎁|💰|🔔|📦/u.test(emoji))
    return 'objects';

  if (/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(emoji) || /🏳|🏴/u.test(emoji))
    return 'flags';

  if (/🙋|👏|🤝|🧑|👨|👩|👶|👴|👵|💃|🕺|🧍|🧑‍/u.test(emoji))
    return 'people';

  if (/♻|⚠|✅|❌|⭕|❗|❓|🔰|➕|➖|➗|💯|🔱/u.test(emoji))
    return 'symbols';

  return 'default';
}

// Main handler
async function handleEmojiAutoReply(sock, msg, from, body) {
  if (msg.key?.fromMe) return false;

  const emoji = getSingleEmoji(body);
  if (!emoji) return false;

  const category = getEmojiCategory(emoji);
  const replies = emojiReplies[category] || emojiReplies.default;

  const reply = replies[
    Math.floor(Math.random() * replies.length)
  ];

  await sock.sendMessage(
    from,
    { text: reply },
    { quoted: msg }
  );

  return true;
}

const ANTIBADWORD_STICKER_PATH = path.join(__dirname, 'utils', 'galimatde.webp');
const ANTIBADWORD_STICKER_AUTHOR = 'GALI MAT DE BSDK';
let antibadwordStickerCache = null;

const getAntibadwordSticker = async () => {
  try {
    if (!antibadwordStickerCache && fs.existsSync(ANTIBADWORD_STICKER_PATH)) {
      const raw = fs.readFileSync(ANTIBADWORD_STICKER_PATH);
      antibadwordStickerCache = await writeExifImg(raw, { packname: ANTIBADWORD_STICKER_AUTHOR });
    }
  } catch (e) {
    console.error('[antibadword] sticker load error:', e.message);
  }
  return antibadwordStickerCache;
};

// Unwrap WhatsApp containers (ephemeral, view once, etc.)
const getMessageContent = (msg) => {
  if (!msg || !msg.message) return null;
  
  let m = msg.message;
  
  // Common wrappers in modern WhatsApp
  if (m.ephemeralMessage) m = m.ephemeralMessage.message;
  if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessage) m = m.viewOnceMessage.message;
  if (m.documentWithCaptionMessage) m = m.documentWithCaptionMessage.message;
  
  // You can add more wrappers if needed later
  return m;
};

// Cached group metadata getter with rate limit handling (for non-admin checks)
const getCachedGroupMetadata = async (sock, groupId) => {
  try {
    // Validate group JID before attempting to fetch
    if (!groupId || !groupId.endsWith('@g.us')) {
      return null;
    }
    
    // Check cache first
    const cached = groupMetadataCache.get(groupId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data; // Return cached data (even if null for forbidden groups)
    }
    
    // Fetch from API
    const metadata = await sock.groupMetadata(groupId);
    for (const p of metadata?.participants || []) rememberContact(p);
    
    // Cache it
    groupMetadataCache.set(groupId, {
      data: metadata,
      timestamp: Date.now()
    });
    
    return metadata;
  } catch (error) {
    // Handle forbidden (403) errors - cache null to prevent retry storms
    if (error.message && (
      error.message.includes('forbidden') || 
      error.message.includes('403') ||
      error.statusCode === 403 ||
      error.output?.statusCode === 403 ||
      error.data === 403
    )) {
      // Cache null for forbidden groups to prevent repeated attempts
      groupMetadataCache.set(groupId, {
        data: null,
        timestamp: Date.now()
      });
      return null; // Silently return null for forbidden groups
    }
    
    // Handle rate limit errors
    if (error.message && error.message.includes('rate-overlimit')) {
      const cached = groupMetadataCache.get(groupId);
      if (cached) {
        return cached.data;
      }
      return null;
    }
    
    // For other errors, try cached data as fallback
    const cached = groupMetadataCache.get(groupId);
    if (cached) {
      return cached.data;
    }
    
    // Return null instead of throwing to prevent crashes
    return null;
  }
};

// Live group metadata getter (always fresh, no cache) - for admin checks
const getLiveGroupMetadata = async (sock, groupId) => {
  try {
    // Always fetch fresh metadata, bypass cache
    const metadata = await (sock.rawGroupMetadata || sock.groupMetadata)(groupId);
    for (const p of metadata?.participants || []) rememberContact(p);
    
    // Update cache for other features (antilink, welcome, etc.)
    groupMetadataCache.set(groupId, {
      data: metadata,
      timestamp: Date.now()
    });
    
    return metadata;
  } catch (error) {
    // On error, try cached data as fallback
    const cached = groupMetadataCache.get(groupId);
    if (cached) {
      return cached.data;
    }
    return null;
  }
};

// Alias for backward compatibility (non-admin features use cached)
const getGroupMetadata = getCachedGroupMetadata;

const peekGroupMetadata = (groupId) => {
  const cached = groupMetadataCache.get(groupId);
  return cached?.data || undefined;
};

const recentJoinLeaveCards = new Map();

const isSocketOpen = (sock) => !!(sock?.ws?.isOpen || sock?.ws?.readyState === 1);

const isConnectionDeadError = (error) => {
  const message = String(error?.message || error || '');
  return /connection closed|precondition required|timed out|socket/i.test(message)
    || error?.output?.statusCode === 428;
};

const isTransientGroupError = (error) => {
  const message = String(error?.message || error || '');
  return /forbidden|403|not-authorized|connection closed|precondition required|timed out|rate-overlimit/i.test(message)
    || error?.data === 403
    || error?.statusCode === 403
    || error?.output?.statusCode === 403
    || isConnectionDeadError(error);
};

const sendGroupCard = async (sock, groupId, payload, groupMetadata) => {
  if (!isSocketOpen(sock)) return;
  if (groupMetadata) {
    groupMetadataCache.set(groupId, { data: groupMetadata, timestamp: Date.now() });
  }
  try {
    await sock.sendMessage(groupId, payload);
    return;
  } catch (error) {
    if (isConnectionDeadError(error) || !isSocketOpen(sock)) return;
    if (!payload.mentions || !isTransientGroupError(error)) throw error;
    const { mentions, ...rest } = payload;
    if (!isSocketOpen(sock)) return;
    await sock.sendMessage(groupId, rest);
  }
};

// Helper functions
const isOwner = (sender) => {
  if (!sender) return false;
  
  // Normalize sender JID to handle LID
  const normalizedSender = normalizeJidWithLid(sender);
  const senderNumber = normalizeJid(normalizedSender);
  
  // Check against owner numbers
  return config.ownerNumber.some(owner => {
    const normalizedOwner = normalizeJidWithLid(owner.includes('@') ? owner : `${owner}@s.whatsapp.net`);
    const ownerNumber = normalizeJid(normalizedOwner);
    return ownerNumber === senderNumber;
  });
};

const isMod = (sender) => {
  const number = sender.split('@')[0];
  return database.isModerator(number);
};

// LID mapping cache
const lidMappingCache = new Map();

// Helper to normalize JID to just the number part
const normalizeJid = (jid) => {
  if (!jid) return null;
  if (typeof jid !== 'string') return null;
  
  // Remove device ID if present (e.g., "1234567890:0@s.whatsapp.net" -> "1234567890")
  if (jid.includes(':')) {
    return jid.split(':')[0];
  }
  // Remove domain if present (e.g., "1234567890@s.whatsapp.net" -> "1234567890")
  if (jid.includes('@')) {
    return jid.split('@')[0];
  }
  return jid;
};

// Get LID mapping value from session files
const getLidMappingValue = (user, direction) => {
  if (!user) return null;
  
  const cacheKey = `${direction}:${user}`;
  if (lidMappingCache.has(cacheKey)) {
    return lidMappingCache.get(cacheKey);
  }
  
  const sessionPath = path.join(__dirname, config.sessionName || 'session');
  const suffix = direction === 'pnToLid' ? '.json' : '_reverse.json';
  const filePath = path.join(sessionPath, `lid-mapping-${user}${suffix}`);
  
  if (!fs.existsSync(filePath)) {
    lidMappingCache.set(cacheKey, null);
    return null;
  }
  
  try {
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    const value = raw ? JSON.parse(raw) : null;
    lidMappingCache.set(cacheKey, value || null);
    return value || null;
  } catch (error) {
    lidMappingCache.set(cacheKey, null);
    return null;
  }
};

// Normalize JID handling LID conversion
const normalizeJidWithLid = (jid) => {
  if (!jid) return jid;
  
  try {
    const decoded = jidDecode(jid);
    if (!decoded?.user) {
      return `${jid.split(':')[0].split('@')[0]}@s.whatsapp.net`;
    }
    
    let user = decoded.user;
    let server = decoded.server === 'c.us' ? 's.whatsapp.net' : decoded.server;
    
    const mapToPn = () => {
      const pnUser = getLidMappingValue(user, 'lidToPn');
      if (pnUser) {
        user = pnUser;
        server = server === 'hosted.lid' ? 'hosted' : 's.whatsapp.net';
        return true;
      }
      return false;
    };
    
    if (server === 'lid' || server === 'hosted.lid') {
      mapToPn();
    } else if (server === 's.whatsapp.net' || server === 'hosted') {
      mapToPn();
    }
    
    if (server === 'hosted') {
      return jidEncode(user, 'hosted');
    }
    return jidEncode(user, 's.whatsapp.net');
  } catch (error) {
    return jid;
  }
};

// Build comparable JID variants (PN + LID) for matching
const buildComparableIds = (jid) => {
  if (!jid) return [];
  
  try {
    const decoded = jidDecode(jid);
    if (!decoded?.user) {
      return [normalizeJidWithLid(jid)].filter(Boolean);
    }
    
    const variants = new Set();
    const normalizedServer = decoded.server === 'c.us' ? 's.whatsapp.net' : decoded.server;
    
    variants.add(jidEncode(decoded.user, normalizedServer));
    
    const isPnServer = normalizedServer === 's.whatsapp.net' || normalizedServer === 'hosted';
    const isLidServer = normalizedServer === 'lid' || normalizedServer === 'hosted.lid';
    
    if (isPnServer) {
      const lidUser = getLidMappingValue(decoded.user, 'pnToLid');
      if (lidUser) {
        const lidServer = normalizedServer === 'hosted' ? 'hosted.lid' : 'lid';
        variants.add(jidEncode(lidUser, lidServer));
      }
    } else if (isLidServer) {
      const pnUser = getLidMappingValue(decoded.user, 'lidToPn');
      if (pnUser) {
        const pnServer = normalizedServer === 'hosted.lid' ? 'hosted' : 's.whatsapp.net';
        variants.add(jidEncode(pnUser, pnServer));
      }
    }
    
    return Array.from(variants);
  } catch (error) {
    return [jid];
  }
};

// Check if a JID belongs to the bot (handles PN/LID/device IDs)
const isBotJid = (jid, sock) => {
  if (!jid || !sock?.user) return false;
  const botRefs = [sock.user.id, sock.user.lid].filter(Boolean);
  const targetVariants = buildComparableIds(jid);
  return botRefs.some(botRef =>
    buildComparableIds(botRef).some(botVariant => targetVariants.includes(botVariant))
  );
};

// Find participant by either PN JID or LID JID
const findParticipant = (participants = [], userIds) => {
  const targets = (Array.isArray(userIds) ? userIds : [userIds])
    .filter(Boolean)
    .flatMap(id => buildComparableIds(id));
  
  if (!targets.length) return null;
  
  return participants.find(participant => {
    if (!participant) return false;
    
    const participantIds = [
      participant.id,
      participant.lid,
      participant.userJid
    ]
      .filter(Boolean)
      .flatMap(id => buildComparableIds(id));
    
    return participantIds.some(id => targets.includes(id));
  }) || null;
};

const isAdmin = async (sock, participant, groupId, groupMetadata = null) => {
  if (!participant) return false;
  
  // Early return for non-group JIDs (DMs) - prevents slow sock.groupMetadata() call
  if (!groupId || !groupId.endsWith('@g.us')) {
    return false;
  }
  
  // Always fetch live metadata for admin checks
  let liveMetadata = groupMetadata;
  if (!liveMetadata || !liveMetadata.participants) {
    if (groupId) {
      liveMetadata = await getLiveGroupMetadata(sock, groupId);
    } else {
      return false;
    }
  }
  
  if (!liveMetadata || !liveMetadata.participants) return false;
  
  // Use findParticipant to handle LID matching
  const foundParticipant = findParticipant(liveMetadata.participants, participant);
  if (!foundParticipant) return false;
  
  return foundParticipant.admin === 'admin' || foundParticipant.admin === 'superadmin';
};

const isBotAdmin = async (sock, groupId, groupMetadata = null) => {
  if (!sock.user || !groupId) return false;
  
  // Early return for non-group JIDs (DMs) - prevents slow sock.groupMetadata() call
  if (!groupId.endsWith('@g.us')) {
    return false;
  }
  
  try {
    // Get bot's JID - Baileys stores it in sock.user.id
    const botId = sock.user.id;
    const botLid = sock.user.lid;
    
    if (!botId) return false;
    
    // Prepare bot JIDs to check - findParticipant will normalize them via buildComparableIds
    const botJids = [botId];
    if (botLid) {
      botJids.push(botLid);
    }
    
    // ALWAYS fetch live metadata for bot admin checks (never use cached)
    const liveMetadata = await getLiveGroupMetadata(sock, groupId);
    
    if (!liveMetadata || !liveMetadata.participants) return false;
    
    const participant = findParticipant(liveMetadata.participants, botJids);
    if (!participant) return false;
    
    return participant.admin === 'admin' || participant.admin === 'superadmin';
  } catch (error) {
    return false;
  }
};

const isUrl = (text) => {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  return urlRegex.test(text);
};

const hasGroupLink = (text) => {
  const linkRegex = /chat.whatsapp.com\/([0-9A-Za-z]{20,24})/i;
  return linkRegex.test(text);
};

// System JID filter - checks if JID is from broadcast/status/newsletter
const isSystemJid = (jid) => {
  if (!jid) return true;
  return jid.includes('@broadcast') || 
         jid.includes('status.broadcast') || 
         jid.includes('@newsletter') ||
         jid.includes('@newsletter.');
};
// ==========================================
// KNIGHT BOT MINI - CUSTOM AUTO REPLY
// Always Active | No Prefix
// ==========================================

function normalizeCustomText(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[?!.,،؟।]/g, '')
    .replace(/\s+/g, ' ');
}

const customAutoReplies = [
  {
    questions: [
      'বট তোমার বস কে',
      'বট তুমার বস কে',
      'bot tumar boss ke',
      'bot tomar boss ke',
      'bot tumar owner ke',
      'bot tomar owner ke'
    ],
    answer: `*◉ ⃪ͥ͢ ᷟᴛʜᴇ ᴋɪɴɢ ᴏꜰ  ツ*
\`⎯꯭𝆭̽🌸᭡᪳𓆪শাহীন রানা𝆺𝅥𝆬⎯꯭𝆭̽🤍\`
*আমার বস আমার-ᴏᴡɴᴇʀ💫*`
  },

  {
    questions: [
      'bot tumake ke banaise',
      'bot tomake ke banaise',
      'বট তোমাকে কে বানাইছে',
      'বট তুমাকে কে বানাইছে',
      'বট তরে কে বানাইছে',
      'বট তোমাকে কে তৈরি করেছে'
    ],
    answer: `*◉ ⃪ͥ͢ ᷟᴀᴍɪ_x-ꜱʜᴀʜɪɴ^ʀᴀɴᴀ ɴᴏᴛ  ツ*
\`⎯꯭𝆭̽🌸᭡᪳𓆪আমাকে শাহীন রানা বস তৈরী করেছেন 𝆺𝅥𝆬⎯꯭𝆭̽🤍\`
*তিনি আমার মালিক💫*`
  },

  {
    questions: [
      'বট তোমার বসের বউয়ের নাম কি',
      'বট তোমার ওউনার এর বউয়ের নাম কি',
      'bot tumar boss ar bow er name ki',
      'bot tomar boss er bow er name ki',
      'bot tumar owner er wife name ki',
      'bot tomar owner er bou er nam ki'
    ],
    answer: `*◉ ⃪ͥ͢ ᷟᴀᴍᴀʀ ʙᴏᴏꜱ ᴀʀ ᴡɪꜰᴇ ᴀʀ ɴᴀᴍᴇ,- ꜰᴀʜɪᴍᴀ ɪꜱʟᴀᴍ __ᴏɴɪ ᴀᴍʀ ʙᴀʙɪ ツ*🫶❤️‍🩹🫀😭`
  },

  {
    questions: [
      'বট অফ করো',
      'বট অফ কর',
      'bot off koro',
      'bot off kor',
      'bot bondho koro',
      'বট বন্ধ করো',
      'বট বন্ধ কর'
    ],
    answer: `*_ না জান আমাকে একা করে দিওনা..*🥺🖤
*~আমি থাকতে চাই তুমাদের সাথে.... 🥺😔*`
  }
];
// Main message handler
const handleMessage = async (sock, msg) => {
  try {
    // Debug logging to see all messages
    // Debug log removed
    
    if (!msg.message) return;
    rememberFromMessage(msg);
    
    const from = msg.key.remoteJid;
    
    // System message filter - ignore broadcast/status/newsletter messages
    if (isSystemJid(from)) {
      return; // Silently ignore system messages
    }
    
    // Auto-React System
    try {
      // Clear cache to get fresh config values
      delete require.cache[require.resolve('./config')];
      const config = require('./config');

      if (config.autoReact && msg.message && !msg.key.fromMe) {
        const content = msg.message.ephemeralMessage?.message || msg.message;
        const text =
          content.conversation ||
          content.extendedTextMessage?.text ||
          '';

        const jid = msg.key.remoteJid;
        const emojis = ['❤️','🔥','👌','💀','😁','✨','👍','🤨','😎','😂','🤝','💫'];
        
        const mode = config.autoReactMode || 'bot';

        if (mode === 'bot') {
          const prefixList = ['.', '/', '#'];
          if (prefixList.includes(text?.trim()[0])) {
            await sock.sendMessage(jid, {
              react: { text: '⏳', key: msg.key }
            });
          }
        }

        if (mode === 'all') {
          const rand = emojis[Math.floor(Math.random() * emojis.length)];
          await sock.sendMessage(jid, {
            react: { text: rand, key: msg.key }
          });
        }
      }
    } catch (e) {
      console.error('[AutoReact Error]', e.message);
    }
    
    // Unwrap containers first
    const content = getMessageContent(msg);
    // Note: We don't return early if content is null because forwarded status messages might not have content
    
    // Still check for actual message content for regular processing
    let actualMessageTypes = [];
    if (content) {
      const allKeys = Object.keys(content);
      // Filter out protocol/system messages and find actual message content
      const protocolMessages = ['protocolMessage', 'senderKeyDistributionMessage', 'messageContextInfo'];
      actualMessageTypes = allKeys.filter(key => !protocolMessages.includes(key));
    }
    
    // We'll check for empty content later after we've processed group messages
    
    // Use the first actual message type (conversation, extendedTextMessage, etc.)
    const messageType = actualMessageTypes[0];
    
    // from already defined above in DM block check
    const isGroup = from.endsWith('@g.us'); // Should always be true now due to DM block above
    
    // Fetch group metadata immediately if it's a group
    const groupMetadata = isGroup ? await getGroupMetadata(sock, from) : null;

    // fromMe used to always become phone@s.whatsapp.net, while pay/mentions store coins on @lid
    let sender = msg.key.fromMe
      ? (sock.user.id || '').split(':')[0] + '@s.whatsapp.net'
      : msg.key.participant || msg.key.remoteJid;
    if (msg.key.fromMe && sock.user && isGroup) {
      const pn = (sock.user.id || '').split(':')[0] + '@s.whatsapp.net';
      const lid = sock.user.lid;
      const ids = [pn, lid];
      const p = findParticipant(groupMetadata?.participants || [], [sock.user.id, lid, pn]);
      if (p) ids.push(p.lid, p.id, p.userJid);
      sender = linkJids(from, ids) || lid || pn;
    }

    // Group Ban Enforcement
    // Delete every message sent by a banned member
    if (isGroup && !msg.key.fromMe) {
      try {
        const bannedMembers = groupBan.getGroupBans(from);

        if (bannedMembers.length) {
          const currentParticipant = findParticipant(
            groupMetadata?.participants || [],
            [sender, msg.key.participant].filter(Boolean)
          );

          const senderIsAdmin =
            currentParticipant?.admin === 'admin' ||
            currentParticipant?.admin === 'superadmin';

          const senderIsOwner = isOwner(sender);

          if (!senderIsAdmin && !senderIsOwner) {
            const matchedBan = bannedMembers.find(entry => {
              if (!entry.ids?.length) return false;

              if (findParticipant && currentParticipant) {
                return !!findParticipant(
                  [currentParticipant],
                  entry.ids
                );
              }

              return entry.ids.includes(sender) ||
                entry.ids.includes(msg.key.participant);
            });

            if (matchedBan) {
              const botAdmin = await isBotAdmin(
                sock,
                from,
                groupMetadata
              );

              if (!botAdmin) {
                console.warn(
                  '[GroupBan] Cannot delete message: bot is not admin.'
                );
                return;
              }

              try {
                await sock.sendMessage(from, {
                  delete: msg.key
                });

                console.log(
                  `[GroupBan] Deleted message from ${sender}`
                );
              } catch (deleteError) {
                console.error(
                  '[GroupBan] Delete error:',
                  deleteError.message
                );
              }

              return;
            }
          }
        }
      } catch (banError) {
        console.error('[GroupBan Error]:', banError);
      }
    }

    // PM Blocker — warn + auto-block non-owner/sudo DMs
    if (!isGroup && !msg.key.fromMe) {
      try {
        const pmblocker = require('./utils/pmblocker');
        const exempt = isOwner(sender) || database.isSudoUser(sender);
        if (await pmblocker.handleDm(sock, msg, { isExempt: exempt })) return;
      } catch (e) {
        console.warn('[pmblocker] handler error:', e.message);
      }
    }

    // Anti-group status (block group status posts)
    if (isGroup && !msg.key.fromMe) {
      try {
        const blocked = await handleAntigroupstatus(sock, msg, groupMetadata, content);
        if (blocked) return;
      } catch (error) {
        console.error('Error in antigroupstatus handler:', error);
      }
    }

    // Anti-sticker (block stickers from non-admins)
    if (isGroup && !msg.key.fromMe) {
      try {
        const blocked = await handleAntisticker(sock, msg, groupMetadata, content);
        if (blocked) return;
      } catch (error) {
        console.error('Error in antisticker handler:', error);
      }
    }

    // Antibot — other Baileys bots (message-ID heuristic)
    if (isGroup && !msg.key.fromMe) {
      try {
        const blocked = await handleAntibot(sock, msg, groupMetadata, sender);
        if (blocked) return;
      } catch (error) {
        console.error('Error in antibot handler:', error);
      }
    }

    // Antispam — fast bursts or repeated text
    if (isGroup && !msg.key.fromMe) {
      try {
        const blocked = await handleAntispam(sock, msg, groupMetadata, sender, content);
        if (blocked) return;
      } catch (error) {
        console.error('Error in antispam handler:', error);
      }
    }
    
    // Anti-group mention protection (check BEFORE prefix check, as these are non-command messages)
    if (isGroup) {
      // Debug logging to confirm we're trying to call the handler
      const groupSettings = database.getGroupSettings(from);
      // Debug log removed
      if (groupSettings.antigroupmention) {
        // Debug log removed
      }
      try {
        await handleAntigroupmention(sock, msg, groupMetadata);
      } catch (error) {
        console.error('Error in antigroupmention handler:', error);
      }
    }
    
    // Track group message statistics
    if (isGroup) {
      const ctx = content?.extendedTextMessage?.contextInfo;
      addMessage(from, sender, {
        mentions: ctx?.mentionedJid || [],
        sticker: !!(content?.stickerMessage || msg.message?.stickerMessage),
      });
  // Auto Mood — send one random mood after every 5 member messages
if (!msg.key.fromMe) {
  try {
    const moodSettings = database.getGroupSettings(from);
    const moodKey = from;

    if (moodSettings.autoMood) {
      const moodText =
        content?.conversation ||
        content?.extendedTextMessage?.text ||
        content?.imageMessage?.caption ||
        content?.videoMessage?.caption ||
        '';

      // Commands should not count as mood messages
      if (!String(moodText).trim().startsWith(config.prefix)) {
        const currentCount = (autoMoodCounters.get(moodKey) || 0) + 1;

        if (currentCount >= 5) {
          autoMoodCounters.set(moodKey, 0);

          const randomMood =
            AUTO_MOOD_MESSAGES[
              Math.floor(Math.random() * AUTO_MOOD_MESSAGES.length)
            ];

          // Send mood with hidden contact preview
          await sendMoodWithCard(sock, from, randomMood);

        } else {
          autoMoodCounters.set(moodKey, currentCount);
        }
      }
    } else {
      autoMoodCounters.delete(moodKey);
    }
  } catch (error) {
    console.error('[AutoMood Error]:', error.message);
  }
}
  
      // Auto level-up when enough XP (economy ranks)
      if (!msg.key.fromMe) {
        try {
          const levelResult = tryAutoLevelUp(from, sender);
          if (levelResult.leveled) {
            await sock.sendMessage(from, {
              text: formatLevelUpMessage(
                levelResult.before,
                levelResult.after,
                levelResult.role,
                levelResult.diamondsEarned
              ),
              mentions: [sender],
            }, { quoted: msg });
          }
        } catch (e) {
          // ignore autolevel errors
        }
      }
    }
    
    // Return early for non-group messages with no recognizable content
    if (!content || actualMessageTypes.length === 0) return;
    
    
    // 🔹 Button response handler
    let buttonCommand = '';

    const btn = content.buttonsResponseMessage || msg.message?.buttonsResponseMessage;

    if (btn) {
      const buttonId = btn.selectedButtonId;

      // Menu button
      if (buttonId === 'btn_menu') {
        const menuCmd = commands.get('menu');
        if (menuCmd) {
          await menuCmd.execute(sock, msg, [], {
            from, sender, isGroup, groupMetadata,
            isOwner: isOwner(sender),
            isAdmin: await isAdmin(sock, sender, from, groupMetadata),
            isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
            isMod: isMod(sender),
            reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
            react: (emoji) => sock.sendMessage(from, {
              react: { text: emoji, key: msg.key }
            })
          });
        }
        return;
      }

      // Help button
      if (buttonId === 'btn_help') {
        const listCmd = commands.get('list');
        if (listCmd) {
          await listCmd.execute(sock, msg, [], {
            from, sender, isGroup, groupMetadata,
            isOwner: isOwner(sender),
            isAdmin: await isAdmin(sock, sender, from, groupMetadata),
            isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
            isMod: isMod(sender),
            reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
            react: (emoji) => sock.sendMessage(from, {
              react: { text: emoji, key: msg.key }
            })
          });
        }
        return;
      }

      // Other command buttons (e.g. .ping)
      if (buttonId && buttonId.startsWith(config.prefix)) {
        buttonCommand = buttonId;
      }
    }

    // Get message body from unwrapped content
    let body = '';

    if (content.conversation) {
      body = content.conversation;
    } else if (content.extendedTextMessage) {
      body = content.extendedTextMessage.text || '';
    } else if (content.imageMessage) {
      body = content.imageMessage.caption || '';
    } else if (content.videoMessage) {
      body = content.videoMessage.caption || '';
    }

    body = (buttonCommand || body || '').trim();



                  
                  

    
      
     

     

          
       
          
        

       
      
       
         
          
      
      

    
    

  
    


     
     
      
    
  




// Custom Auto Reply - No Prefix
if (!msg.key.fromMe && body && !body.startsWith(config.prefix)) {
  const normalizedBody = normalizeCustomText(body);

  const matchedReply = customAutoReplies.find(item =>
    item.questions.some(question =>
      normalizeCustomText(question) === normalizedBody
    )
  );

  if (matchedReply) {
    await sock.sendMessage(from, {
      text: matchedReply.answer
    }, { quoted: msg });

    return;
  }
}
// Islamic Quote Prefix Trigger
const prefix = config.prefix || '.';

if (
  !msg.key.fromMe &&
  typeof body === 'string' &&
  body === prefix
) {
  const quoteCommand = commands.get('islamicquote');

  if (quoteCommand?.execute) {
    await quoteCommand.execute(sock, msg, [], {
      from,
      sender,
      isGroup,
      groupMetadata,
      isOwner: isOwner(sender),
      isAdmin: await isAdmin(sock, sender, from, groupMetadata),
      isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
      isMod: isMod(sender),
      reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
      react: (emoji) => sock.sendMessage(from, {
        react: { text: emoji, key: msg.key }
      })
    });
  }

  return;
}







 
  
       
       
      
  
   
    
        
     
   

 

   
    
 
       
  
    
     
        
      
 
    

  

  

  


    

    
      
    

        
       
        
    
          
          
          
          
       
  
      
           
           
      

        
       
   
        

        
    
        
     
         
          

      
          
     
          
            

        
        

 
        
     
          
        
      
       
         
           

      
            
            
        

        
       
      
 
    
    

 



  



    
    

    
    // Check antiall protection (owner only feature)
    if (isGroup) {
      const groupSettings = database.getGroupSettings(from);
      if (groupSettings.antiall) {
        const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
        const senderIsOwner = isOwner(sender);
        
        if (!senderIsAdmin && !senderIsOwner) {
          const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
          if (botIsAdmin) {
            await sock.sendMessage(from, { delete: msg.key });
            return;
          }
        }
      }
      
      // Anti-tag protection (check BEFORE text check, as tagall can have no text)
      if (groupSettings.antitag && !msg.key.fromMe) {
        const ctx = content.extendedTextMessage?.contextInfo;
        const mentionedJids = ctx?.mentionedJid || [];
        
        const messageText = (
          body ||
          content.imageMessage?.caption ||
          content.videoMessage?.caption ||
          ''
        );
        
        const textMentions = messageText.match(/@[\d+\s\-()~.]+/g) || [];
        const numericMentions = messageText.match(/@\d{10,}/g) || [];
        
        const uniqueNumericMentions = new Set();
        numericMentions.forEach((mention) => {
          const numMatch = mention.match(/@(\d+)/);
          if (numMatch) uniqueNumericMentions.add(numMatch[1]);
        });
        
        const mentionedJidCount = mentionedJids.length;
        const numericMentionCount = uniqueNumericMentions.size;
        const totalMentions = Math.max(mentionedJidCount, numericMentionCount);
        
        if (totalMentions >= 3) {
          try {
            const participants = groupMetadata.participants || [];
            const mentionThreshold = Math.max(3, Math.ceil(participants.length * 0.5));
            const hasManyNumericMentions = numericMentionCount >= 10 ||
              (numericMentionCount >= 5 && numericMentionCount >= mentionThreshold);
            
            if (totalMentions >= mentionThreshold || hasManyNumericMentions) {
              const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
              const senderIsOwner = isOwner(sender);
              
              if (!senderIsAdmin && !senderIsOwner) {
                const action = (groupSettings.antitagAction || 'delete').toLowerCase();
                
                if (action === 'delete') {
                  try {
                    await sock.sendMessage(from, { delete: msg.key });
                    await sock.sendMessage(from, { 
                      text: '⚠️ *Tagall Detected!*',
                      mentions: [sender]
                    }, { quoted: msg });
                  } catch (e) {
                    console.error('Failed to delete tagall message:', e);
                  }
                } else if (action === 'kick') {
                  try {
                    await sock.sendMessage(from, { delete: msg.key });
                  } catch (e) {
                    console.error('Failed to delete tagall message:', e);
                  }
                  
                  const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
                  if (botIsAdmin) {
                    try {
                      await sock.groupParticipantsUpdate(from, [sender], 'remove');
                    } catch (e) {
                      console.error('Failed to kick for antitag:', e);
                    }
                    const usernames = [`@${sender.split('@')[0]}`];
                    await sock.sendMessage(from, {
                      text: `🚫 *Antitag Detected!*\n\n${usernames.join(', ')} has been kicked for tagging all members.`,
                      mentions: [sender],
                    }, { quoted: msg });
                  }
                }
                return;
              }
            }
          } catch (e) {
            console.error('Error during anti-tag enforcement:', e);
          }
        }
      }

      // Antibadword protection
      if (groupSettings.antibadword && !msg.key.fromMe) {
        const messageText = body || content.imageMessage?.caption || content.videoMessage?.caption || '';
        if (messageText) {
          try {
            const blocked = await handleAntibadword(sock, msg, groupMetadata, messageText, sender);
            if (blocked) return;
          } catch (e) {
            console.error('Error in antibadword handler:', e);
          }
        }
      }
    }
    
    // Anti-group mention protection (check BEFORE prefix check, as these are non-command messages)
    if (isGroup) {
      // Debug logging to confirm we're trying to call the handler
      const groupSettings = database.getGroupSettings(from);
      if (groupSettings.antigroupmention) {
        // Debug log removed
      }
      try {
        await handleAntigroupmention(sock, msg, groupMetadata);
      } catch (error) {
        console.error('Error in antigroupmention handler:', error);
      }
    }
    
    // AutoSticker feature - convert images/videos to stickers automatically
    if (isGroup) { // Process all messages in groups (including bot's own messages)
      const groupSettings = database.getGroupSettings(from);
      if (groupSettings.autosticker) {
        const mediaMessage = content?.imageMessage || content?.videoMessage;
        
        // Only process if it's an image or video (not documents)
        if (mediaMessage) {
          // Skip if message has a command prefix (let command handle it)
          if (!body.startsWith(config.prefix)) {
            try {
              // Import sticker command logic
              const stickerCmd = commands.get('sticker');
              if (stickerCmd) {
                // Execute sticker conversion silently
                await stickerCmd.execute(sock, msg, [], {
                  from,
                  sender,
                  isGroup,
                  groupMetadata,
                  isOwner: isOwner(sender),
                  isAdmin: await isAdmin(sock, sender, from, groupMetadata),
                  isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
                  isMod: isMod(sender),
                  reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
                  react: (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } })
                });
                return; // Don't process as command after auto-converting
              }
            } catch (error) {
              console.error('[AutoSticker Error]:', error);
              // Continue to normal processing if autosticker fails
            }
          }
        }
      }
    }

    // Bomb buttons and mid-game moves (1-9, cashout, suren) have no prefix
    if (!body.startsWith(config.prefix)) {
      try {
        const bombModule = require('./commands/fun/bomb');
        const inBomb = bombModule.gameState && bombModule.gameState.has(sender);
        const raw = (
          content?.buttonsResponseMessage?.selectedButtonId ||
          content?.buttonsResponseMessage?.selectedDisplayText ||
          content?.listResponseMessage?.singleSelectReply?.selectedRowId ||
          ''
        );
        const bombButton = /bombcfg|bombcell/i.test(String(raw));
        if (inBomb || bombButton) {
          await bombModule.execute(sock, msg, [], {
            from,
            sender,
            isGroup,
            groupMetadata,
            buttonHint: raw,
            isOwner: isOwner(sender),
            isAdmin: await isAdmin(sock, sender, from, groupMetadata),
            isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
            isMod: isMod(sender),
            reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
            react: (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } })
          });
          return;
        }
      } catch (e) {
        // Bomb command missing or failed to load
      }
    }

    // Check for active tictactoe games (before prefix check)
    try {
      const tictactoeModule = require('./commands/fun/tictactoe');
      if (tictactoeModule.handleTicTacToeMove) {
        // Check if user is in an active game
        const isInGame = Object.values(tictactoeModule.games || {}).some(room => 
          room.id.startsWith('tictactoe') && 
          [room.game.playerX, room.game.playerO].includes(sender) && 
          room.state === 'PLAYING'
        );
        
        if (isInGame) {
          // User has active game, process input
          const handled = await tictactoeModule.handleTicTacToeMove(sock, msg, {
            from,
            sender,
            isGroup,
            groupMetadata,
            isOwner: isOwner(sender),
            isAdmin: await isAdmin(sock, sender, from, groupMetadata),
            isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
            isMod: isMod(sender),
            reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
            react: (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } })
          });
          if (handled) return; // Don't process as command if move was handled
        }
      }
    } catch (e) {
      // Silently ignore if tictactoe command doesn't exist or has errors
    }

    try {
      const { handleGameInput } = require('./utils/funGames');
      const handled = await handleGameInput(sock, msg, {
        from,
        sender,
        isGroup,
        groupMetadata,
        isOwner: isOwner(sender),
        reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
      });
      if (handled) return;
    } catch (e) {
      // ignore fun game handler errors
    }

    // AFK — one-time reply when owner is away (groups + DMs)
    if (!msg.key.fromMe) {
      const afk = require('./utils/afk');
      if (afk.isEnabled() && !isOwner(sender)) {
        let shouldHandleAfk = false;

        if (!isGroup) {
          // DM: any message from non-owner triggers AFK once
          shouldHandleAfk = true;
        } else {
          const ctx = content.extendedTextMessage?.contextInfo
            || content.imageMessage?.contextInfo
            || content.videoMessage?.contextInfo
            || content.stickerMessage?.contextInfo;
          const mentionedJids = ctx?.mentionedJid || [];
          const isMentioned = mentionedJids.some(jid => isBotJid(jid, sock));
          const isReplyToBot = ctx?.participant && isBotJid(ctx.participant, sock);
          shouldHandleAfk = (isMentioned || isReplyToBot) && !body.startsWith(config.prefix);
        }

        if (shouldHandleAfk) {
          if (afk.shouldNotify(from, sender)) {
            afk.markNotified(from, sender);
            await sock.sendMessage(from, { text: afk.getMessage() }, { quoted: msg });
          }
          return;
        }
      }
    }

    
// Human Chat AI — Mention & Reply Handler

if (!msg.key.fromMe && isGroup) {
  try {
    const groupSettings = database.getGroupSettings(from);

    if (groupSettings?.chatbot) {

      const messageContent = content || msg.message || {};

      const ctx =
        messageContent.extendedTextMessage?.contextInfo ||
        messageContent.imageMessage?.contextInfo ||
        messageContent.videoMessage?.contextInfo ||
        messageContent.documentMessage?.contextInfo ||
        messageContent.stickerMessage?.contextInfo ||
        messageContent.audioMessage?.contextInfo ||
        messageContent.buttonsResponseMessage?.contextInfo ||
        messageContent.listResponseMessage?.contextInfo ||
        {};

      const mentionedJids = ctx.mentionedJid || [];

      // Check whether the bot was mentioned
      const isMentioned = mentionedJids.some(jid =>
        isBotJid(jid, sock)
      );

      // Check whether the message is a reply to the bot
      const isReplyToBot =
        !!ctx.participant &&
        isBotJid(ctx.participant, sock);

      const chatText = String(body || '').trim();

      // Respond only to bot mentions or replies
      if (
        (isMentioned || isReplyToBot) &&
        chatText &&
        !chatText.startsWith(config.prefix)
      ) {

        // Respect group suppress mode
        if (groupSettings.suppress) {
          const staff =
            isOwner(sender) ||
            await isAdmin(sock, sender, from, groupMetadata);

          if (!staff) return;
        }

        await chatbotCmd.handleChat(
          sock,
          msg,
          chatText,
          sender
        );

        return;
      }
    }
  } catch (error) {
    console.error('[HUMAN CHATBOT HANDLER ERROR]', error);

    await sock.sendMessage(
      from,
      {
        text: '🥺 Chatbot-এ সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করো।'
      },
      { quoted: msg }
    );
  }
}

  

 


 



    
      
    

   


    
      
     
          
          

     
      

     
      
    
  

 

  
   
   
          
 
      
       
     

        
     
           
       
          
         
      
        
      
// EMOJI AUTO REPLY - ALWAYS ON

if (!msg.key.fromMe && body) {
  try {
    const handled = await handleEmojiAutoReply(
      sock,
      msg,
      from,
      body
    );

    if (handled) return;
  } catch (error) {
    console.error('[Emoji Auto Reply Error]:', error);
  }
}

    

    // Check if message starts with prefix
    if (!body.startsWith(config.prefix)) return;
    
    // Parse command
    const args = body.slice(config.prefix.length).trim().split(/\s+/);
    const commandName = args.shift().toLowerCase();
    
    // Get command
    const command = commands.get(commandName);
    if (!command) return;
    
    // Suppressed group: members get no reply. Owner and group admins still can.
    if (isGroup && database.getGroupSettings(from).suppress) {
      const staff = isOwner(sender) || await isAdmin(sock, sender, from, groupMetadata);
      if (!staff) return;
    }

    // Check self mode (private mode) - only owner can use commands
    if (config.selfMode && !isOwner(sender)) {
      return;
    }
    
    // Permission checks
    if (command.ownerOnly && !isOwner(sender)) {
      return sock.sendMessage(from, { text: config.messages.ownerOnly }, { quoted: msg });
    }
    
    if (command.modOnly && !isMod(sender) && !isOwner(sender)) {
      return sock.sendMessage(from, { text: '🔒 This command is only for moderators!' }, { quoted: msg });
    }
    
    if (command.groupOnly && !isGroup) {
      return sock.sendMessage(from, { text: config.messages.groupOnly }, { quoted: msg });
    }
    
    if (command.privateOnly && isGroup) {
      return sock.sendMessage(from, { text: config.messages.privateOnly }, { quoted: msg });
    }
    
    if (command.adminOnly && !(await isAdmin(sock, sender, from, groupMetadata)) && !isOwner(sender)) {
      return sock.sendMessage(from, { text: config.messages.adminOnly }, { quoted: msg });
    }
    
    if (command.botAdminNeeded) {
      const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
      if (!botIsAdmin) {
        return sock.sendMessage(from, { text: config.messages.botAdminNeeded }, { quoted: msg });
      }
    }
    
    // Auto-typing
    if (config.autoTyping) {
      await sock.sendPresenceUpdate('composing', from);
    }
    
    // Execute command
    console.log(`Executing command: ${commandName} from ${sender}`);
    
    await command.execute(sock, msg, args, {
      from,
      sender,
      isGroup,
      groupMetadata,
      pushName: msg.pushName,
      commandName,
      isOwner: isOwner(sender),
      isAdmin: await isAdmin(sock, sender, from, groupMetadata),
      isBotAdmin: await isBotAdmin(sock, from, groupMetadata),
      isMod: isMod(sender),
              findParticipant,
      reply: (text) => sock.sendMessage(from, { text }, { quoted: msg }),
      react: (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } })
    });
    
  } catch (error) {
    console.error('Error in message handler:', error);
    
    // Don't send error messages for rate limit errors
    if (error.message && error.message.includes('rate-overlimit')) {
      console.warn('⚠️ Rate limit reached. Skipping error message.');
      return;
    }
    
    try {
      await sock.sendMessage(msg.key.remoteJid, { 
        text: `${config.messages.error}\n\n${error.message}` 
      }, { quoted: msg });
    } catch (e) {
      // Don't log rate limit errors when sending error messages
      if (!e.message || !e.message.includes('rate-overlimit')) {
        console.error('Error sending error message:', e);
      }
    }
  }
};

function fillJoinTemplate(template, { user, group, count, time, desc, botName }) {
  return String(template || '')
    .replaceAll('@user', user || '')
    .replaceAll('@group', group || '')
    .replaceAll('#memberCount', String(count ?? ''))
    .replaceAll('groupDesc', desc || '')
    .replaceAll('botName', botName || '')
    .replaceAll('time', time || '');
}

// Group participant update handler
const handleGroupUpdate = async (sock, update) => {
  try {
    const { id, participants, action } = update;
    
    // Validate group JID before processing
    if (!id || !id.endsWith('@g.us')) {
      return;
    }
    if (!isSocketOpen(sock)) return;
    if (sock.groupAlertsReadyAt && Date.now() < sock.groupAlertsReadyAt) return;
    
    const groupSettings = database.getGroupSettings(id);
    
    if (!groupSettings.welcome && !groupSettings.goodbye) return;

    groupMetadataCache.delete(id);
    const groupMetadata = await getLiveGroupMetadata(sock, id);
    if (!groupMetadata) return; // Skip if metadata unavailable (forbidden or error)
    if (!isSocketOpen(sock)) return;
    
    // Helper to extract participant JID
    const getParticipantJid = (participant) => {
      if (typeof participant === 'string') {
        return participant;
      }
      if (participant && participant.id) {
        return participant.id;
      }
      if (participant && typeof participant === 'object') {
        // Try to find JID in object
        return participant.jid || participant.participant || null;
      }
      return null;
    };
    
    for (const participant of participants) {
      const participantJid = getParticipantJid(participant);
      if (!participantJid) {
        console.warn('Could not extract participant JID:', participant);
        continue;
      }
      
      rememberContact(participant);
      const participantNumber = participantJid.split('@')[0];
      if (isBotJid(participantJid, sock)) continue;
      // One join can arrive as both a phone JID and a LID; treat every form as the same person.
      const p = typeof participant === 'object' && participant ? participant : {};
      const personKeys = [...new Set(
        [participantJid, p.id, p.lid, p.phoneNumber, p.jid]
          .filter(Boolean)
          .flatMap((jid) => [jid, ...buildComparableIds(jid)])
          .map((jid) => `${id}:${action}:${String(jid).split('@')[0].split(':')[0]}`)
      )];
      const now = Date.now();
      if (personKeys.some((key) => now - (recentJoinLeaveCards.get(key) || 0) < 45000)) continue;
      if (recentJoinLeaveCards.size > 500) {
        for (const [key, at] of recentJoinLeaveCards) {
          if (now - at > 45000) recentJoinLeaveCards.delete(key);
        }
      }
      for (const key of personKeys) recentJoinLeaveCards.set(key, now);
      
      if (action === 'add' && groupSettings.welcome) {
        try {
          const target = await resolveJoinLeaveTarget(sock, participant, participantJid, groupMetadata);
          if (!isSocketOpen(sock)) return;
          const displayName = target.displayName;
          const profilePicUrl = target.profilePicUrl;
          
          // Get group name and description
          const groupName = groupMetadata.subject || 'the group';
          const groupDesc = String(groupMetadata.desc || 'No description').slice(0, 400);
          const timeString = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          });
          const welcomeMsg = `*⎯꯭𝆭̽🌸᭡᪳🦢𓆪 𝐇ᴇʏ ${target.mentionText}..! 🥰*

*⎯꯭𝆭̽🤍 আমাদের গুরুপ( ${groupName} ) তে! আপনাকে স্বাগতম..!* 🌷

*╭───「 🌸 𝐖ᴇʟᴄᴏᴍᴇ 🌸 」*
*│ 🦢 A new soul, ꫝ new smile...!*
*│ 🌷 A new bond, ꫝ new memory..!*
*│ ❤️‍🩹 Our Smꫝll fꫝmily..!🫀🫶*
*╰───────────────*

*⎯͢✧ 𝐓ʜꫝɴᴋ ʏᴏᴜ ғᴏʀ 𝐉ᴏɪɴɪɴɢ ᴜs 💞✨*
*𝐌ᴇᴍʙᴇʀs: ${groupMetadata.participants.length} 🫵🎀*
*⎯᳝֟፝֟𝐒ʜꫝʜɪɴ-♡𝐑ꫝɴꫝ♡😩🫶*`;
          
          let imageBuffer = null;

if (profilePicUrl) {
  try {
    const response = await axios.get(profilePicUrl, {
      responseType: 'arraybuffer',
      timeout: 15000,
    });

    imageBuffer = Buffer.from(response.data);
  } catch (e) {
    console.error('[Welcome Profile Picture Error]:', e.message);
  }
}

if (imageBuffer) {
  await sendGroupCard(sock, id, {
    image: imageBuffer,
    caption: welcomeMsg,
    mentions: target.mentions,
  }, groupMetadata);
} else {
  await sendGroupCard(sock, id, {
    text: welcomeMsg,
    mentions: target.mentions,
  }, groupMetadata);
}
        } catch (welcomeError) {
          console.error('Welcome image error:', welcomeError);
          if (isTransientGroupError(welcomeError)) return;
          const who = toMention(participantJid);
          const message = fillJoinTemplate(
            groupSettings.welcomeMessage || 'Welcome @user to @group! 👋\nEnjoy your stay!',
            {
              user: who.text || `@${participantNumber}`,
              group: groupMetadata.subject || 'the group',
              count: groupMetadata.participants?.length || '',
              time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
              desc: String(groupMetadata.desc || 'No description').slice(0, 400),
              botName: config.botName,
            }
          );
          try {
            await sendGroupCard(sock, id, {
              text: message,
              mentions: who.mentions.length ? who.mentions : [participantJid],
            }, groupMetadata);
          } catch (fallbackError) {
            if (!isTransientGroupError(fallbackError)) throw fallbackError;
          }
        }
      } else if (action === 'remove' && groupSettings.goodbye) {
        try {
          const target = await resolveJoinLeaveTarget(sock, participant, participantJid, groupMetadata);
          const displayName = target.displayName;
          const profilePicUrl = target.profilePicUrl;
          const groupName = groupMetadata.subject || 'the group';
          const goodbyeMsg = fillJoinTemplate(
         
  `⎯꯭𝆭̽👤᭡᪳𓆪😂 𝐆ᴏᴏᴅʙʏᴇ @user

*⎯꯭𝆭̽😂᭡᪳𓆪 মেসেজের বন্যায় সাঁতার না জানায় লিভ নিলো...!!*

*⎯᳝֟፝֟𝐒ʜꫝʜɪɴ-♡𝐑ꫝɴꫝ♡😩🫶*`,
  {
    user: target.mentionText,
    group: groupName,
    count: groupMetadata.participants.length,
    time: new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }),
    desc: String(groupMetadata.desc || '').slice(0, 400),
    botName: config.botName,
  }
);
          
          let imageBuffer = null;

if (profilePicUrl) {
  try {
    const response = await axios.get(profilePicUrl, {
      responseType: 'arraybuffer',
      timeout: 15000,
    });

    imageBuffer = Buffer.from(response.data);
  } catch (e) {
    console.error('[Goodbye Profile Picture Error]:', e.message);
  }
}

if (imageBuffer) {
  await sendGroupCard(sock, id, {
    image: imageBuffer,
    caption: goodbyeMsg,
    mentions: target.mentions,
  }, groupMetadata);
} else {
  await sendGroupCard(sock, id, {
    text: goodbyeMsg,
    mentions: target.mentions,
  }, groupMetadata);
}
          
          
        } catch (goodbyeError) {
          console.error('Goodbye error:', goodbyeError);
          if (isTransientGroupError(goodbyeError)) return;
          const who = toMention(participantJid);
          const goodbyeMsg = fillJoinTemplate(
            groupSettings.goodbyeMessage || 'Goodbye @user 👋 We will never miss you!',
            {
              user: who.text || `@${participantNumber}`,
              group: groupMetadata.subject || 'the group',
              count: groupMetadata.participants?.length || '',
              time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
              desc: String(groupMetadata.desc || '').slice(0, 400),
              botName: config.botName,
            }
          );
          try {
            await sendGroupCard(sock, id, {
              text: goodbyeMsg,
              mentions: who.mentions.length ? who.mentions : [participantJid],
            }, groupMetadata);
          } catch (fallbackError) {
            if (!isTransientGroupError(fallbackError)) throw fallbackError;
          }
        }
      }
    }
  } catch (error) {
    // Silently handle forbidden errors and other group metadata errors
    if (error.message && (
      error.message.includes('forbidden') || 
      error.message.includes('403') ||
      error.statusCode === 403 ||
      error.output?.statusCode === 403 ||
      error.data === 403
    )) {
      // Silently skip forbidden groups
      return;
    }
    // Only log non-forbidden errors
    if (!error.message || !error.message.includes('forbidden')) {
      console.error('Error handling group update:', error);
    }
  }
};

// Detect WhatsApp group status posts (groupStatusMessage / groupStatusMessageV2)
const isGroupStatusPost = (msg, content) => {
  const unwrapped = content || getMessageContent(msg);
  return !!(
    unwrapped?.groupStatusMessage ||
    unwrapped?.groupStatusMessageV2 ||
    msg.message?.groupStatusMessage ||
    msg.message?.groupStatusMessageV2
  );
};

// Anti-group status handler
const handleAntigroupstatus = async (sock, msg, groupMetadata, content) => {
  try {
    const from = msg.key.remoteJid;
    const sender = msg.key.participant || msg.key.remoteJid;

    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antigroupstatus) return false;
    if (!isGroupStatusPost(msg, content)) return false;

    // TESTING: admins/owners not exempt — remove this block later
    // const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
    // const senderIsOwner = isOwner(sender);
    // if (senderIsAdmin || senderIsOwner) return false;

    const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
    const action = (groupSettings.antigroupstatusAction || 'delete').toLowerCase();

    let deleted = false;
    try {
      deleted = sock.revokeGroupStatus
        ? await sock.revokeGroupStatus(from, msg)
        : false;
      if (deleted) groupStatusTracker.remove(from, [msg.key.id]);
    } catch (e) {
      console.error('Failed to delete group status post:', e.message);
    }

    if (!deleted && action !== 'kick') return true;

    if (action === 'kick' && botIsAdmin) {
      try {
        await sock.groupParticipantsUpdate(from, [sender], 'remove');
        await sock.sendMessage(from, {
          text: '📵 *Anti Group Status!* @user was kicked for posting a group status.',
          mentions: [sender]
        }, { quoted: msg });
      } catch (e) {
        console.error('Failed to kick for antigroupstatus:', e);
      }
    } else if (deleted) {
      try {
        await sock.sendMessage(from, {
          text: '📵 *Anti Group Status!* Group status removed.',
          mentions: [sender]
        }, { quoted: msg });
      } catch (e) {
        console.error('Failed to notify antigroupstatus:', e);
      }
    }

    return true;
  } catch (error) {
    console.error('Error in antigroupstatus handler:', error);
    return false;
  }
};

// Antibot — detect other bots via Baileys-style message IDs (BAE5 / 3EB0)
const BOT_MSG_ID_RE = /^(BAE5|3EB0)/i;

function isBotLikeMessageId(id) {
  return typeof id === 'string' && BOT_MSG_ID_RE.test(id);
}

const handleAntibot = async (sock, msg, groupMetadata, sender) => {
  try {
    const from = msg.key.remoteJid;
    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antibot) return false;

    const msgId = msg.key?.id;
    if (!isBotLikeMessageId(msgId)) return false;

    // Ignore protocol / empty envelopes
    const unwrapped = getMessageContent(msg);
    if (!unwrapped) return false;
    const keys = Object.keys(unwrapped).filter(
      (k) => !['protocolMessage', 'senderKeyDistributionMessage', 'messageContextInfo'].includes(k)
    );
    if (!keys.length) return false;

    const who = sender || msg.key.participant || msg.key.remoteJid;
    if (isBotJid(who, sock)) return false;

    const senderIsAdmin = await isAdmin(sock, who, from, groupMetadata);
    const senderIsOwner = isOwner(who);
    if (senderIsAdmin || senderIsOwner) return false;

    const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
    if (!botIsAdmin) {
      console.warn('[antibot] bot is not admin — cannot enforce');
      return false;
    }

    const action = (groupSettings.antibotAction || 'warn').toLowerCase();
    console.log(`[antibot] hit id=${msgId} sender=${who} action=${action}`);

    try {
      await sock.sendMessage(from, { delete: msg.key });
    } catch (e) {
      console.error('[antibot] delete failed:', e.message);
    }

    const maxWarnings = config.maxWarnings || 3;

    if (action === 'kick') {
      try {
        await sock.groupParticipantsUpdate(from, [who], 'remove');
        await sock.sendMessage(from, {
          text: `🤖 *Antibot!* @${who.split('@')[0]} was kicked (bot activity detected).`,
          mentions: [who],
        });
      } catch (e) {
        console.error('[antibot] kick failed:', e.message);
      }
    } else {
      // warn (default)
      const result = database.addWarning(from, who, 'Bot activity');
      if (result.count >= maxWarnings) {
        try {
          await sock.groupParticipantsUpdate(from, [who], 'remove');
          database.clearWarnings(from, who);
          await sock.sendMessage(from, {
            text: `🤖 *Antibot!* @${who.split('@')[0]} was kicked after ${maxWarnings} bot warnings.`,
            mentions: [who],
          });
        } catch (e) {
          console.error('[antibot] kick after warn failed:', e.message);
        }
      } else {
        await sock.sendMessage(from, {
          text: `⚠️ *Antibot!* @${who.split('@')[0]} warning ${result.count}/${maxWarnings} — bot activity detected.`,
          mentions: [who],
        });
      }
    }

    return true;
  } catch (error) {
    console.error('Error in antibot handler:', error);
    return false;
  }
};

// Antispam — 5 messages in 8s, or the same text 3 times in a row
const SPAM_WINDOW_MS = 8000;
const SPAM_MAX = 5;
const SPAM_REPEAT = 3;
const SPAM_COOLDOWN_MS = 15000;
const spamBuckets = new Map();
const spamCooldown = new Map();

function spamTextOf(content) {
  if (!content) return '';
  const text =
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    '';
  return String(text).trim().toLowerCase();
}

function noteSpam(group, sender, text) {
  const key = `${group}|${sender}`;
  const now = Date.now();
  const list = (spamBuckets.get(key) || []).filter((row) => now - row.t < SPAM_WINDOW_MS);
  list.push({ t: now, text });
  spamBuckets.set(key, list);
  const burst = list.length >= SPAM_MAX;
  const tail = list.slice(-SPAM_REPEAT);
  const repeat = !!text && tail.length >= SPAM_REPEAT && tail.every((row) => row.text === text);
  return { key, hit: burst || repeat };
}

const handleAntispam = async (sock, msg, groupMetadata, sender, content) => {
  try {
    const from = msg.key.remoteJid;
    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antiSpam) return false;

    const unwrapped = content || getMessageContent(msg);
    if (!unwrapped) return false;
    const keys = Object.keys(unwrapped).filter(
      (k) => !['protocolMessage', 'senderKeyDistributionMessage', 'messageContextInfo'].includes(k)
    );
    if (!keys.length) return false;

    const who = sender || msg.key.participant || msg.key.remoteJid;
    if (isBotJid(who, sock)) return false;

    const senderIsAdmin = await isAdmin(sock, who, from, groupMetadata);
    const senderIsOwner = isOwner(who);
    if (senderIsAdmin || senderIsOwner) return false;

    const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
    if (!botIsAdmin) {
      console.warn('[antispam] bot is not admin — cannot enforce');
      return false;
    }

    const { key, hit } = noteSpam(from, who, spamTextOf(unwrapped));
    if (!hit) return false;

    try {
      await sock.sendMessage(from, { delete: msg.key });
    } catch (e) {
      console.error('[antispam] delete failed:', e.message);
    }

    const now = Date.now();
    if ((spamCooldown.get(key) || 0) > now) return true;
    spamCooldown.set(key, now + SPAM_COOLDOWN_MS);

    const action = (groupSettings.antiSpamAction || 'warn').toLowerCase();
    const maxWarnings = config.maxWarnings || 3;
    console.log(`[antispam] hit sender=${who} action=${action}`);

    if (action === 'kick') {
      spamBuckets.delete(key);
      try {
        await sock.groupParticipantsUpdate(from, [who], 'remove');
        await sock.sendMessage(from, {
          text: `🚫 *Antispam!* @${who.split('@')[0]} was kicked (message burst).`,
          mentions: [who],
        });
      } catch (e) {
        console.error('[antispam] kick failed:', e.message);
      }
    } else {
      const result = database.addWarning(from, who, 'Spam');
      if (result.count >= maxWarnings) {
        spamBuckets.delete(key);
        try {
          await sock.groupParticipantsUpdate(from, [who], 'remove');
          database.clearWarnings(from, who);
          await sock.sendMessage(from, {
            text: `🚫 *Antispam!* @${who.split('@')[0]} was kicked after ${maxWarnings} spam warnings.`,
            mentions: [who],
          });
        } catch (e) {
          console.error('[antispam] kick after warn failed:', e.message);
        }
      } else {
        await sock.sendMessage(from, {
          text: `⚠️ *Antispam!* @${who.split('@')[0]} warning ${result.count}/${maxWarnings} — slow down.`,
          mentions: [who],
        });
      }
    }

    return true;
  } catch (error) {
    console.error('Error in antispam handler:', error);
    return false;
  }
};

// Antibadword handler
const handleAntibadword = async (sock, msg, groupMetadata, userMessage, sender) => {
  try {
    const from = msg.key.remoteJid;
    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antibadword) return false;
    if (!containsBadWord(userMessage)) return false;

    const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
    const senderIsOwner = isOwner(sender);
    if (senderIsAdmin || senderIsOwner) return false;

    const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
    if (!botIsAdmin) return false;

    try {
      await sock.sendMessage(from, { delete: msg.key });
    } catch (e) {
      console.error('Failed to delete badword message:', e);
      return false;
    }

    const action = (groupSettings.antibadwordAction || 'delete').toLowerCase();
    const maxWarnings = config.maxWarnings || 3;

    if (action === 'kick') {
      try {
        await sock.groupParticipantsUpdate(from, [sender], 'remove');
        await sock.sendMessage(from, {
          text: '🚫 *Antibadword!* @user was kicked for using bad words.',
          mentions: [sender],
        }, { quoted: msg });
      } catch (e) {
        console.error('Failed to kick for antibadword:', e);
      }
    } else if (action === 'warn') {
      const result = database.addWarning(from, sender, 'Bad words');
      if (result.count >= maxWarnings) {
        try {
          await sock.groupParticipantsUpdate(from, [sender], 'remove');
          database.clearWarnings(from, sender);
          await sock.sendMessage(from, {
            text: `🚫 *Antibadword!* @user was kicked after ${maxWarnings} warnings.`,
            mentions: [sender],
          }, { quoted: msg });
        } catch (e) {
          console.error('Failed to kick after antibadword warnings:', e);
        }
      } else {
        await sock.sendMessage(from, {
          text: `⚠️ *Antibadword!* @user warning ${result.count}/${maxWarnings} for bad words.`,
          mentions: [sender],
        }, { quoted: msg });
      }
    } else {
      const sticker = await getAntibadwordSticker();
      if (sticker) {
        await sock.sendMessage(from, { sticker }, { quoted: msg });
      }
    }

    return true;
  } catch (error) {
    console.error('Error in antibadword handler:', error);
    return false;
  }
};

// Antisticker handler
const handleAntisticker = async (sock, msg, groupMetadata, content) => {
  try {
    const from = msg.key.remoteJid;
    const sender = msg.key.participant || msg.key.remoteJid;

    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antisticker) return false;

    const unwrapped = content || getMessageContent(msg);
    const isSticker = !!(unwrapped?.stickerMessage || msg.message?.stickerMessage);
    if (!isSticker) return false;

    const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
    const senderIsOwner = isOwner(sender);
    if (senderIsAdmin || senderIsOwner) return false;

    const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
    const action = (groupSettings.antistickerAction || 'delete').toLowerCase();

    try {
      await sock.sendMessage(from, { delete: msg.key });
    } catch (e) {
      console.error('Failed to delete sticker for antisticker:', e);
    }

    if (action === 'kick' && botIsAdmin) {
      try {
        await sock.groupParticipantsUpdate(from, [sender], 'remove');
      } catch (e) {
        console.error('Failed to kick for antisticker:', e);
      }
    }

    return true;
  } catch (error) {
    console.error('Error in antisticker handler:', error);
    return false;
  }
};

// Antilink handler
const handleAntilink = async (sock, msg, groupMetadata) => {
  try {
    const from = msg.key.remoteJid;
    const sender = msg.key.participant || msg.key.remoteJid;
    
    const groupSettings = database.getGroupSettings(from);
    if (!groupSettings.antilink) return;
    
    if (msgHasLink(msg)) {
              const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
      const senderIsOwner = isOwner(sender);
      
      if (senderIsAdmin || senderIsOwner) return;
      
      const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
      const action = (groupSettings.antilinkAction || 'delete').toLowerCase();
      
      if (action === 'kick' && botIsAdmin) {
        try {
          await sock.sendMessage(from, { delete: msg.key });
          await sock.groupParticipantsUpdate(from, [sender], 'remove');
          await sock.sendMessage(from, { 
            text: `🔗 Anti-link triggered. Link removed.`,
            mentions: [sender]
          }, { quoted: msg });
        } catch (e) {
          console.error('Failed to kick for antilink:', e);
        }
      } else {
        // Default: delete message
        try {
          await sock.sendMessage(from, { delete: msg.key });
          await sock.sendMessage(from, { 
            text: `🔗 Anti-link triggered. Link removed.`,
            mentions: [sender]
          }, { quoted: msg });
        } catch (e) {
          console.error('Failed to delete message for antilink:', e);
        }
      }
    }
  } catch (error) {
    console.error('Error in antilink handler:', error);
  }
};


// Anti-group mention handler
const handleAntigroupmention = async (sock, msg, groupMetadata) => {
  try {
    const from = msg.key.remoteJid;
    const sender = msg.key.participant || msg.key.remoteJid;
    
    const groupSettings = database.getGroupSettings(from);
    
    // Debug logging to confirm handler is being called
    if (groupSettings.antigroupmention) {
      // Debug log removed
      // Log simplified message info instead of full structure to avoid huge logs
      // Debug log removed
    }
    
    if (!groupSettings.antigroupmention) return;
    
    // Check if this is a forwarded status message that mentions the group
    // Comprehensive detection for various status mention message types
    let isForwardedStatus = false;
    
    if (msg.message) {
      // Direct checks for known status mention message types
      isForwardedStatus = isForwardedStatus || !!msg.message.groupStatusMentionMessage;
      isForwardedStatus = isForwardedStatus || 
        (msg.message.protocolMessage && msg.message.protocolMessage.type === 25); // STATUS_MENTION_MESSAGE
      
      // Check for forwarded newsletter info in various message types
      isForwardedStatus = isForwardedStatus || 
        (msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo && 
         msg.message.extendedTextMessage.contextInfo.forwardedNewsletterMessageInfo);
      isForwardedStatus = isForwardedStatus || 
        (msg.message.conversation && msg.message.contextInfo && 
         msg.message.contextInfo.forwardedNewsletterMessageInfo);
      isForwardedStatus = isForwardedStatus || 
        (msg.message.imageMessage && msg.message.imageMessage.contextInfo && 
         msg.message.imageMessage.contextInfo.forwardedNewsletterMessageInfo);
      isForwardedStatus = isForwardedStatus || 
        (msg.message.videoMessage && msg.message.videoMessage.contextInfo && 
         msg.message.videoMessage.contextInfo.forwardedNewsletterMessageInfo);
      isForwardedStatus = isForwardedStatus || 
        (msg.message.contextInfo && msg.message.contextInfo.forwardedNewsletterMessageInfo);
      
      // Generic check for any forwarded message
      if (msg.message.contextInfo) {
        const ctx = msg.message.contextInfo;
        isForwardedStatus = isForwardedStatus || !!ctx.isForwarded;
        isForwardedStatus = isForwardedStatus || !!ctx.forwardingScore;
        // Additional check for forwarded status specifically
        isForwardedStatus = isForwardedStatus || !!ctx.quotedMessageTimestamp;
      }
      
      // Additional checks for forwarded messages
      if (msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo) {
        const extCtx = msg.message.extendedTextMessage.contextInfo;
        isForwardedStatus = isForwardedStatus || !!extCtx.isForwarded;
        isForwardedStatus = isForwardedStatus || !!extCtx.forwardingScore;
      }
    }
    
    // Additional debug logging for detection
    if (groupSettings.antigroupmention) {
      // Debug log removed
    }
    
    // Additional debug logging to help identify message structure
    if (groupSettings.antigroupmention) {
      // Debug log removed
      // Debug log removed
      if (msg.message) {
        // Debug log removed
        // Log specific message types that might indicate a forwarded status
        if (msg.message.protocolMessage) {
          // Debug log removed
        }
        if (msg.message.contextInfo) {
          // Debug log removed
        }
        if (msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo) {
          // Debug log removed
        }
      }
    }
    
    // Debug logging for detection
    if (groupSettings.antigroupmention) {
      // Debug log removed
    }
    
    if (isForwardedStatus) {
      if (groupSettings.antigroupmention) {
        // Process forwarded status message
      }
      
      const senderIsAdmin = await isAdmin(sock, sender, from, groupMetadata);
      const senderIsOwner = isOwner(sender);
      
      if (groupSettings.antigroupmention) {
        // Debug log removed
      }
      
      // Don't act on admins or owners
      if (senderIsAdmin || senderIsOwner) return;
      
      const botIsAdmin = await isBotAdmin(sock, from, groupMetadata);
      const action = (groupSettings.antigroupmentionAction || 'delete').toLowerCase();
      
      if (groupSettings.antigroupmention) {
        // Debug log removed
      }
      
      if (action === 'kick' && botIsAdmin) {
        try {
          if (groupSettings.antigroupmention) {
            // Delete and kick user
          }
          await sock.sendMessage(from, { delete: msg.key });
          await sock.groupParticipantsUpdate(from, [sender], 'remove');
          // Silent removal
        } catch (e) {
          console.error('Failed to kick for antigroupmention:', e);
        }
      } else {
        // Default: delete message
        try {
          if (groupSettings.antigroupmention) {
            // Delete message
          }
          await sock.sendMessage(from, { delete: msg.key });
          // Silent deletion
        } catch (e) {
          console.error('Failed to delete message for antigroupmention:', e);
        }
      }
    } else if (groupSettings.antigroupmention) {
      // Debug log removed
    }
  } catch (error) {
    console.error('Error in antigroupmention handler:', error);
  }
};


// Anti-call feature initializer
const initializeAntiCall = (sock) => {
  // Anti-call feature - reject and block incoming calls
  sock.ev.on('call', async (calls) => {
    try {
      // Reload config to get fresh settings
      delete require.cache[require.resolve('./config')];
      const config = require('./config');
      
      if (!config.defaultGroupSettings.anticall) return;

      for (const call of calls) {
        if (call.status === 'offer') {
          // Reject the call
          await sock.rejectCall(call.id, call.from);

          // Block the caller
          await sock.updateBlockStatus(call.from, 'block');

          // Notify user
          await sock.sendMessage(call.from, {
            text: '🚫 Calls are not allowed. You have been blocked.'
          });
        }
      }
    } catch (err) {
      console.error('[ANTICALL ERROR]', err);
    }
  });
};

module.exports = {
  handleMessage,
  handleGroupUpdate,
  handleAntilink,
  handleAntibadword,
  handleAntisticker,
  handleAntibot,
  handleAntispam,
  handleAntigroupstatus,
  handleAntigroupmention,
  initializeAntiCall,
  isOwner,
  isAdmin,
  isBotAdmin,
  isMod,
  isBotLikeMessageId,
  getGroupMetadata,
  peekGroupMetadata,
  findParticipant
};
