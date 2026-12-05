const fs = require('fs');
const path = require('path');
const config = require('./config');
const { flushAll } = require('./db');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');

const BACKUP_INTERVAL_HOURS = 24;
const MAX_BACKUP_BYTES = 7 * 1024 * 1024;

function collectBackup(guildName) {
  const dataDir = path.join(__dirname, 'data');
  const backup = { exportedAt: new Date().toISOString(), guild: guildName, files: {} };

  if (fs.existsSync(dataDir)) {
    for (const file of fs.readdirSync(dataDir)) {
      if (!file.endsWith('.json')) continue;
      try {
        backup.files[file] = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
      } catch {}
    }
  }

  return backup;
}

async function sendBackupToLogs(client, guild) {
  const logsChId = config.CHANNELS.ADMIN_LOGS;
  if (!logsChId) return;

  const logsCh = guild.channels.cache.get(logsChId) || await client.channels.fetch(logsChId).catch(() => null);
  if (!logsCh || !logsCh.isTextBased()) return;

  await flushAll();
  const backup = collectBackup(guild.name);
  const buffer = Buffer.from(JSON.stringify(backup, null, 2), 'utf8');

  if (buffer.length > MAX_BACKUP_BYTES) {
    console.warn('\u26a0\ufe0f \u0410\u0432\u0442\u043e\u0431\u044d\u043a\u0430\u043f \u043f\u0440\u043e\u043f\u0443\u0449\u0435\u043d: \u0431\u0430\u0437\u0430 \u0434\u0430\u043d\u043d\u044b\u0445 \u0441\u043b\u0438\u0448\u043a\u043e\u043c \u0431\u043e\u043b\u044c\u0448\u0430\u044f \u0434\u043b\u044f \u0432\u043b\u043e\u0436\u0435\u043d\u0438\u044f Discord.');
    return;
  }

  const attachment = new AttachmentBuilder(buffer, {
    name: `auto_backup_${new Date().toISOString().slice(0, 10)}.json`
  });

  const embed = new EmbedBuilder()
    .setTitle('\ud83d\udcbe \u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0431\u044d\u043a\u0430\u043f \u0431\u0430\u0437\u044b \u0434\u0430\u043d\u043d\u044b\u0445')
    .setColor('#5865F2')
    .addFields(
      { name: '\ud83d\udcc1 \u0424\u0430\u0439\u043b\u043e\u0432 \u0432 \u0430\u0440\u0445\u0438\u0432\u0435', value: `**${Object.keys(backup.files).length}**`, inline: true },
      { name: '\ud83d\udce6 \u0420\u0430\u0437\u043c\u0435\u0440', value: `**${(buffer.length / 1024).toFixed(1)} \u041a\u0411**`, inline: true }
    )
    .setTimestamp();

  await logsCh.send({ embeds: [embed], files: [attachment] }).catch(err =>
    console.error('\u274c \u041e\u0448\u0438\u0431\u043a\u0430 \u043e\u0442\u043f\u0440\u0430\u0432\u043a\u0438 \u0430\u0432\u0442\u043e\u0431\u044d\u043a\u0430\u043f\u0430:', err)
  );
}

function setupAutoBackup(client) {
  client.once('clientReady', async () => {
    const guild = client.guilds.cache.get(config.GUILD_ID);
    if (!guild) return;

    await sendBackupToLogs(client, guild).catch(() => {});
    setInterval(() => sendBackupToLogs(client, guild).catch(() => {}), BACKUP_INTERVAL_HOURS * 60 * 60 * 1000);
    console.log(`\ud83d\udcbe \u0410\u0432\u0442\u043e\u0431\u044d\u043a\u0430\u043f \u0431\u0430\u0437\u044b \u0434\u0430\u043d\u043d\u044b\u0445 \u0437\u0430\u043f\u0443\u0449\u0435\u043d (\u043a\u0430\u0436\u0434\u044b\u0435 ${BACKUP_INTERVAL_HOURS} \u0447. \u0432 \u0430\u0434\u043c\u0438\u043d-\u043b\u043e\u0433\u0438)`);
  });
}

module.exports = { setupAutoBackup, sendBackupToLogs, collectBackup };
