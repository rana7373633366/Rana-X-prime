
/**
 * Auto Mood - Automatically sends random mood replies
 */

const database = require('../../database');

module.exports = {
  name: 'automood',
  aliases: ['moodauto'],
  category: 'admin',
  description: 'Enable or disable automatic mood replies',
  usage: '.automood on/off',
  groupOnly: true,
  adminOnly: true,

  async execute(sock, msg, args, extra) {
    const { from, reply } = extra;

    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      database.updateGroupSettings(from, {
        autoMood: true
      });

      return reply(
        '💗 *Auto Mood চালু করা হয়েছে!*\n\n' +
        '🌸 প্রতি ৫টি মেম্বার মেসেজের পর একটি র‍্যান্ডম মুড রিপ্লাই পাঠানো হবে।'
      );
    }

    if (action === 'off') {
      database.updateGroupSettings(from, {
        autoMood: false
      });

      return reply(
        '💔 *Auto Mood বন্ধ করা হয়েছে!*'
      );
    }

    const settings = database.getGroupSettings(from);

    return reply(
      '🌸 *AUTO MOOD SETTINGS*\n\n' +
      `📌 Status: ${settings.autoMood ? '✅ ON' : '❌ OFF'}\n\n` +
      '🔹 চালু করতে: *.automood on*\n' +
      '🔹 বন্ধ করতে: *.automood off*'
    );
  }
};
