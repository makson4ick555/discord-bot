const config = require('./config');
const { getJson, saveJson } = require('./db');
const { EmbedBuilder, AuditLogEvent } = require('discord.js');

const raidTracker = new Map();

function trackAntiRaid(guild, executorId, actionName, limit = 3, windowMs = 60000) {
  if (!executorId || executorId === guild.client.user.id || executorId === guild.ownerId) return;
  if (Array.isArray(config.OWNER_IDS) && config.OWNER_IDS.includes(executorId)) return;

  const key = `${guild.id}:${executorId}:${actionName}`;
  const now = Date.now();
  const timestamps = (raidTracker.get(key) || []).filter(t => now - t < windowMs);
  timestamps.push(now);
  raidTracker.set(key, timestamps);

  if (timestamps.length === limit) {
    const adminCh = guild.channels.cache.get(config.CHANNELS.ADMIN_LOGS);
    if (adminCh) {
      const alert = new EmbedBuilder()
        .setTitle('🚨 СРАБОТАЛА ЗАЩИТА ANTI-RAID!')
        .setColor('#992D22')
        .setDescription(
          `Пользователь <@${executorId}> (\`${executorId}\`) совершил подозрительно много действий!\n\n` +
          `⚠️ **Действие:** ${actionName} (**${limit}+ раз за 1 минуту**)\n` +
          `Проверьте его права в настройках ролей и при необходимости снимите роль!`
        )
        .setTimestamp();

      const ping = config.ROLES.HIGH_STAFF ? `<@&${config.ROLES.HIGH_STAFF}> ` : '';
      adminCh.send({ content: `${ping}🚨 ВНИМАНИЕ!`, embeds: [alert] }).catch(() => {});
    }
  }
}

function updateLastSeen(userId) {
  if (!userId) return;
  const act = getJson('activity_data.json', {});
  act[userId] = { lastSeen: Date.now() };
  saveJson('activity_data.json', act);
}

