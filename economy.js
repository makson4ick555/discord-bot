const config = require('./config');
const settings = require('./settings');
const { getJson, saveJson } = require('./db');
const { getCustomPanels, saveCustomPanels } = require('./panel_manager');
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits
} = require('discord.js');

let voiceIntervalId = null;

function loadEconomy() {
  return getJson('economy_data.json', {});
}

function saveEconomy(data) {
  saveJson('economy_data.json', data);
}

function getUserStats(data, userId) {
  if (!data[userId]) data[userId] = { points: 0, voiceMinutes: 0, eventsCount: 0 };
  if (data[userId].eventsCount === undefined) data[userId].eventsCount = 0;
  return data[userId];
}

function formatVoiceTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours} ч. ${mins} мин.`;
}

function isEconomyStaff(member) {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  return settings.getAccessRoles('ECONOMY_STAFF').some(r => member.roles.cache.has(r));
}

function buildModalFromFields(customId, title, fieldsList) {
  const modal = new ModalBuilder().setCustomId(customId).setTitle(title.slice(0, 45));
  const rows = (fieldsList || []).slice(0, 5).map(f =>
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId(f.id)
        .setLabel(f.label.slice(0, 45))
        .setPlaceholder((f.placeholder || '').slice(0, 100))
        .setStyle(f.style === 'PARAGRAPH' ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(f.required !== false)
    )
  );
  return modal.addComponents(...rows);
}

const economyCommands = [
  new SlashCommandBuilder()
    .setName('панель_баллов')
    .setDescription('Отправить панель для сдачи отчётов на баллы и просмотра топа')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('панель_магазина')
    .setDescription('Отправить панель магазина наград за баллы')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('панель_выплат')
    .setDescription('Отправить панель для подачи заявок на денежную выплату / премию')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('топ_баллов')
    .setDescription('Показать топ-15 участников семьи по баллам и онлайну в войсе'),
  new SlashCommandBuilder()
    .setName('выдать_баллы')
    .setDescription('Выдать или списать баллы участнику')
    .addUserOption(opt => opt.setName('участник').setDescription('Кому изменить баланс').setRequired(true))
    .addIntegerOption(opt => opt.setName('количество').setDescription('Сколько баллов (минус для списания, например -50)').setRequired(true))
    .addStringOption(opt => opt.setName('причина').setDescription('Причина начисления/списания').setRequired(true))
];

function startVoicePointsTracker(client) {
  if (voiceIntervalId) clearInterval(voiceIntervalId);

  const voiceCfg = settings.ECONOMY.voice;
  const intervalMs = Math.max(1, voiceCfg.CHECK_INTERVAL_MINUTES) * 60 * 1000;

  voiceIntervalId = setInterval(() => {
    const guild = client.guilds.cache.get(config.GUILD_ID);
    if (!guild) return;

    const currentVoice = settings.ECONOMY.voice;
    const ecoData = loadEconomy();
    let updated = false;

    guild.voiceStates.cache.forEach(voiceState => {
      const member = voiceState.member;
      if (!member || member.user.bot || !voiceState.channelId) return;
      if (config.CHANNELS.AFK_VOICE && voiceState.channelId === config.CHANNELS.AFK_VOICE) return;
      if (currentVoice.IGNORE_DEAFENED && (voiceState.selfDeaf || voiceState.serverDeaf)) return;
      if (config.ROLES.FAMQ && !member.roles.cache.has(config.ROLES.FAMQ)) return;

      const userStats = getUserStats(ecoData, member.id);
      userStats.points += currentVoice.POINTS_PER_INTERVAL;
      userStats.voiceMinutes += currentVoice.CHECK_INTERVAL_MINUTES;
      updated = true;
    });

    if (updated) saveEconomy(ecoData);
  }, intervalMs);

  console.log(`🎙 Трекер баллов за войс запущен (+${voiceCfg.POINTS_PER_INTERVAL} б. каждые ${voiceCfg.CHECK_INTERVAL_MINUTES} мин.)`);
}

function buildTopEmbed(ecoData, guildName) {
  const voiceCfg = settings.ECONOMY.voice;
  const sorted = Object.entries(ecoData)
    .map(([id, stats]) => ({
      id,
      points: stats.points || 0,
      voiceMinutes: stats.voiceMinutes || 0,
      eventsCount: stats.eventsCount || 0
    }))
    .filter(u => u.points > 0 || u.voiceMinutes > 0 || u.eventsCount > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 15);

  const medals = ['🥇', '🥈', '🥉'];
  const description = sorted.length > 0
    ? sorted.map((u, idx) => `${medals[idx] || `**${idx + 1}.**`} <@${u.id}> — **${u.points} б.** *(МП: ${u.eventsCount} | войс: ${formatVoiceTime(u.voiceMinutes)})*`).join('\n')
    : '*Пока никто не заработал баллы. Будь первым!*';

  return new EmbedBuilder()
    .setTitle(`🏆 Топ-15 участников по баллам | ${guildName}`)
    .setDescription(description)
    .setColor('#F1C40F')
    .setFooter({ text: `За войс начисляется +${voiceCfg.POINTS_PER_INTERVAL} баллов каждые ${voiceCfg.CHECK_INTERVAL_MINUTES} мин.` })
    .setTimestamp();
}

async function handleEconomy(interaction, client) {
  if (interaction.isChatInputCommand() && interaction.commandName === 'панель_баллов') {
    const pCfg = settings.getPanelConfig('POINTS_PANEL');
    const voiceCfg = settings.ECONOMY.voice;
    const activitiesList = Object.values(settings.ECONOMY.activities)
      .map(a => `• **${a.label}** — \`+${a.points} баллов\` *(${a.desc})*`)
      .join('\n');

    const fullDesc =
      `${pCfg.description}\n\n**Расценки за задания:**\n${activitiesList}\n\n` +
      `**🎙 Бонус за голосовой онлайн:**\n• Нахождение в голосовых каналах семьи приносит **+${voiceCfg.POINTS_PER_INTERVAL} баллов** каждые **${voiceCfg.CHECK_INTERVAL_MINUTES} минут**!`;

    const embed = settings.applyPanelStyle(new EmbedBuilder().setDescription(fullDesc), { ...pCfg, description: undefined }, '#2ECC71');
    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('eco_select_activity')
      .setPlaceholder(pCfg.placeholder || '👇 Выбери активность...')
      .addOptions(
        Object.entries(settings.ECONOMY.activities).slice(0, 25).map(([key, info]) => ({
          label: `${info.label} (+${info.points} б.)`.slice(0, 100),
          description: (info.desc || '').slice(0, 100),
          value: key
        }))
      );

    const buttonsRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('eco_my_balance').setLabel((pCfg.buttons?.balance || '💳 Мой баланс и войс').slice(0, 80)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('eco_show_top').setLabel((pCfg.buttons?.top || '🏆 Топ по баллам').slice(0, 80)).setStyle(ButtonStyle.Primary)
    );

    const sent = await interaction.channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(selectMenu), buttonsRow] });
    const customAll = getCustomPanels();
    customAll.POINTS_PANEL = { ...(customAll.POINTS_PANEL || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель заработка баллов успешно создана!', ephemeral: true });
  }

  if (interaction.isChatInputCommand() && interaction.commandName === 'панель_магазина') {
    const sCfg = settings.getPanelConfig('SHOP_PANEL');
    const itemsList = Object.values(settings.ECONOMY.shopItems)
      .map(item => `• **${item.label}** — **${item.cost} баллов**\n  *${item.description}*`)
      .join('\n\n');

    const embed = settings.applyPanelStyle(new EmbedBuilder().setDescription(`${sCfg.description}\n\n${itemsList}`), { ...sCfg, description: undefined }, '#9B59B6');

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('eco_shop_buy')
      .setPlaceholder(sCfg.placeholder || '👇 Выбери товар...')
      .addOptions(
        Object.entries(settings.ECONOMY.shopItems).slice(0, 25).map(([key, item]) => ({
          label: `${item.label} — ${item.cost} б.`.slice(0, 100),
          description: (item.description || '').slice(0, 100),
          value: key
        }))
      );

    const btnRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('eco_my_balance').setLabel((sCfg.buttons?.balance || '💳 Проверить мой баланс').slice(0, 80)).setStyle(ButtonStyle.Secondary)
    );

    const sent = await interaction.channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(selectMenu), btnRow] });
    const customAll = getCustomPanels();
    customAll.SHOP_PANEL = { ...(customAll.SHOP_PANEL || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель магазина успешно создана!', ephemeral: true });
  }

  if (interaction.isChatInputCommand() && interaction.commandName === 'панель_выплат') {
    const payCfg = settings.getPanelConfig('PAYOUT_PANEL');
    const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...payCfg, _panelKey: 'PAYOUT_PANEL' }, '#F1C40F');
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('eco_request_payout').setLabel((payCfg.buttons?.request || '💰 Запросить выплату').slice(0, 80)).setStyle(ButtonStyle.Success)
    );

        const sent = await interaction.channel.send({ embeds: [embed], components: [row] });
    const customAll = getCustomPanels();
    customAll.PAYOUT_PANEL = { ...(customAll.PAYOUT_PANEL || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель запросов на выплату успешно создана!', ephemeral: true });
  }

  if ((interaction.isChatInputCommand() && interaction.commandName === 'топ_баллов') ||
      (interaction.isButton() && interaction.customId === 'eco_show_top')) {
    return interaction.reply({ embeds: [buildTopEmbed(loadEconomy(), interaction.guild.name)], ephemeral: interaction.isButton() });
  }

  if (interaction.isButton() && interaction.customId === 'eco_my_balance') {
    const stats = getUserStats(loadEconomy(), interaction.user.id);
    return interaction.reply({
      content:
        `💳 **Твоя статистика:**\n` +
        `• Текущий баланс: **${stats.points} баллов**\n` +
        `• Посещено сборов/МП: **${stats.eventsCount} шт.**\n` +
        `• Время в голосовых каналах: **${formatVoiceTime(stats.voiceMinutes)}**`,
      ephemeral: true
    });
  }

  if (interaction.isChatInputCommand() && interaction.commandName === 'выдать_баллы') {
    if (!isEconomyStaff(interaction.member)) {
      return interaction.reply({ content: '❌ Управлять баллами может только старший состав!', ephemeral: true });
    }
    const target = interaction.options.getUser('участник');
    const amount = interaction.options.getInteger('количество');
    const reason = interaction.options.getString('причина');

    const ecoData = loadEconomy();
    const stats = getUserStats(ecoData, target.id);
    stats.points = Math.max(0, stats.points + amount);
    saveEconomy(ecoData);

    return interaction.reply({ content: `✅ Баланс игрока <@${target.id}> изменён на **${amount > 0 ? `+${amount}` : amount} б.** (Причина: *${reason}*).\nТекущий баланс: **${stats.points} б.**` });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'eco_select_activity') {
    const actKey = interaction.values.at(0);
    const actInfo = settings.ECONOMY.activities[actKey];
    if (!actInfo) return interaction.reply({ content: '❌ Задание не найдено.', ephemeral: true });

    const pCfg = settings.getPanelConfig('POINTS_PANEL');
    return interaction.showModal(buildModalFromFields(`eco_submit_${actKey}`, `Отчёт: +${actInfo.points} баллов`, pCfg.fields));
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('eco_submit_')) {
    const actKey = interaction.customId.replace('eco_submit_', '');
    const actInfo = settings.ECONOMY.activities[actKey];
    if (!actInfo) return interaction.reply({ content: '❌ Задание не найдено.', ephemeral: true });

    const reportsChannel = client.channels.cache.get(config.CHANNELS.POINTS_REPORTS);
    if (!reportsChannel) {
      return interaction.reply({ content: '❌ Канал проверки баллов не настроен в админ-панели.', ephemeral: true });
    }

    const pCfg = settings.getPanelConfig('POINTS_PANEL');
    const answerFields = (pCfg.fields || []).map(f => ({
      name: f.label,
      value: interaction.fields.getTextInputValue(f.id) || 'Не указано',
      inline: false
    }));

    const embed = new EmbedBuilder()
      .setTitle('💎 Заявка на начисление баллов')
      .setColor('#3498DB')
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: true },
        { name: '📌 Активность', value: `${actInfo.label} (**+${actInfo.points} баллов**)`, inline: true },
        ...answerFields
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`eco_approve_${interaction.user.id}_${actInfo.points}`).setLabel(`✅ Начислить +${actInfo.points} б.`).setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`eco_reject_${interaction.user.id}`).setLabel('❌ Отклонить').setStyle(ButtonStyle.Danger)
    );

    const ping = config.ROLES.HIGH_STAFF ? `<@&${config.ROLES.HIGH_STAFF}> ` : '';
    reportsChannel.send({ content: `${ping}Новый отчёт на баллы!`, embeds: [embed], components: [row] }).catch(() => {});
    return interaction.reply({ content: '✅ Твой отчёт отправлен на проверку старшему составу!', ephemeral: true });
  }

  if (interaction.isButton() && (interaction.customId.startsWith('eco_approve_') || interaction.customId.startsWith('eco_reject_'))) {
    if (!isEconomyStaff(interaction.member)) {
      return interaction.reply({ content: '❌ Проверять отчёты на баллы может только старший состав!', ephemeral: true });
    }

    const parts = interaction.customId.split('_');
    const action = parts.at(1);
    const targetUserId = parts.at(2);

    if (action === 'approve') {
      const pointsToAdd = parseInt(parts.at(3), 10) || 0;
      const ecoData = loadEconomy();
      const stats = getUserStats(ecoData, targetUserId);
      stats.points += pointsToAdd;
      saveEconomy(ecoData);

      const approvedEmbed = EmbedBuilder.from(interaction.message.embeds.at(0))
        .setColor('#2ECC71')
        .setTitle(`✅ Начислено +${pointsToAdd} баллов`)
        .addFields({ name: '👮 Проверил', value: `<@${interaction.user.id}> (Новый баланс: **${stats.points} б.**)`, inline: false });

      await interaction.update({ content: '', embeds: [approvedEmbed], components: [] });
      client.users.fetch(targetUserId).then(u => u.send(`💎 Ваш отчёт одобрен! Начислено **+${pointsToAdd} баллов**. Ваш баланс: **${stats.points} б.**`)).catch(() => {});
    }

    if (action === 'reject') {
      const rejectedEmbed = EmbedBuilder.from(interaction.message.embeds.at(0))
        .setColor('#E74C3C')
        .setTitle('❌ Отчёт на баллы ОТКЛОНЁН')
        .addFields({ name: '👮 Отклонил', value: `<@${interaction.user.id}>`, inline: false });

      await interaction.update({ content: '', embeds: [rejectedEmbed], components: [] });
    }
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'eco_shop_buy') {
    const itemKey = interaction.values.at(0);
    const item = settings.ECONOMY.shopItems[itemKey];
    if (!item) return interaction.reply({ content: '❌ Товар не найден.', ephemeral: true });

    const ecoData = loadEconomy();
    const stats = getUserStats(ecoData, interaction.user.id);

    if (stats.points < item.cost) {
      return interaction.reply({ content: `❌ Недостаточно баллов! Нужно **${item.cost} б.**, а у тебя сейчас **${stats.points} б.**`, ephemeral: true });
    }

    if (itemKey === 'remove_warn') {
      const warnsData = getJson('warns_data.json', {});
      const currentWarns = warnsData[interaction.user.id] || 0;
      if (currentWarns <= 0) {
        return interaction.reply({ content: '⚠️ У тебя нет активных выговоров, которые можно снять!', ephemeral: true });
      }

      stats.points -= item.cost;
      saveEconomy(ecoData);

      const newWarns = currentWarns - 1;
      if (newWarns === 0) delete warnsData[interaction.user.id];
      else warnsData[interaction.user.id] = newWarns;
      saveJson('warns_data.json', warnsData);

      const { syncWarnRoles } = require('./warns');
      await syncWarnRoles(interaction.member, newWarns);

      return interaction.reply({
        content: `✅ Вы успешно купили **${item.label}** за **${item.cost} б.**!\nС вас снят 1 выговор (осталось: **${newWarns}/3**). Остаток баллов: **${stats.points} б.**`,
        ephemeral: true
      });
    }

    const sCfg = settings.getPanelConfig('SHOP_PANEL');
    return interaction.showModal(buildModalFromFields(`eco_buyform_${itemKey}`, `Покупка: ${item.cost} баллов`, sCfg.fields));
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('eco_buyform_')) {
    const itemKey = interaction.customId.replace('eco_buyform_', '');
    const item = settings.ECONOMY.shopItems[itemKey];
    if (!item) return interaction.reply({ content: '❌ Товар не найден.', ephemeral: true });

    const shopChannel = client.channels.cache.get(config.CHANNELS.SHOP_ORDERS);
    if (!shopChannel) {
      return interaction.reply({ content: '❌ Канал заказов магазина не настроен в админ-панели.', ephemeral: true });
    }

    const ecoData = loadEconomy();
    const stats = getUserStats(ecoData, interaction.user.id);
    if (stats.points < item.cost) return interaction.reply({ content: '❌ Недостаточно баллов для покупки.', ephemeral: true });

    stats.points -= item.cost;
    saveEconomy(ecoData);

    const sCfg = settings.getPanelConfig('SHOP_PANEL');
    const detailFields = (sCfg.fields || []).map(f => ({
      name: f.label,
      value: interaction.fields.getTextInputValue(f.id) || 'Не указано',
      inline: false
    }));

    const orderEmbed = new EmbedBuilder()
      .setTitle('🛍 Новый заказ из магазина наград')
      .setColor('#9B59B6')
      .addFields(
        { name: '👤 Покупатель', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: true },
        { name: '🎁 Товар', value: `${item.label} (**-${item.cost} б.**)`, inline: true },
        ...detailFields
      )
      .setTimestamp();

    const btn = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`eco_orderdone_${interaction.user.id}`).setLabel('✅ Товар выдан').setStyle(ButtonStyle.Success)
    );
    const ping = config.ROLES.HIGH_STAFF ? `<@&${config.ROLES.HIGH_STAFF}> ` : '';
    shopChannel.send({ content: `${ping}Новая покупка в магазине!`, embeds: [orderEmbed], components: [btn] }).catch(() => {});

    return interaction.reply({
      content: `✅ Заказ на **${item.label}** оформлен! Списано **${item.cost} б.** (остаток: **${stats.points} б.**). Ожидайте выдачи.`,
      ephemeral: true
    });
  }

    if (interaction.isButton() && interaction.customId.startsWith('eco_orderdone_')) {
    if (!isEconomyStaff(interaction.member)) {
      return interaction.reply({ content: '❌ Отмечать выдачу товаров может только старший состав!', ephemeral: true });
    }
    const buyerId = interaction.customId.replace('eco_orderdone_', '');
    const doneEmbed = EmbedBuilder.from(interaction.message.embeds.at(0))
      .setColor('#2ECC71')
      .setTitle('✅ Заказ из магазина ВЫДАН')
      .addFields({ name: '👮 Выдал товар', value: `<@${interaction.user.id}>`, inline: false });

    await interaction.update({ content: '', embeds: [doneEmbed], components: [] });
    client.users.fetch(buyerId).then(b => b.send('🎁 Ваш заказ из семейного магазина был успешно выдан!')).catch(() => {});
  }

  if (interaction.isButton() && interaction.customId === 'eco_request_payout') {
    const payCfg = settings.getPanelConfig('PAYOUT_PANEL');
    return interaction.showModal(buildModalFromFields('eco_submit_payout', 'Заявка на выплату', payCfg.fields));
  }

  if (interaction.isModalSubmit() && interaction.customId === 'eco_submit_payout') {
    const payoutChannel = client.channels.cache.get(config.CHANNELS.PAYOUT_REQUESTS);
    if (!payoutChannel) {
      return interaction.reply({ content: '❌ Канал выплат не настроен в админ-панели.', ephemeral: true });
    }

    const payCfg = settings.getPanelConfig('PAYOUT_PANEL');
    const answerFields = (payCfg.fields || []).map(f => ({
      name: f.label,
      value: interaction.fields.getTextInputValue(f.id) || 'Не указано',
      inline: false
    }));

    const payEmbed = new EmbedBuilder()
      .setTitle('💸 Новая заявка на выплату')
      .setColor('#F1C40F')
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: false },
        ...answerFields
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`eco_paydone_${interaction.user.id}`).setLabel('✅ Выплачено').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`eco_paydeny_${interaction.user.id}`).setLabel('❌ Отклонить').setStyle(ButtonStyle.Danger)
    );

    const ping = config.ROLES.HIGH_STAFF ? `<@&${config.ROLES.HIGH_STAFF}> ` : '';
    payoutChannel.send({ content: `${ping}Новая заявка на выплату!`, embeds: [payEmbed], components: [row] }).catch(() => {});

    return interaction.reply({ content: '✅ Твоя заявка на выплату успешно отправлена!', ephemeral: true });
  }

  if (interaction.isButton() && (interaction.customId.startsWith('eco_paydone_') || interaction.customId.startsWith('eco_paydeny_'))) {
    if (!isEconomyStaff(interaction.member)) {
      return interaction.reply({ content: '❌ Подтверждать выплаты может только старший состав!', ephemeral: true });
    }

    const parts = interaction.customId.split('_');
    const action = parts.at(1);
    const targetUserId = parts.at(2);

    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds.at(0))
      .setColor(action === 'paydone' ? '#2ECC71' : '#E74C3C')
      .setTitle(action === 'paydone' ? '✅ Выплата ПРОИЗВЕДЕНА' : '❌ Заявка на выплату ОТКЛОНЕНА')
      .addFields({
        name: action === 'paydone' ? '👮 Выплатил' : '👮 Отклонил',
        value: `<@${interaction.user.id}>`,
        inline: false
      });

    await interaction.update({ content: '', embeds: [updatedEmbed], components: [] });

    client.users.fetch(targetUserId)
      .then(u => u.send(
        action === 'paydone'
          ? '💸 Ваша заявка на выплату одобрена и переведена на указанный счёт!'
          : '❌ Ваша заявка на выплату была отклонена старшим составом.'
      ))
      .catch(() => {});
  }
}

module.exports = { economyCommands, handleEconomy, startVoicePointsTracker };