function setupLogs(client) {
  const sendLog = async (guild, embed, isAdmin = false) => {
    try {
      const channelId = isAdmin ? config.CHANNELS.ADMIN_LOGS : config.CHANNELS.SERVER_LOGS;
      if (!channelId) return;
      const logChannel = guild.channels.cache.get(channelId);
      if (logChannel && logChannel.isTextBased()) {
        await logChannel.send({ embeds: [embed] });
      }
    } catch (err) {
      console.error('Ошибка отправки лога:', err);
    }
  };

  const getExecutor = async (guild, type, targetId) => {
    try {
      const fetchedLogs = await guild.fetchAuditLogs({ limit: 3, type });
      const entry = fetchedLogs.entries.find(e => e.target?.id === targetId && (Date.now() - e.createdTimestamp) < 5000);
      return entry ? entry.executor : null;
    } catch {
      return null;
    }
  };

  // ==================== 1. УЧАСТНИКИ (ВХОД / ВЫХОД / БАН) ====================
  client.on('guildMemberAdd', async (member) => {
    if (member.user.bot) return;
    updateLastSeen(member.id);

    const createdAt = Math.floor(member.user.createdTimestamp / 1000);
    const embed = new EmbedBuilder()
      .setTitle('📥 Новый участник на сервере')
      .setColor('#2ECC71')
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: '👤 Пользователь', value: `<@${member.id}> (${member.user.tag})`, inline: true },
        { name: '🆔 ID', value: `\`${member.id}\``, inline: true },
        { name: '📅 Аккаунт создан', value: `<t:${createdAt}:R>`, inline: true }
      )
      .setTimestamp();
    await sendLog(member.guild, embed);
  });

  client.on('guildMemberRemove', async (member) => {
    if (member.user.bot) return;
    const roles = member.roles.cache.filter(r => r.id !== member.guild.id).map(r => `<@&${r.id}>`).join(' ') || 'Нет ролей';

    const embed = new EmbedBuilder()
      .setTitle('📤 Участник покинул сервер')
      .setColor('#E74C3C')
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: '👤 Пользователь', value: `<@${member.id}> (${member.user.tag})`, inline: true },
        { name: '🆔 ID', value: `\`${member.id}\``, inline: true },
        { name: '🎭 Были роли', value: roles.slice(0, 1024), inline: false }
      )
      .setTimestamp();
    await sendLog(member.guild, embed);
  });

  client.on('guildBanAdd', async (ban) => {
    const executor = await getExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    if (executor) trackAntiRaid(ban.guild, executor.id, 'Массовый бан участников', 3);

    const embed = new EmbedBuilder()
      .setTitle('🔨 Участник ЗАБАНЕН')
      .setColor('#992D22')
      .addFields(
        { name: '👤 Нарушитель', value: `${ban.user.tag} (\`${ban.user.id}\`)`, inline: true },
        { name: '👮 Забанил', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true },
        { name: '📝 Причина', value: ban.reason || 'Не указана', inline: false }
      )
      .setTimestamp();
    await sendLog(ban.guild, embed, true);
  });

  client.on('guildBanRemove', async (ban) => {
    const executor = await getExecutor(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
    const embed = new EmbedBuilder()
      .setTitle('🕊 Участник РАЗБАНЕН')
      .setColor('#2ECC71')
      .addFields(
        { name: '👤 Пользователь', value: `${ban.user.tag} (\`${ban.user.id}\`)`, inline: true },
        { name: '👮 Разбанил', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true }
      )
      .setTimestamp();
    await sendLog(ban.guild, embed, true);
  });

  // ==================== 2. РОЛИ И НИКНЕЙМЫ ====================
  client.on('guildMemberUpdate', async (oldMember, newMember) => {
    if (oldMember.nickname !== newMember.nickname) {
      const executor = await getExecutor(newMember.guild, AuditLogEvent.MemberUpdate, newMember.id);
      const embed = new EmbedBuilder()
        .setTitle('✏️ Изменён никнейм')
        .setColor('#3498DB')
        .addFields(
          { name: '👤 Участник', value: `<@${newMember.id}>`, inline: true },
          { name: '👮 Изменил', value: executor ? `<@${executor.id}>` : 'Сам / Бот', inline: true },
          { name: 'Было ➔ Стало', value: `\`${oldMember.nickname || oldMember.user.username}\` ➔ \`${newMember.nickname || newMember.user.username}\``, inline: false }
        )
        .setTimestamp();
      await sendLog(newMember.guild, embed);
    }

    const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
    const removedRoles = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));

    if (addedRoles.size > 0 || removedRoles.size > 0) {
      const executor = await getExecutor(newMember.guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
      const embed = new EmbedBuilder()
        .setTitle('🎭 Изменение ролей участника')
        .setColor('#9B59B6')
        .addFields(
          { name: '👤 Участник', value: `<@${newMember.id}>`, inline: true },
          { name: '👮 Изменил', value: executor ? `<@${executor.id}>` : 'Бот / Система', inline: true }
        )
        .setTimestamp();

      if (addedRoles.size > 0) embed.addFields({ name: '➕ Выданы роли', value: addedRoles.map(r => `<@&${r.id}>`).join(' '), inline: false });
      if (removedRoles.size > 0) embed.addFields({ name: '➖ Сняты роли', value: removedRoles.map(r => `<@&${r.id}>`).join(' '), inline: false });

      await sendLog(newMember.guild, embed, true);
    }
  });

  // ==================== 3. СООБЩЕНИЯ И ОТСЛЕЖИВАНИЕ АКТИВА ====================
  client.on('messageCreate', (message) => {
    if (!message.guild || message.author.bot) return;
    updateLastSeen(message.author.id);
  });

  client.on('messageDelete', async (message) => {
    if (!message.guild || message.author?.bot) return;
    if (!message.content && message.attachments.size === 0) return;

    const embed = new EmbedBuilder()
      .setTitle('🗑 Сообщение удалено')
      .setColor('#E67E22')
      .addFields(
        { name: '👤 Автор', value: message.author ? `<@${message.author.id}> (${message.author.tag})` : 'Неизвестно', inline: true },
        { name: '💬 Канал', value: `<#${message.channel.id}>`, inline: true },
        { name: '📝 Текст сообщения', value: (message.content || '*Только вложение/картинка*').slice(0, 1024), inline: false }
      )
      .setTimestamp();

    if (message.attachments.size > 0) {
      embed.addFields({ name: '📎 Вложения', value: message.attachments.map(a => a.url).join('\n').slice(0, 1024), inline: false });
    }
    await sendLog(message.guild, embed);
  });

  client.on('messageUpdate', async (oldMessage, newMessage) => {
    if (!newMessage.guild || newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;

    const embed = new EmbedBuilder()
      .setTitle('📝 Сообщение отредактировано')
      .setColor('#F1C40F')
      .addFields(
        { name: '👤 Автор', value: `<@${newMessage.author.id}>`, inline: true },
        { name: '💬 Канал', value: `<#${newMessage.channel.id}> ([Перейти](${newMessage.url}))`, inline: true },
        { name: 'Было', value: (oldMessage.content || '*Пусто*').slice(0, 1024), inline: false },
        { name: 'Стало', value: (newMessage.content || '*Пусто*').slice(0, 1024), inline: false }
      )
      .setTimestamp();
    await sendLog(newMessage.guild, embed);
  });

    // ==================== 4. ГОЛОСОВЫЕ КАНАЛЫ ====================
  client.on('voiceStateUpdate', async (oldState, newState) => {
    const member = newState.member || oldState.member;
    if (!member || member.user.bot) return;
    updateLastSeen(member.id);

    const embed = new EmbedBuilder().setTimestamp();

    if (!oldState.channelId && newState.channelId) {
      embed.setTitle('🔊 Зашёл в голосовой канал')
        .setColor('#2ECC71')
        .setDescription(`**Участник:** <@${member.id}>\n**Канал:** <#${newState.channelId}>`);
      await sendLog(member.guild, embed);
    } else if (oldState.channelId && !newState.channelId) {
      embed.setTitle('🔇 Вышел из голосового канала')
        .setColor('#E74C3C')
        .setDescription(`**Участник:** <@${member.id}>\n**Канал:** <#${oldState.channelId}>`);
      await sendLog(member.guild, embed);
    } else if (oldState.channelId !== newState.channelId) {
      embed.setTitle('🔀 Перешёл в другой голосовой канал')
        .setColor('#3498DB')
        .setDescription(`**Участник:** <@${member.id}>\n**Откуда:** <#${oldState.channelId}> ➔ **Куда:** <#${newState.channelId}>`);
      await sendLog(member.guild, embed);
    }
  });

  // ==================== 5. КАНАЛЫ И РОЛИ СЕРВЕРА (АДМИН-ЛОГИ + ANTI-RAID) ====================
  client.on('channelCreate', async (channel) => {
    if (!channel.guild) return;
    const executor = await getExecutor(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
    if (executor) trackAntiRaid(channel.guild, executor.id, 'Создание каналов', 3);

    const embed = new EmbedBuilder()
      .setTitle('➕ Создан канал')
      .setColor('#2ECC71')
      .addFields(
        { name: '📢 Канал', value: `${channel.name} (\`${channel.id}\`)`, inline: true },
        { name: '👮 Создал', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true }
      )
      .setTimestamp();
    await sendLog(channel.guild, embed, true);
  });

  client.on('channelDelete', async (channel) => {
    if (!channel.guild) return;
    const executor = await getExecutor(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
    if (executor) trackAntiRaid(channel.guild, executor.id, 'Удаление каналов', 3);

    const embed = new EmbedBuilder()
      .setTitle('➖ Удалён канал')
      .setColor('#E74C3C')
      .addFields(
        { name: '📢 Канал', value: `${channel.name} (\`${channel.id}\`)`, inline: true },
        { name: '👮 Удалил', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true }
      )
      .setTimestamp();
    await sendLog(channel.guild, embed, true);
  });

  client.on('roleCreate', async (role) => {
    const executor = await getExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
    if (executor) trackAntiRaid(role.guild, executor.id, 'Создание ролей', 3);

    const embed = new EmbedBuilder()
      .setTitle('🆕 Создана роль на сервере')
      .setColor('#2ECC71')
      .addFields(
        { name: '🎭 Роль', value: `<@&${role.id}> (${role.name})`, inline: true },
        { name: '👮 Создал', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true }
      )
      .setTimestamp();
    await sendLog(role.guild, embed, true);
  });

  client.on('roleDelete', async (role) => {
    const executor = await getExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
    if (executor) trackAntiRaid(role.guild, executor.id, 'Удаление ролей', 3);

    const embed = new EmbedBuilder()
      .setTitle('🗑 Удалена роль с сервера')
      .setColor('#E74C3C')
      .addFields(
        { name: '🎭 Роль', value: `${role.name} (\`${role.id}\`)`, inline: true },
        { name: '👮 Удалил', value: executor ? `<@${executor.id}>` : 'Неизвестно', inline: true }
      )
      .setTimestamp();
    await sendLog(role.guild, embed, true);
  });

  console.log('📜 Модуль полного логирования и Anti-Raid успешно подключён!');
}

module.exports = { setupLogs };
