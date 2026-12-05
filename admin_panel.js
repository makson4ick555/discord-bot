const fs = require('fs');
const path = require('path');
const config = require('./config');
const settings = require('./settings');
const { getJson, saveJson, flushAll } = require('./db');
const {
  getCustomPanels,
  saveCustomPanels,
  getCustomRoles,
  saveCustomRoles,
  getCustomChannels,
  saveCustomChannels,
  getMergedPanelConfig,
  publishPanelToChannel,
  refreshPublishedPanel,
  deletePublishedPanels
} = require('./panel_manager');

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder,
  PermissionFlagsBits
} = require('discord.js');

const FILES = {
  ECONOMY: 'economy_data.json',
  WARNS: 'warns_data.json',
  ADMIN: 'admin_data.json',
  STAFF_RATING: 'staff_rating.json',
  ACTIVITY: 'activity_data.json',
  EVENTS_STATS: 'events_stats.json'
};

const EDITABLE_PANELS = {
  ADMIN_PANEL: { name: '🛠 Админ-панель (/админ_панель)' },
  RECRUIT: { name: '👋 Рекрутинг (/панель_рекрутинга)' },
  PROMO: { name: '📈 Повышение (/панель_повышения)' },
  PORTFOLIO: { name: '💼 Портфель (/панель_портфеля)' },
  AFK: { name: '💤 АФК и Отпуск (/панель_афк)' },
  EVENTS: { name: '⚔️ Сборы на МП (/панель_сборов)' },
  POINTS_PANEL: { name: '💎 Заработок баллов (/панель_баллов)' },
  SHOP_PANEL: { name: '🛍 Магазин наград (/панель_магазина)' },
  PAYOUT_PANEL: { name: '💸 Выплаты (/панель_выплат)' },
  FEEDBACK: { name: '💬 Идеи и вопросы (/панель_связи)' },
  SKUPKA_PANEL: { name: '🔫 Скупка оружия (/панель_скупки)' },
  CONTRACTS_PANEL: { name: '📦 Контракты (/панель_контрактов)' },
  GIVEAWAY_PANEL: { name: '🎉 Розыгрыши (/панель_розыгрышей)' },
  WARNS_INFO: { name: '⚠️ Инфо о выговорах (/панель_информация)' },
  SCLAD: { name: '📦 Склад: нормы дня (/панель_склада)' },
  DISCIPLINE: { name: '⚖️ Отдел Discipline (/панель_дисциплины)' },
  MAPS: { name: '🗺 Карты каптов (/панель_карт)' },
  RULES: { name: '📜 Правила семьи (/панель_правил)' }
};

const SYSTEM_ROLE_LABELS = {
  FAMQ: '👥 Общая роль семьи (FAMQ)',
  HIGH_STAFF: '👑 Старший состав (High Staff)',
  CAPT_SQUAD: '⚔️ Capt Состав',
  RP_SQUAD: '🎭 RP Состав',
  TIER_1: '🥇 Tier 1',
  TIER_2: '🥈 Tier 2',
  TIER_3: '🥉 Tier 3',
  COACH: '🎯 Coach (Тренер)',
  CALLER: '📢 Caller (Коллер)',
  SCLAD: '📦 Отдел Sclad',
  DISCIPLINE: '⚖️ Отдел Discipline',
  CHECKER: '✅ Проверяющий отчётов (Checker)',
  STAFF_PORTFOLIO: '💼 Доступ к портфелям (Staff)',
  VACATION: '🏖 Роль Отпуска (Vacation)',
  WARN_1: '⚠️ Выговор 1/3',
  WARN_2: '⚠️ Выговор 2/3',
  WARN_3: '🚨 Выговор 3/3',
  NO_VERIF: '🔒 Без верификации (No Verif)',
  VERIF: '🔓 Верифицирован (Verif)'
};

const RANK_ROLE_LABELS = {
  RANK_1: '1 | Начальный ранг семьи',
  RANK_2_BEGOV: '2 | Begov',
  RANK_3_MAIN: '3 | Main',
  RANK_4_MAIN_PLUS: '4 | Main+',
  RECRUIT: '5 | Recruiting (рекрутёр)',
  RANK_6_HIGH: '6 | High',
  DEP_CHIEF_RECRUIT: '7 | Dep Chief Recruit',
  CHIEF_RECRUIT: '8 | Chief Recruit',
  DEP_LEADER: '9 | Заместитель лидера',
  LEADER: '10 | Лидер семьи'
};

const ACCESS_ROLE_LABELS = {
  ADMIN_ACCESS: '🛠 Доступ к Админ-панели',
  RECRUIT_CALLERS: '📞 Обзвонники набора (кто проводит обзвон)',
  RECRUIT_PINGS: '🔔 Пинг при новой заявке в семью',
  EVENT_ORGANIZERS: '⚔️ Организаторы сборов (Капты/MCL/ВЗ)',
  ECONOMY_STAFF: '💎 Проверка отчётов на баллы и магазин',
  WARN_STAFF: '⚖️ Выдача и снятие выговоров',
  SCLAD_STAFF: '📦 Управление складом',
  DISCIPLINE_STAFF: '🛡 Доступ к панели Discipline'
};

const SYSTEM_CHANNEL_LABELS = {
  ADMIN_LOGS: '🛡 Админ-логи',
  SERVER_LOGS: '📜 Логи сервера',
  AFK_LOGS: '💤 Логи АФК и Отпусков',
  AFK_VOICE: '🔇 Голосовой канал АФК',
  WAITING_VOICE: '📞 Голосовой канал ожидания обзвона',
  RECRUIT_RESULTS: '📋 Итоги рекрутинга',
  RECRUIT_CATEGORY: '📂 Категория тикетов рекрутинга',
  PORTFOLIO_CATEGORY: '💼 Категория личных портфелей',
  PROMO_REPORTS: '📈 Отчёты на повышение',
  PROMO_LOGS: '✅ Логи повышений',
  WARNS_INFO: '⚠️ Канал информации о выговорах',
  WARNS_APPEAL: '⚖️ Обжалование выговоров',
  WARNS_WORKOFF: '🛠 Отработка выговоров',
  TAGS: '📣 Общие сборы (MCL/ВЗ/РП)',
  CAPT_TAGS: '🔫 Сборы на Капты',
  CAPTS_VOICE_ID: '🎤 Голосовой канал сборов капитанов (события)',
  POINTS_REPORTS: '💎 Отчёты на баллы',
  SHOP_ORDERS: '🛍 Заказы магазина',
  PAYOUT_REQUESTS: '💸 Заявки на выплаты',
  IDEAS: '💡 Канал идей',
  LEADER_QUESTIONS: '👑 Вопросы лидеру'
};

function hasAdminAccess(member) {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (Array.isArray(config.OWNER_IDS) && config.OWNER_IDS.includes(member.id)) return true;

  const allowed = settings.getAccessRoles('ADMIN_ACCESS');
  return allowed.some(roleId => member.roles.cache.has(roleId));
}

function getAllRankRoleIds() {
  return [
    config.ROLES.RANK_1,
    config.ROLES.RANK_2_BEGOV,
    config.ROLES.RANK_3_MAIN,
    config.ROLES.RANK_4_MAIN_PLUS,
    config.ROLES.RECRUIT,
    config.ROLES.RANK_6_HIGH,
    config.ROLES.DEP_CHIEF_RECRUIT,
    config.ROLES.CHIEF_RECRUIT,
    config.ROLES.CALLER,
    config.ROLES.DEP_LEADER,
    config.ROLES.LEADER
  ].filter(Boolean);
}

function buildAdminPanelEmbed(guild) {
  const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...settings.BASE_PANELS.ADMIN_PANEL, _panelKey: 'ADMIN_PANEL' }, '#2B2D31');
  const cfg = getMergedPanelConfig('ADMIN_PANEL');
  if (!cfg.thumbnail && guild) {
    embed.setThumbnail(guild.iconURL({ dynamic: true }));
  }
  return embed;
}

function buildAdminPanelRows() {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_manage_user').setLabel('👤 Управление игроком').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_activity').setLabel('📊 Актив и дайджест').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_audit').setLabel('🔍 Аудит ролей и ников').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_portfolios').setLabel('💼 Портфели').setStyle(ButtonStyle.Primary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_blacklist').setLabel('⛔ Чёрный список').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('ap_warns').setLabel('⚠️ Выговор').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('ap_request_vods').setLabel('🎥 Запрос откатов').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_mod').setLabel('🛡 Модерация').setStyle(ButtonStyle.Secondary)
  );

  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_add_points').setLabel('💵 Добавить баллы').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('ap_rem_points').setLabel('📉 Снять баллы').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('ap_vacations').setLabel('📅 Отпуск участников').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_afk_stats').setLabel('💤 Статистика АФК').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_shop').setLabel('🛒 Магазин и баллы').setStyle(ButtonStyle.Secondary)
  );

  const row4 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_recruit_ctl').setLabel('📋 Набор в семью').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_recruit_stats').setLabel('🕵️ Актив рекрутов').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_staff_list').setLabel('👑 Состав стаффа').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_backup_db').setLabel('💾 Скачать бэкап').setStyle(ButtonStyle.Secondary)
  );

  const row5 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_edit_panel').setLabel('🎨 Конструктор панелей').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_roles_cfg').setLabel('🎭 Роли, ранги и доступы').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_channels_cfg').setLabel('📡 Служебные каналы').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_role_builder').setLabel('🛡 Создать роль/канал').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ap_panels_hub').setLabel('🗂 Мастер панелей').setStyle(ButtonStyle.Success)
  );

  return [row1, row2, row3, row4, row5];
}

async function syncWarnRoles(member, count) {
  if (!member) return;
  const { WARN_1: w1, WARN_2: w2, WARN_3: w3 } = config.ROLES;
  const tasks = [];

  if (count <= 0) {
    if (w1) tasks.push(member.roles.remove(w1));
    if (w2) tasks.push(member.roles.remove(w2));
    if (w3) tasks.push(member.roles.remove(w3));
  } else if (count === 1) {
    if (w2) tasks.push(member.roles.remove(w2));
    if (w3) tasks.push(member.roles.remove(w3));
    if (w1) tasks.push(member.roles.add(w1));
  } else if (count === 2) {
    if (w1) tasks.push(member.roles.remove(w1));
    if (w3) tasks.push(member.roles.remove(w3));
    if (w2) tasks.push(member.roles.add(w2));
  } else if (count >= 3) {
    if (w1) tasks.push(member.roles.remove(w1));
    if (w2) tasks.push(member.roles.remove(w2));
    if (w3) tasks.push(member.roles.add(w3));
    const famRoles = [config.ROLES.FAMQ, ...getAllRankRoleIds()].filter(Boolean);
    tasks.push(member.roles.remove(famRoles));
  }

  await Promise.allSettled(tasks);
}

function sendAdminLog(guild, title, description, color = '#5865F2') {
  if (!guild || !config.CHANNELS.ADMIN_LOGS) return;
  const ch = guild.channels.cache.get(config.CHANNELS.ADMIN_LOGS);
  if (!ch) return;

  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(description)
    .setColor(color)
    .setTimestamp();

  ch.send({ embeds: [embed] }).catch(() => {});
}

function buildPanelsHubEmbed() {
  const customAll = getCustomPanels();
  const lines = Object.entries(EDITABLE_PANELS)
    .filter(([key]) => key !== 'ADMIN_PANEL')
    .map(([key, info]) => {
      const saved = customAll[key];
      const chText = saved?.channelId ? `<#${saved.channelId}>` : '*не назначен*';
          const statusIcon = saved?.messageId ? '🟢' : (saved?.channelId ? '🟡' : '⚪');
      return `${statusIcon} **${info.name}** ➔ ${chText}`;
    });

  return new EmbedBuilder()
    .setTitle('🗂 Мастер публикации и удаления панелей')
    .setColor('#5865F2')
    .setDescription(
      'Привязка каждой панели к каналу на сервере:\n' +
      '🟢 — опубликована | 🟡 — канал назначен | ⚪ — канал не выбран\n\n' +
      lines.join('\n')
    )
    .setFooter({ text: 'Назначьте каналы и нажмите «Опубликовать все назначенные»' });
}

function buildPanelsHubRows() {
  const select = new StringSelectMenuBuilder()
    .setCustomId('ap_hub_bind_select')
    .setPlaceholder('📌 Выберите панель, чтобы назначить ей канал...')
    .addOptions(
      Object.entries(EDITABLE_PANELS)
        .filter(([key]) => key !== 'ADMIN_PANEL')
        .map(([key, info]) => ({
          label: info.name.slice(0, 100),
          description: 'Выбрать канал для публикации этой панели',
          value: key
        }))
    );

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ap_hub_publish_all').setLabel('🚀 Опубликовать все назначенные').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('ap_hub_republish_all').setLabel('🔄 Перезалить все заново').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ap_hub_delete_all').setLabel('🗑 Удалить все панели').setStyle(ButtonStyle.Danger)
  );

  return [new ActionRowBuilder().addComponents(select), buttons];
}

const adminCommand = new SlashCommandBuilder()
  .setName('админ_панель')
  .setDescription('Открыть главную панель управления семьёй')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

async function handleAdmin(interaction, client) {
  if (interaction.isChatInputCommand() && interaction.commandName === 'админ_панель') {
    if (!hasAdminAccess(interaction.member)) {
      return interaction.reply({ content: '❌ У вас нет доступа к панели управления!', ephemeral: true });
    }

    const msg = await interaction.channel.send({
      embeds: [buildAdminPanelEmbed(interaction.guild)],
      components: buildAdminPanelRows()
    });
    await msg.pin().catch(() => {});

    const customAll = getCustomPanels();
    customAll.ADMIN_PANEL = { ...(customAll.ADMIN_PANEL || {}), channelId: interaction.channel.id, messageId: msg.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Главная панель управления создана и закреплена!', ephemeral: true });
  }

  if (
    (interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) &&
    interaction.customId && interaction.customId.startsWith('ap_')
  ) {
    if (!hasAdminAccess(interaction.member)) {
      return interaction.reply({ content: '❌ У вас нет доступа к этой панели!', ephemeral: true });
    }
  }

  // =========================================================================
  // 💾 СКАЧИВАНИЕ РЕЗЕРВНОЙ КОПИИ БАЗЫ ДАННЫХ
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_backup_db') {
    await interaction.deferReply({ ephemeral: true });
    await flushAll();

    const dataDir = path.join(__dirname, 'data');
    const backup = { exportedAt: new Date().toISOString(), guild: interaction.guild.name, files: {} };

    if (fs.existsSync(dataDir)) {
      for (const file of fs.readdirSync(dataDir)) {
        if (file.endsWith('.json')) {
          try {
            backup.files[file] = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
          } catch {}
        }
      }
    }

    const buffer = Buffer.from(JSON.stringify(backup, null, 2), 'utf8');
    const attachment = new AttachmentBuilder(buffer, { name: `backup_${Date.now()}.json` });

    const sentDm = await interaction.user.send({
      content: `💾 **Резервная копия базы данных сервера ${interaction.guild.name}**\nСохраните этот файл в надёжном месте.`,
      files: [attachment]
    }).then(() => true).catch(() => false);

    return interaction.editReply({
      content: sentDm
        ? '✅ Файл резервной копии отправлен вам в **личные сообщения**!'
        : '⚠️ Не удалось отправить файл в ЛС (проверьте настройки приватности), прикрепляю его сюда:',
      files: sentDm ? [] : [attachment]
    });
  }

  // =========================================================================
  // 🗂 МАСТЕР ПУБЛИКАЦИИ И УДАЛЕНИЯ ПАНЕЛЕЙ
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_panels_hub') {
    return interaction.reply({
      embeds: [buildPanelsHubEmbed()],
      components: buildPanelsHubRows(),
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_hub_bind_select') {
    const panelKey = interaction.values.at(0);
    const panelName = EDITABLE_PANELS[panelKey]?.name || panelKey;

    const chSelect = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(`ap_hub_ch_${panelKey}`)
        .setPlaceholder(`Выберите канал для: ${panelName}`)
        .setChannelTypes(ChannelType.GuildText)
    );

    return interaction.reply({
      content: `📌 Выберите текстовый канал, в котором должна находиться панель **${panelName}**:`,
      components: [chSelect],
      ephemeral: true
    });
  }

  if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('ap_hub_ch_')) {
    const panelKey = interaction.customId.replace('ap_hub_ch_', '');
    const channelId = interaction.values.at(0);
    const panelName = EDITABLE_PANELS[panelKey]?.name || panelKey;

    const customAll = getCustomPanels();
    customAll[panelKey] = { ...(customAll[panelKey] || {}), channelId };
    saveCustomPanels(customAll);

    const pubRes = await publishPanelToChannel(interaction.guild, panelKey, channelId);

    return interaction.update({
      content: pubRes.ok
        ? `✅ Панель **${panelName}** привязана к каналу <#${channelId}> и сразу опубликована!`
        : `⚠️ Канал <#${channelId}> сохранён, но не удалось отправить сообщение: ${pubRes.error}`,
      components: []
    });
  }

  if (interaction.isButton() && (interaction.customId === 'ap_hub_publish_all' || interaction.customId === 'ap_hub_republish_all')) {
    await interaction.deferUpdate();
    const isRepublish = interaction.customId === 'ap_hub_republish_all';
    const customAll = getCustomPanels();

    const keys = Object.keys(EDITABLE_PANELS).filter(k => k !== 'ADMIN_PANEL');
    if (isRepublish) {
      await deletePublishedPanels(interaction.guild, keys);
    }

    let sentCount = 0;
    let skippedCount = 0;

    for (const key of keys) {
      const chId = customAll[key]?.channelId;
      if (!chId) {
        skippedCount++;
        continue;
      }
      const res = await publishPanelToChannel(interaction.guild, key, chId);
      if (res.ok) sentCount++;
    }

    sendAdminLog(
      interaction.guild,
      isRepublish ? '🔄 Массовая перезаливка панелей' : '🚀 Массовая публикация панелей',
      `Выполнил: <@${interaction.user.id}>\nОпубликовано: **${sentCount}** | Без канала: **${skippedCount}**`,
      '#2ECC71'
    );

    return interaction.editReply({
      content: `✅ Готово! Опубликовано панелей: **${sentCount}** (пропущено без назначенного канала: **${skippedCount}**).`,
      embeds: [buildPanelsHubEmbed()],
      components: buildPanelsHubRows()
    });
  }

  if (interaction.isButton() && interaction.customId === 'ap_hub_delete_all') {
    await interaction.deferUpdate();
    const keys = Object.keys(EDITABLE_PANELS).filter(k => k !== 'ADMIN_PANEL');
    const deleted = await deletePublishedPanels(interaction.guild, keys);

    sendAdminLog(
      interaction.guild,
      '🗑 Удаление всех панелей',
      `Выполнил: <@${interaction.user.id}>\nУдалено сообщений из каналов: **${deleted}**`,
      '#E74C3C'
    );

    return interaction.editReply({
      content: `🗑 Удалено опубликованных панелей из каналов: **${deleted}**. Привязки к каналам сохранены!`,
      embeds: [buildPanelsHubEmbed()],
      components: buildPanelsHubRows()
    });
  }

  // =========================================================================
  // 🎨 КОНСТРУКТОР ОФОРМЛЕНИЯ, КНОПОК, АНКЕТ И НОРМ СКЛАДА
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_edit_panel') {
    const select = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ap_sel_edit_panel')
        .setPlaceholder('🎨 Выберите панель для редактирования...')
        .addOptions(
          Object.entries(EDITABLE_PANELS).map(([k, v]) => ({
            label: v.name.slice(0, 100),
            description: 'Изменить текст, кнопки, цвет, картинку или поля анкеты',
            value: k
          }))
        )
    );

    return interaction.reply({
      content: '🎨 Выберите панель, которую хотите настроить (изменения применятся сразу в канале):',
      components: [select],
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_sel_edit_panel') {
    const panelKey = interaction.values.at(0);
    const panelName = EDITABLE_PANELS[panelKey]?.name || panelKey;
    const current = getMergedPanelConfig(panelKey);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ap_ep_style_${panelKey}`)
        .setLabel('📝 Заголовок, текст, цвет и баннер')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`ap_ep_controls_${panelKey}`)
                .setLabel('🔘 Тексты кнопок и меню')
        .setStyle(ButtonStyle.Success)
    );

    if (Array.isArray(current.fields) && current.fields.length > 0) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`ap_ep_fields_${panelKey}`)
          .setLabel('📋 Поля анкеты (модалки)')
          .setStyle(ButtonStyle.Secondary)
      );
    }

    if (panelKey === 'SCLAD') {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId('ap_ep_sclad_norms')
          .setLabel('📦 Нормы Капт / РП дня')
          .setStyle(ButtonStyle.Secondary)
      );
    }

    return interaction.update({
      content: `🎨 Настройка панели **${panelName}** — выберите раздел редактирования:`,
      components: [row]
    });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_ep_style_')) {
    const panelKey = interaction.customId.replace('ap_ep_style_', '');
    const current = getMergedPanelConfig(panelKey);

    const modal = new ModalBuilder()
      .setCustomId(`ap_modal_editpanel_${panelKey}`)
      .setTitle(`Оформление: ${panelKey}`.slice(0, 45));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('p_title')
          .setLabel('Заголовок панели')
          .setValue((current.title || '').slice(0, 250))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('p_desc')
          .setLabel('Основной текст (описание)')
          .setValue((current.description || '').slice(0, 3900))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('p_color')
          .setLabel('Цвет полоски HEX (например #002fff)')
          .setValue((current.color || '#2B2D31').slice(0, 10))
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('p_image')
          .setLabel('Ссылка на большую картинку / баннер (URL)')
          .setValue((current.image || '').slice(0, 500))
          .setPlaceholder('https://... (оставьте пустым, чтобы убрать)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('p_footer')
          .setLabel('Нижний текст (футер) и мини-иконка (через |)')
          .setValue(`${current.footer || ''}${current.thumbnail ? ` | ${current.thumbnail}` : ''}`.slice(0, 500))
          .setPlaceholder('Текст футера | https://ссылка_на_мини_иконку')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_editpanel_')) {
    const panelKey = interaction.customId.replace('ap_modal_editpanel_', '');
    const title = interaction.fields.getTextInputValue('p_title').trim();
    const description = interaction.fields.getTextInputValue('p_desc').trim();
    const color = interaction.fields.getTextInputValue('p_color').trim() || '#2B2D31';
    const image = interaction.fields.getTextInputValue('p_image').trim();
    const footerRaw = interaction.fields.getTextInputValue('p_footer').trim();

    let footer = footerRaw;
    let thumbnail = '';
    if (footerRaw.includes('|')) {
      const parts = footerRaw.split('|');
      footer = (parts[0] || '').trim();
      thumbnail = parts.slice(1).join('|').trim();
    }

    const customAll = getCustomPanels();
    customAll[panelKey] = {
      ...(customAll[panelKey] || {}),
      title,
      description,
      color,
      image,
      thumbnail,
      footer
    };
    saveCustomPanels(customAll);

    const updatedLive = await refreshPublishedPanel(interaction.guild, panelKey);
    sendAdminLog(interaction.guild, '🎨 Изменено оформление панели', `Админ: <@${interaction.user.id}>\nПанель: **${EDITABLE_PANELS[panelKey]?.name || panelKey}**`, '#5865F2');

    return interaction.reply({
      content: updatedLive
        ? `✅ Панель **${EDITABLE_PANELS[panelKey]?.name || panelKey}** сохранена и **сразу обновлена в канале**!`
        : `✅ Настройки панели **${EDITABLE_PANELS[panelKey]?.name || panelKey}** сохранены!`,
      ephemeral: true
    });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_ep_controls_')) {
    const panelKey = interaction.customId.replace('ap_ep_controls_', '');
    const current = getMergedPanelConfig(panelKey);
    const btnEntries = Object.entries(current.buttons || {});
    const rows = [];

    if (current.placeholder !== undefined) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('ctrl_placeholder')
            .setLabel('Текст выпадающего меню (плейсхолдер)')
            .setValue((current.placeholder || '').slice(0, 100))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        )
      );
    }

    if (panelKey === 'RECRUIT') {
      rows.push(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('opt_capt')
            .setLabel('Пункт 1 меню (Название | Описание)')
            .setValue(`${current.options?.captLabel || '⚔️ Capt Состав'} | ${current.options?.captDesc || ''}`.slice(0, 150))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('opt_rp')
            .setLabel('Пункт 2 меню (Название | Описание)')
            .setValue(`${current.options?.rpLabel || '🎭 RP Состав'} | ${current.options?.rpDesc || ''}`.slice(0, 150))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        )
      );
    }

    for (const [bKey, bLabel] of btnEntries.slice(0, 5 - rows.length)) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId(`btn_${bKey}`)
            .setLabel(`Текст кнопки (${bKey})`)
            .setValue(String(bLabel).slice(0, 80))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        )
      );
    }

    if (rows.length === 0) {
      return interaction.reply({ content: 'ℹ️ У этой панели нет настраиваемых кнопок или меню.', ephemeral: true });
    }

    const modal = new ModalBuilder()
      .setCustomId(`ap_modal_ctrl_${panelKey}`)
      .setTitle(`Кнопки и меню: ${panelKey}`.slice(0, 45))
      .addComponents(...rows);

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_ctrl_')) {
    const panelKey = interaction.customId.replace('ap_modal_ctrl_', '');
    const current = getMergedPanelConfig(panelKey);
    const customAll = getCustomPanels();
    if (!customAll[panelKey]) customAll[panelKey] = {};
    if (!customAll[panelKey].buttons) customAll[panelKey].buttons = { ...(current.buttons || {}) };

    try {
      const ph = interaction.fields.getTextInputValue('ctrl_placeholder');
      if (ph !== null) customAll[panelKey].placeholder = ph.trim();
    } catch {}

    if (panelKey === 'RECRUIT') {
      try {
        const [cLabel, cDesc] = interaction.fields.getTextInputValue('opt_capt').split('|');
        const [rLabel, rDesc] = interaction.fields.getTextInputValue('opt_rp').split('|');
        customAll[panelKey].options = {
          captLabel: (cLabel || '').trim() || '⚔️ Capt Состав',
          captDesc: (cDesc || '').trim(),
          rpLabel: (rLabel || '').trim() || '🎭 RP Состав',
          rpDesc: (rDesc || '').trim()
        };
      } catch {}
    }

    for (const bKey of Object.keys(current.buttons || {})) {
      try {
        const val = interaction.fields.getTextInputValue(`btn_${bKey}`);
        if (val) customAll[panelKey].buttons[bKey] = val.trim();
      } catch {}
    }

    saveCustomPanels(customAll);
    const updatedLive = await refreshPublishedPanel(interaction.guild, panelKey);

    return interaction.reply({
      content: updatedLive
        ? `✅ Кнопки и меню панели **${EDITABLE_PANELS[panelKey]?.name || panelKey}** обновлены прямо в канале!`
        : `✅ Настройки кнопок и меню сохранены!`,
      ephemeral: true
    });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_ep_fields_')) {
    const panelKey = interaction.customId.replace('ap_ep_fields_', '');
    const current = getMergedPanelConfig(panelKey);
    const fields = (current.fields || []).slice(0, 5);

    const modal = new ModalBuilder()
      .setCustomId(`ap_modal_fields_${panelKey}`)
      .setTitle(`Поля анкеты: ${panelKey}`.slice(0, 45));

    fields.forEach((f, idx) => {
      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId(`fld_${idx}`)
            .setLabel(`Поле ${idx + 1} (Название | Подсказка)`)
            .setValue(`${f.label} | ${f.placeholder || ''}`.slice(0, 145))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        )
      );
    });

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_fields_')) {
    const panelKey = interaction.customId.replace('ap_modal_fields_', '');
    const current = getMergedPanelConfig(panelKey);
    const updatedFields = (current.fields || []).map((f, idx) => {
      try {
        const raw = interaction.fields.getTextInputValue(`fld_${idx}`);
        const [lbl, ph] = raw.split('|');
                return {
          ...f,
          label: (lbl || f.label).trim().slice(0, 45),
          placeholder: (ph !== undefined ? ph : f.placeholder || '').trim().slice(0, 100)
        };
      } catch {
        return f;
      }
    });

    const customAll = getCustomPanels();
    customAll[panelKey] = { ...(customAll[panelKey] || {}), fields: updatedFields };
    saveCustomPanels(customAll);

    return interaction.reply({ content: `✅ Поля анкеты для **${EDITABLE_PANELS[panelKey]?.name || panelKey}** обновлены!`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === 'ap_ep_sclad_norms') {
    const current = getMergedPanelConfig('SCLAD');
    const modal = new ModalBuilder()
      .setCustomId('ap_modal_sclad_norms')
      .setTitle('Редактор норм склада');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('capt_norms')
          .setLabel('Норма на КАПТ-ДЕНЬ')
          .setValue((current.captNorms || '').slice(0, 1000))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('rp_norms')
          .setLabel('Норма на РП / ОБЫЧНЫЙ ДЕНЬ')
          .setValue((current.rpNorms || '').slice(0, 1000))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ap_modal_sclad_norms') {
    const customAll = getCustomPanels();
    customAll.SCLAD = {
      ...(customAll.SCLAD || {}),
      captNorms: interaction.fields.getTextInputValue('capt_norms').trim(),
      rpNorms: interaction.fields.getTextInputValue('rp_norms').trim()
    };
    saveCustomPanels(customAll);
    await refreshPublishedPanel(interaction.guild, 'SCLAD');
    return interaction.reply({ content: '✅ Нормы склада обновлены и перерисованы в канале!', ephemeral: true });
  }

  // =========================================================================
  // 🎭 КОНСТРУКТОР РОЛЕЙ, РАНГОВ ПОВЫШЕНИЯ И ДОСТУПОВ
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_roles_cfg') {
    const captRoles = settings.getJoinRoles('Capt').add.map(id => `<@&${id}>`).join(', ') || 'нет';
    const rpRoles = settings.getJoinRoles('RP').add.map(id => `<@&${id}>`).join(', ') || 'нет';
    const promoRanks = settings.getPromoRanks();

    const promoLines = Object.entries(promoRanks).map(([k, info]) => {
      const addStr = (info.add || []).map(id => `<@&${id}>`).join(', ') || 'нет';
      const remStr = (info.remove || []).map(id => `<@&${id}>`).join(', ') || 'нет';
      return `• **${info.label}** (\`${k}\`): выдать [${addStr}] | снять [${remStr}]`;
    }).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('🎭 Конструктор ролей, рангов и доступов')
      .setColor('#9B59B6')
      .setDescription(
        `**Вступление в семью:**\n` +
        `• **Capt Состав:** ${captRoles}\n` +
        `• **RP Состав:** ${rpRoles}\n\n` +
        `**Ранги системы повышений:**\n${promoLines.slice(0, 2800)}`
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_rc_sys').setLabel('⚙️ Системные роли').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ap_rc_join').setLabel('👋 Роли при вступлении').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ap_rc_promo').setLabel('📈 Ранги повышений').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ap_rc_access').setLabel('🔐 Доступы к кнопкам').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('ap_rc_rank').setLabel('🎖 Ранги и иерархия').setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  }

  // 1) Системные роли (FAMQ, High Staff, Sclad, Discipline, Tier 1-3, Выговоры)
  if (interaction.isButton() && interaction.customId === 'ap_rc_sys') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_rc_sys_pick')
      .setPlaceholder('👇 Выберите системную роль для привязки...')
      .addOptions(
        Object.entries(SYSTEM_ROLE_LABELS).map(([k, label]) => ({
          label: label.slice(0, 100),
          description: `Текущий ID: ${config.ROLES[k] || 'не задан'}`,
          value: k
        }))
      );

    return interaction.update({
      content: '⚙️ Выберите системную роль, которую нужно переназначить:',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(select)]
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_rc_sys_pick') {
    const sysKey = interaction.values.at(0);
    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId(`ap_rc_sys_save_${sysKey}`)
      .setPlaceholder('Выберите роль на сервере...')
      .setMinValues(0)
      .setMaxValues(1);

    return interaction.update({
      content: `⚙️ Выберите роль для **${SYSTEM_ROLE_LABELS[sysKey] || sysKey}**:`,
      components: [new ActionRowBuilder().addComponents(roleSelect)]
    });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('ap_rc_sys_save_')) {
    const sysKey = interaction.customId.replace('ap_rc_sys_save_', '');
    const roleId = interaction.values.at(0) || '';
    const customRoles = getCustomRoles();
    if (!customRoles.SYSTEM_ROLES) customRoles.SYSTEM_ROLES = {};
    customRoles.SYSTEM_ROLES[sysKey] = roleId;
    saveCustomRoles(customRoles);

    return interaction.update({
      content: roleId
        ? `✅ Системная роль **${SYSTEM_ROLE_LABELS[sysKey] || sysKey}** обновлена: <@&${roleId}>`
        : `✅ Привязка для **${SYSTEM_ROLE_LABELS[sysKey] || sysKey}** очищена.`,
      components: []
    });
  }

  if (interaction.isButton() && interaction.customId === 'ap_rc_rank') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_rc_rank_pick')
      .setPlaceholder('🎖 Выберите роль иерархии для привязки...')
      .addOptions(
        Object.entries(RANK_ROLE_LABELS).map(([k, label]) => ({
          label: label.slice(0, 100),
          description: `Текущий ID: ${config.ROLES[k] || 'не задан'}`,
          value: k
        }))
      );

    return interaction.update({
      content: '🎖 Выберите роль иерархии (ранги, рекрутёр, лидер), которую нужно переназначить:',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(select)]
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_rc_rank_pick') {
    const rankKey = interaction.values.at(0);
    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId(`ap_rc_rank_save_${rankKey}`)
      .setPlaceholder('Выберите роль на сервере...')
      .setMinValues(0)
      .setMaxValues(1);

    return interaction.update({
      content: `🎖 Выберите роль для **${RANK_ROLE_LABELS[rankKey] || rankKey}**:`,
      components: [new ActionRowBuilder().addComponents(roleSelect)]
    });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('ap_rc_rank_save_')) {
    const rankKey = interaction.customId.replace('ap_rc_rank_save_', '');
    const roleId = interaction.values.at(0) || '';
    const customRoles = getCustomRoles();
    if (!customRoles.SYSTEM_ROLES) customRoles.SYSTEM_ROLES = {};
    customRoles.SYSTEM_ROLES[rankKey] = roleId;
    saveCustomRoles(customRoles);

    return interaction.update({
      content: roleId
        ? `✅ Роль **${RANK_ROLE_LABELS[rankKey] || rankKey}** обновлена: <@&${roleId}>`
        : `✅ Привязка для **${RANK_ROLE_LABELS[rankKey] || rankKey}** очищена.`,
      components: []
    });
  }

  // 2) Роли при вступлении (Capt / RP)
  if (interaction.isButton() && interaction.customId === 'ap_rc_join') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_rc_join_pick')
      .setPlaceholder('👇 Выберите направление...')
      .addOptions([
        { label: '⚔️ Capt Состав — выдаваемые роли', value: 'JOIN_CAPT_ADD', description: 'Какие роли выдать при принятии в Capt' },
        { label: '⚔️ Capt Состав — снимаемые роли', value: 'JOIN_CAPT_REMOVE', description: 'Какие роли снять при принятии в Capt' },
        { label: '🎭 RP Состав — выдаваемые роли', value: 'JOIN_RP_ADD', description: 'Какие роли выдать при принятии в RP' },
        { label: '🎭 RP Состав — снимаемые роли', value: 'JOIN_RP_REMOVE', description: 'Какие роли снять при принятии в RP' }
      ]);

    return interaction.update({
      content: '👋 Выберите, какой список ролей при вступлении настроить:',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(select)]
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_rc_join_pick') {
    const targetKey = interaction.values.at(0);
    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId(`ap_rc_join_save_${targetKey}`)
      .setPlaceholder('Выберите от 0 до 10 ролей...')
      .setMinValues(0)
      .setMaxValues(10);

    return interaction.update({
      content: `👋 Выберите роли для **${targetKey}**:`,
      components: [new ActionRowBuilder().addComponents(roleSelect)]
    });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('ap_rc_join_save_')) {
    const targetKey = interaction.customId.replace('ap_rc_join_save_', '');
    const customRoles = getCustomRoles();
    customRoles[targetKey] = interaction.values;
    saveCustomRoles(customRoles);

    const mentions = interaction.values.length > 0 ? interaction.values.map(id => `<@&${id}>`).join(', ') : '*пусто*';
    return interaction.update({
      content: `✅ Настройка **${targetKey}** обновлена: ${mentions}`,
      components: []
    });
  }

  // 3) Управление рангами повышений (роли, описание, добавление/удаление ранга)
  if (interaction.isButton() && interaction.customId === 'ap_rc_promo') {
    const ranks = settings.getPromoRanks();
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_rc_promo_pick')
      .setPlaceholder('👇 Выберите ранг для настройки...')
      .addOptions(
        Object.entries(ranks).slice(0, 25).map(([k, info]) => ({
          label: info.label.slice(0, 100),
          description: (info.description || '').slice(0, 100),
          value: k
        }))
      );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_rc_promo_new').setLabel('➕ Добавить новый ранг').setStyle(ButtonStyle.Success)
    );

    return interaction.update({
      content: '📈 Выберите существующий ранг для редактирования или создайте новый:',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(select), row2]
    });
  }

  if (interaction.isButton() && interaction.customId === 'ap_rc_promo_new') {
    const modal = new ModalBuilder()
      .setCustomId('ap_modal_promo_new')
      .setTitle('Новый ранг повышения');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('rk_key').setLabel('Ключ на латинице (например: rank_10)').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('rk_label').setLabel('Название ранга в меню (например: 10 | Dep Leader)').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('rk_desc').setLabel('Краткое описание условий').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('rk_req').setLabel('Подсказка в поле доказательств').setStyle(TextInputStyle.Short).setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ap_modal_promo_new') {
    const key = interaction.fields.getTextInputValue('rk_key').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const label = interaction.fields.getTextInputValue('rk_label').trim();
    const description = interaction.fields.getTextInputValue('rk_desc').trim();
    const requirements = interaction.fields.getTextInputValue('rk_req').trim();

    if (!key) return interaction.reply({ content: '❌ Ключ должен содержать латинские буквы или цифры.', ephemeral: true });

    const customRoles = getCustomRoles();
    if (!customRoles.PROMO) customRoles.PROMO = {};
    customRoles.PROMO[key] = { label, description, requirements, add: [], remove: [] };
    saveCustomRoles(customRoles);
    await refreshPublishedPanel(interaction.guild, 'PROMO');

    return interaction.reply({
      content: `✅ Ранг **${label}** (\`${key}\`) добавлен! Теперь выберите его в меню рангов, чтобы назначить выдаваемые роли.`,
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_rc_promo_pick') {
    const rankKey = interaction.values.at(0);
    const info = settings.getPromoRanks()[rankKey];
    if (!info) return interaction.update({ content: '❌ Ранг не найден.', components: [] });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ap_rp_add_${rankKey}`).setLabel('➕ Выдаваемые роли').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`ap_rp_rem_${rankKey}`).setLabel('➖ Снимаемые роли').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`ap_rp_txt_${rankKey}`).setLabel('✏️ Название и условия').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`ap_rp_del_${rankKey}`).setLabel('🗑 Удалить ранг').setStyle(ButtonStyle.Danger)
    );

    return interaction.update({
      content: `📈 Редактирование ранга **${info.label}** (\`${rankKey}\`):`,
      components: [row]
    });
  }

  if (interaction.isButton() && (interaction.customId.startsWith('ap_rp_add_') || interaction.customId.startsWith('ap_rp_rem_'))) {
    const isAdd = interaction.customId.startsWith('ap_rp_add_');
    const rankKey = interaction.customId.replace(isAdd ? 'ap_rp_add_' : 'ap_rp_rem_', '');
    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId(`ap_rp_saveroles_${isAdd ? 'add' : 'rem'}_${rankKey}`)
      .setPlaceholder('Выберите роли (от 0 до 10)...')
      .setMinValues(0)
      .setMaxValues(10);

    return interaction.update({
      content: `${isAdd ? '➕ Выберите роли, которые нужно **ВЫДАТЬ**' : '➖ Выберите роли, которые нужно **СНЯТЬ**'} для ранга \`${rankKey}\`:`,
      components: [new ActionRowBuilder().addComponents(roleSelect)]
    });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('ap_rp_saveroles_')) {
    const parts = interaction.customId.split('_');
    const mode = parts[3];
    const rankKey = parts.slice(4).join('_');
    const customRoles = getCustomRoles();
    if (!customRoles.PROMO) customRoles.PROMO = {};
    if (!customRoles.PROMO[rankKey]) customRoles.PROMO[rankKey] = {};
    customRoles.PROMO[rankKey][mode === 'add' ? 'add' : 'remove'] = interaction.values;
    saveCustomRoles(customRoles);

    const mentions = interaction.values.length > 0 ? interaction.values.map(id => `<@&${id}>`).join(', ') : '*список очищен*';
    return interaction.update({
      content: `✅ Роли для ранга \`${rankKey}\` (${mode === 'add' ? 'выдача' : 'снятие'}) обновлены: ${mentions}`,
      components: []
    });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_rp_txt_')) {
    const rankKey = interaction.customId.replace('ap_rp_txt_', '');
    const info = settings.getPromoRanks()[rankKey];
    const modal = new ModalBuilder().setCustomId(`ap_modal_rptxt_${rankKey}`).setTitle(`Ранг: ${rankKey}`.slice(0, 45));
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('r_lbl').setLabel('Название ранга').setValue(info?.label || '').setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('r_dsc').setLabel('Краткое описание в меню').setValue(info?.description || '').setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('r_req').setLabel('Подсказка в анкете отчёта').setValue(info?.requirements || '').setStyle(TextInputStyle.Short).setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_rptxt_')) {
    const rankKey = interaction.customId.replace('ap_modal_rptxt_', '');
    const customRoles = getCustomRoles();
    if (!customRoles.PROMO) customRoles.PROMO = {};
    customRoles.PROMO[rankKey] = {
      ...(customRoles.PROMO[rankKey] || {}),
      label: interaction.fields.getTextInputValue('r_lbl').trim(),
      description: interaction.fields.getTextInputValue('r_dsc').trim(),
      requirements: interaction.fields.getTextInputValue('r_req').trim()
    };
    saveCustomRoles(customRoles);
    await refreshPublishedPanel(interaction.guild, 'PROMO');
    return interaction.reply({ content: `✅ Текст и условия ранга \`${rankKey}\` обновлены!`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_rp_del_')) {
    const rankKey = interaction.customId.replace('ap_rp_del_', '');
    const customRoles = getCustomRoles();
    if (!customRoles.PROMO) customRoles.PROMO = {};
    customRoles.PROMO[rankKey] = null;
    saveCustomRoles(customRoles);
    await refreshPublishedPanel(interaction.guild, 'PROMO');
    return interaction.update({ content: `🗑 Ранг \`${rankKey}\` удалён из меню повышений.`, components: [] });
  }

  if (interaction.isButton() && interaction.customId === 'ap_rc_access') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_rc_acc_pick')
      .setPlaceholder('👇 Выберите группу прав...')
      .addOptions(
        Object.entries(ACCESS_ROLE_LABELS).map(([k, label]) => ({
          label: label.slice(0, 100),
          description: 'Настроить роли, которым доступна эта функция',
          value: k
        }))
      );

    return interaction.update({
      content: '🔐 Выберите, для какой функции настроить роли доступа:',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(select)]
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_rc_acc_pick') {
    const accKey = interaction.values.at(0);
    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId(`ap_rc_acc_save_${accKey}`)
      .setPlaceholder('Выберите роли доступа (от 0 до 10)...')
      .setMinValues(0)
      .setMaxValues(10);

    return interaction.update({
      content: `🔐 Выберите роли для **${ACCESS_ROLE_LABELS[accKey] || accKey}**:`,
      components: [new ActionRowBuilder().addComponents(roleSelect)]
    });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('ap_rc_acc_save_')) {
    const accKey = interaction.customId.replace('ap_rc_acc_save_', '');
    const customRoles = getCustomRoles();
    if (!customRoles.ACCESS) customRoles.ACCESS = {};
    customRoles.ACCESS[accKey] = interaction.values;
    saveCustomRoles(customRoles);

    const mentions = interaction.values.length > 0 ? interaction.values.map(id => `<@&${id}>`).join(', ') : '*список очищен*';
    return interaction.update({
      content: `✅ Доступ для **${ACCESS_ROLE_LABELS[accKey] || accKey}** обновлён: ${mentions}`,
      components: []
    });
  }

  // =========================================================================
  // 📡 НАСТРОЙКА СЛУЖЕБНЫХ КАНАЛОВ И КАТЕГОРИЙ
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_channels_cfg') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('ap_ch_pick')
      .setPlaceholder('📡 Выберите служебный канал или категорию...')
      .addOptions(
        Object.entries(SYSTEM_CHANNEL_LABELS).slice(0, 25).map(([k, label]) => ({
          label: label.slice(0, 100),
          description: `Текущий ID: ${config.CHANNELS[k] || 'не задан'}`,
          value: k
        }))
      );

    return interaction.reply({
      content: '📡 Выберите служебный канал или категорию для перепривязки:',
      components: [new ActionRowBuilder().addComponents(select)],
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_ch_pick') {
    const chKey = interaction.values.at(0);
    const isCat = chKey.endsWith('_CATEGORY');
    const isVoice = chKey.endsWith('_VOICE') || chKey === 'CAPTS_VOICE_ID';

    const chSelect = new ChannelSelectMenuBuilder()
      .setCustomId(`ap_ch_save_${chKey}`)
      .setPlaceholder('Выберите канал или категорию...')
      .setChannelTypes(
        isCat ? [ChannelType.GuildCategory] : (isVoice ? [ChannelType.GuildVoice] : [ChannelType.GuildText])
      );

    return interaction.update({
      content: `📡 Выберите канал для **${SYSTEM_CHANNEL_LABELS[chKey] || chKey}**:`,
      components: [new ActionRowBuilder().addComponents(chSelect)]
    });
  }

  if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('ap_ch_save_')) {
    const chKey = interaction.customId.replace('ap_ch_save_', '');
    const chId = interaction.values.at(0);
    const customCh = getCustomChannels();
    customCh[chKey] = chId;
    saveCustomChannels(customCh);

        return interaction.update({
      content: `✅ Канал **${SYSTEM_CHANNEL_LABELS[chKey] || chKey}** успешно обновлён: <#${chId}>`,
      components: []
    });
  }

  // =========================================================================
  // 🛡 КОНСТРУКТОР РОЛЕЙ И КАНАЛОВ СЕРВЕРА
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_role_builder') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_rb_create_role').setLabel('➕ Создать новую роль').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ap_rb_edit_perms').setLabel('👁 Настроить доступ к каналам').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ap_rb_create_ch').setLabel('📁 Создать канал').setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({
      content: '🛡 **Конструктор ролей и каналов сервера:**\nСоздавайте роли, настраивайте видимость каналов и создавайте новые разделы.',
      components: [row],
      ephemeral: true
    });
  }

  if (interaction.isButton() && interaction.customId === 'ap_rb_create_role') {
    const modal = new ModalBuilder()
      .setCustomId('ap_modal_rb_createrole')
      .setTitle('Создание новой роли');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('r_name').setLabel('Название роли').setPlaceholder('Например: 4 | Main+').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('r_color').setLabel('HEX-цвет (например #3498DB)').setValue('#5865F2').setStyle(TextInputStyle.Short).setRequired(false)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('r_preset').setLabel('Шаблон прав (member / mod / high / admin)').setValue('member').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('r_hoist').setLabel('Показывать отдельно в списке? (Да / Нет)').setValue('Да').setStyle(TextInputStyle.Short).setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ap_modal_rb_createrole') {
    const name = interaction.fields.getTextInputValue('r_name').trim();
    const color = interaction.fields.getTextInputValue('r_color').trim() || '#5865F2';
    const preset = interaction.fields.getTextInputValue('r_preset').trim().toLowerCase();
    const hoist = ['да', 'yes', '+'].includes(interaction.fields.getTextInputValue('r_hoist').trim().toLowerCase());

    const permMap = {
      member: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
      mod: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.MuteMembers, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
      high: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
      admin: [PermissionFlagsBits.Administrator]
    };

    try {
      const createdRole = await interaction.guild.roles.create({
        name,
        color: settings.resolveColor(color, '#5865F2'),
        hoist,
        mentionable: true,
        permissions: permMap[preset] || permMap.member,
        reason: `Создано через админ-панель (${interaction.user.tag})`
      });

      const chSelect = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId(`ap_rb_setch_${createdRole.id}`)
          .setPlaceholder('Выберите каналы/категории для открытия доступа (до 15)...')
          .setMinValues(0)
          .setMaxValues(15)
      );

      sendAdminLog(interaction.guild, '🛡 Создана роль через админ-панель', `Админ: <@${interaction.user.id}>\nРоль: <@&${createdRole.id}> (\`${name}\`)`, '#2ECC71');
      return interaction.reply({
        content: `✅ Роль <@&${createdRole.id}> создана! Выберите каналы/категории, к которым открыть ей доступ:`,
        components: [chSelect],
        ephemeral: true
      });
    } catch {
      return interaction.reply({ content: '❌ Не удалось создать роль. Проверьте права бота («Управлять ролями»).', ephemeral: true });
    }
  }

  if (interaction.isButton() && interaction.customId === 'ap_rb_edit_perms') {
    const roleSelect = new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('ap_rb_pick_role_perms')
        .setPlaceholder('Выберите роль для настройки видимости каналов...')
    );
    return interaction.reply({ content: '🎭 Выберите роль, которой нужно настроить доступ к каналам:', components: [roleSelect], ephemeral: true });
  }

  if (interaction.isRoleSelectMenu() && interaction.customId === 'ap_rb_pick_role_perms') {
    const roleId = interaction.values.at(0);
    const chSelect = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(`ap_rb_setch_${roleId}`)
        .setPlaceholder('Выберите каналы/категории для открытия доступа (до 15)...')
        .setMinValues(1)
        .setMaxValues(15)
    );
    return interaction.update({ content: `👁 Выберите каналы или категории, которые должна **видеть** роль <@&${roleId}>:`, components: [chSelect] });
  }

  if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('ap_rb_setch_')) {
    const roleId = interaction.customId.replace('ap_rb_setch_', '');
    const channelIds = interaction.values;
    let updatedCount = 0;

    for (const chId of channelIds) {
      const ch = interaction.guild.channels.cache.get(chId);
      if (ch && ch.permissionOverwrites) {
        await ch.permissionOverwrites.edit(roleId, {
          ViewChannel: true,
          SendMessages: true,
          Connect: true,
          Speak: true,
          ReadMessageHistory: true
        }).then(() => updatedCount++).catch(() => {});
      }
    }

    return interaction.update({
      content: `✅ Доступ для роли <@&${roleId}> открыт в **${updatedCount}** каналах/категориях!`,
      components: []
    });
  }

  if (interaction.isButton() && interaction.customId === 'ap_rb_create_ch') {
    const modal = new ModalBuilder().setCustomId('ap_modal_rb_createch').setTitle('Создание нового канала');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('ch_name').setLabel('Название канала').setPlaceholder('Например: информация-состава').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('ch_type').setLabel('Тип канала (text или voice)').setValue('text').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('ch_cat').setLabel('ID категории (необязательно)').setStyle(TextInputStyle.Short).setRequired(false)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('ch_private').setLabel('Приватный только для семьи? (Да / Нет)').setValue('Да').setStyle(TextInputStyle.Short).setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ap_modal_rb_createch') {
    const name = interaction.fields.getTextInputValue('ch_name').trim();
    const typeStr = interaction.fields.getTextInputValue('ch_type').trim().toLowerCase();
    const catId = interaction.fields.getTextInputValue('ch_cat').trim() || undefined;
    const isPrivate = ['да', 'yes', '+'].includes(interaction.fields.getTextInputValue('ch_private').trim().toLowerCase());

    const overwrites = isPrivate && config.ROLES.FAMQ
      ? [
          { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: config.ROLES.FAMQ, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] },
          { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] }
        ]
      : undefined;

    try {
      const ch = await interaction.guild.channels.create({
        name,
        type: typeStr === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText,
        parent: catId,
        permissionOverwrites: overwrites
      });
      return interaction.reply({ content: `✅ Канал ${ch} успешно создан!`, ephemeral: true });
    } catch {
      return interaction.reply({ content: '❌ Ошибка создания канала. Проверьте ID категории и права бота.', ephemeral: true });
    }
  }

    // =========================================================================
  // 👤 УПРАВЛЕНИЕ ИГРОКОМ (РАНГ, TIER, НИК, ИСКЛЮЧЕНИЕ)
  // =========================================================================
  if (interaction.isButton() && interaction.customId === 'ap_manage_user') {
    const row = new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('ap_sel_manage_user')
        .setPlaceholder('Выберите участника семьи...')
    );
    return interaction.reply({ content: '👤 Выберите участника для управления:', components: [row], ephemeral: true });
  }

  if (interaction.isUserSelectMenu() && interaction.customId === 'ap_sel_manage_user') {
    const targetId = interaction.values.at(0);
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member) return interaction.update({ content: '❌ Участник не найден на сервере.', components: [] });

    const eco = getJson(FILES.ECONOMY, {});
    const warns = getJson(FILES.WARNS, {});
    const pts = eco[targetId]?.points || 0;
    const mpCount = eco[targetId]?.eventsCount || 0;
    const wCount = warns[targetId] || 0;

    const embed = new EmbedBuilder()
      .setTitle(`👤 Карточка игрока: ${member.displayName}`)
      .setColor('#5865F2')
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: 'Discord', value: `<@${targetId}> (\`${targetId}\`)`, inline: true },
        { name: 'Статистика', value: `💎 **${pts}** б. | ⚔️ **${mpCount}** МП | ⚠️ **${wCount}/3**`, inline: true },
        { name: 'Роли', value: member.roles.cache.filter(r => r.id !== interaction.guild.id).map(r => `<@&${r.id}>`).join(' ') || 'Нет' }
      );

    const r1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ap_u_nick_${targetId}`).setLabel('✏️ Изменить ник').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`ap_u_tier_${targetId}`).setLabel('🎯 Выдать Tier').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`ap_u_kick_${targetId}`).setLabel('👢 Исключить из семьи').setStyle(ButtonStyle.Danger)
    );

    const extraLeaderRanks = [
      { key: 'rank_10_depl', label: '10 | Dep Leader', add: [config.ROLES.DEP_LEADER, config.ROLES.HIGH_STAFF].filter(Boolean) },
      { key: 'rank_11_lead', label: '11 | Leader', add: [config.ROLES.LEADER, config.ROLES.HIGH_STAFF].filter(Boolean) }
    ].filter(r => r.add.length > 0);

    const allCardRanks = [
      ...Object.entries(settings.getPromoRanks()).map(([k, info]) => ({ key: k, label: info.label })),
      ...extraLeaderRanks.map(r => ({ key: r.key, label: r.label }))
    ];

    const rankOptions = allCardRanks.slice(0, 25).map(r => ({
      label: r.label.slice(0, 100),
      description: 'Назначить этот ранг игроку',
      value: `${targetId}:${r.key}`
    }));

    const r2 = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ap_u_setrank')
        .setPlaceholder('📈 Установить ранг игроку...')
        .addOptions(rankOptions)
    );

    return interaction.update({ content: null, embeds: [embed], components: [r1, r2] });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_u_setrank') {
    const [targetId, rankKey] = interaction.values.at(0).split(':');
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);

    const extraMap = {
      rank_10_depl: { label: '10 | Dep Leader', add: [config.ROLES.DEP_LEADER, config.ROLES.HIGH_STAFF].filter(Boolean) },
      rank_11_lead: { label: '11 | Leader', add: [config.ROLES.LEADER, config.ROLES.HIGH_STAFF].filter(Boolean) }
    };

    const rankInfo = settings.getPromoRanks()[rankKey] || extraMap[rankKey];
    if (!member || !rankInfo) return interaction.reply({ content: '❌ Ошибка выбора ранга.', ephemeral: true });

    const allRankIds = getAllRankRoleIds();
    await member.roles.remove(allRankIds).catch(() => {});
    if (Array.isArray(rankInfo.add) && rankInfo.add.length > 0) {
      await member.roles.add(rankInfo.add).catch(() => {});
    }

    const { updatePortfolioRank } = require('./portfolio');
    await updatePortfolioRank(interaction.guild, targetId, rankInfo.label).catch(() => {});

    sendAdminLog(interaction.guild, '📈 Смена ранга через админ-панель', `Админ: <@${interaction.user.id}>\nИгрок: <@${targetId}>\nНовый ранг: **${rankInfo.label}**`, '#2ECC71');
    return interaction.reply({ content: `✅ Игроку <@${targetId}> установлен ранг **${rankInfo.label}**!`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_u_nick_')) {
    const targetId = interaction.customId.replace('ap_u_nick_', '');
    const modal = new ModalBuilder().setCustomId(`ap_modal_nick_${targetId}`).setTitle('Смена ника игроку');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('new_nick').setLabel('Новый ник (Имя_Фамилия | #Статик)').setStyle(TextInputStyle.Short).setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_nick_')) {
    const targetId = interaction.customId.replace('ap_modal_nick_', '');
    const newNick = interaction.fields.getTextInputValue('new_nick').trim();
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ Участник не найден.', ephemeral: true });

    await member.setNickname(newNick).catch(() => {});
    return interaction.reply({ content: `✅ Ник игрока <@${targetId}> изменён на \`${newNick}\`.`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_u_tier_')) {
    const targetId = interaction.customId.replace('ap_u_tier_', '');
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ap_settier_${targetId}_1`).setLabel('Tier 1').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`ap_settier_${targetId}_2`).setLabel('Tier 2').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`ap_settier_${targetId}_3`).setLabel('Tier 3').setStyle(ButtonStyle.Secondary)
    );
    return interaction.reply({ content: `🎯 Выберите уровень Tier для <@${targetId}>:`, components: [row], ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_settier_')) {
    const [, targetId, tierNum] = interaction.customId.split('_');
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member) return interaction.update({ content: '❌ Участник не найден.', components: [] });

    const tierMap = { '1': config.ROLES.TIER_1, '2': config.ROLES.TIER_2, '3': config.ROLES.TIER_3 };
    const allTiers = Object.values(tierMap).filter(Boolean);
    await member.roles.remove(allTiers).catch(() => {});
    if (tierMap[tierNum]) await member.roles.add(tierMap[tierNum]).catch(() => {});

    return interaction.update({ content: `✅ Игроку <@${targetId}> выдана роль **Tier ${tierNum}**!`, components: [] });
  }

  if (interaction.isButton() && interaction.customId.startsWith('ap_u_kick_')) {
    const targetId = interaction.customId.replace('ap_u_kick_', '');
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ Участник не найден.', ephemeral: true });

    const rolesToRemove = member.roles.cache.filter(r => r.id !== interaction.guild.id && !r.managed).map(r => r.id);
    await member.roles.remove(rolesToRemove).catch(() => {});

    const catId = config.CHANNELS.PORTFOLIO_CATEGORY;
    if (catId) {
      const pCh = interaction.guild.channels.cache.find(c => c.parentId === catId && c.topic && c.topic.includes(targetId));
      if (pCh) await pCh.delete('Исключение из семьи').catch(() => {});
    }

    sendAdminLog(interaction.guild, '👢 Исключение из семьи', `Админ: <@${interaction.user.id}>\nИсключён: <@${targetId}>`, '#E74C3C');
    return interaction.reply({ content: `✅ У игрока <@${targetId}> сняты все семейные роли и удалён портфель.`, ephemeral: true });
  }

  // =========================================================================
  // 💵 БАЛЛЫ / ⚠️ ВЫГОВОРЫ / ⛔ ЧС / 📋 УПРАВЛЕНИЕ НАБОРОМ
  // =========================================================================
  if (interaction.isButton() && (interaction.customId === 'ap_add_points' || interaction.customId === 'ap_rem_points')) {
    const mode = interaction.customId === 'ap_add_points' ? 'add' : 'rem';
    const row = new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder().setCustomId(`ap_pts_user_${mode}`).setPlaceholder('Выберите игрока...')
    );
    return interaction.reply({ content: mode === 'add' ? '💵 Кому начислить баллы?' : '📉 У кого снять баллы?', components: [row], ephemeral: true });
  }

  if (interaction.isUserSelectMenu() && interaction.customId.startsWith('ap_pts_user_')) {
    const mode = interaction.customId.replace('ap_pts_user_', '');
    const targetId = interaction.values.at(0);
    const modal = new ModalBuilder().setCustomId(`ap_modal_pts_${mode}_${targetId}`).setTitle(mode === 'add' ? 'Начислить баллы' : 'Снять баллы');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('amount').setLabel('Количество баллов').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('reason').setLabel('Причина').setStyle(TextInputStyle.Short).setRequired(false)
      )
    );
    return interaction.showModal(modal);
  }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_pts_')) {
    const [, , , mode, targetId] = interaction.customId.split('_');
    const amount = parseInt(interaction.fields.getTextInputValue('amount').trim(), 10);
    const reason = interaction.fields.getTextInputValue('reason').trim() || 'Через админ-панель';
    if (isNaN(amount) || amount <= 0) return interaction.reply({ content: '❌ Введите корректное число.', ephemeral: true });

    const eco = getJson(FILES.ECONOMY, {});
    if (!eco[targetId]) eco[targetId] = { points: 0, voiceMinutes: 0, eventsCount: 0 };
    eco[targetId].points = mode === 'add' ? (eco[targetId].points || 0) + amount : Math.max(0, (eco[targetId].points || 0) - amount);
    saveJson(FILES.ECONOMY, eco);

    sendAdminLog(interaction.guild, mode === 'add' ? '💵 Начисление баллов' : '📉 Снятие баллов', `Админ: <@${interaction.user.id}>\nИгрок: <@${targetId}>\nСумма: **${amount}** б.\nПричина: ${reason}`, mode === 'add' ? '#2ECC71' : '#E74C3C');
    return interaction.reply({ content: `✅ Баланс <@${targetId}> обновлён: **${eco[targetId].points}** б.`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === 'ap_warns') {
    const row = new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder().setCustomId('ap_warn_user').setPlaceholder('Выберите игрока...')
    );
    return interaction.reply({ content: '⚠️ Выберите игрока для выдачи/снятия выговора:', components: [row], ephemeral: true });
  }

  if (interaction.isUserSelectMenu() && interaction.customId === 'ap_warn_user') {
    const targetId = interaction.values.at(0);
    const warns = getJson(FILES.WARNS, {});
    const count = warns[targetId] || 0;
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`ap_w_give_${targetId}`).setLabel('➕ Выдать выговор').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`ap_w_rem_${targetId}`).setLabel('➖ Снять выговор').setStyle(ButtonStyle.Success)
    );
    return interaction.update({ content: `⚠️ У игрока <@${targetId}> сейчас **${count}/3** выговоров:`, components: [row] });
  }

  if (interaction.isButton() && (interaction.customId.startsWith('ap_w_give_') || interaction.customId.startsWith('ap_w_rem_'))) {
    const isGive = interaction.customId.startsWith('ap_w_give_');
    const targetId = interaction.customId.replace(isGive ? 'ap_w_give_' : 'ap_w_rem_', '');
    const warns = getJson(FILES.WARNS, {});
    const current = warns[targetId] || 0;
    const next = isGive ? Math.min(3, current + 1) : Math.max(0, current - 1);

    if (next === 0) delete warns[targetId];
    else warns[targetId] = next;
    saveJson(FILES.WARNS, warns);

    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    await syncWarnRoles(member, next);

    const extraNote = next >= 3 ? '\n🚨 **Достигнут лимит 3/3 — семейные роли автоматически сняты!**' : '';
    sendAdminLog(interaction.guild, isGive ? '⚠️ Выдан выговор' : '✅ Снят выговор', `Админ: <@${interaction.user.id}>\nИгрок: <@${targetId}>\nТекущий счётчик: **${next}/3**${extraNote}`, isGive ? '#E74C3C' : '#2ECC71');
    return interaction.update({ content: `✅ Обновлено! У <@${targetId}> теперь **${next}/3** выговоров.${extraNote}`, components: [] });
  }

  if (interaction.isButton() && interaction.customId === 'ap_blacklist') {
    const adminData = getJson(FILES.ADMIN, { recruitOpen: true, captOpen: true, rpOpen: true, blacklist: [] });
    const list = (adminData.blacklist || []).map((b, i) => `${i + 1}. <@${b.userId}> (\`${b.userId}\`) — ${b.reason}`).join('\n') || '*Чёрный список пуст*';
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_bl_add_btn').setLabel('➕ Добавить в ЧС').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ap_bl_rem_btn').setLabel('➖ Убрать из ЧС').setStyle(ButtonStyle.Secondary)
    );
    return interaction.reply({ content: `⛔ **Чёрный список семьи:**\n${list.slice(0, 1800)}`, components: [row], ephemeral: true });
  }

  if (interaction.isButton() && (interaction.customId === 'ap_bl_add_btn' || interaction.customId === 'ap_bl_rem_btn')) {
    const isAdd = interaction.customId === 'ap_bl_add_btn';
    const modal = new ModalBuilder().setCustomId(isAdd ? 'ap_modal_bl_add' : 'ap_modal_bl_rem').setTitle(isAdd ? 'Добавить в ЧС' : 'Убрать из ЧС');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('uid').setLabel('Discord ID игрока').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      ...(isAdd ? [new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('reason').setLabel('Причина занесения в ЧС').setStyle(TextInputStyle.Short).setRequired(true)
      )] : [])
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && (interaction.customId === 'ap_modal_bl_add' || interaction.customId === 'ap_modal_bl_rem')) {
    const uid = interaction.fields.getTextInputValue('uid').trim();
    const adminData = getJson(FILES.ADMIN, { recruitOpen: true, captOpen: true, rpOpen: true, blacklist: [] });
    if (!Array.isArray(adminData.blacklist)) adminData.blacklist = [];

    if (interaction.customId === 'ap_modal_bl_add') {
      const reason = interaction.fields.getTextInputValue('reason').trim();
      adminData.blacklist.push({ userId: uid, reason, by: interaction.user.username });
      saveJson(FILES.ADMIN, adminData);
      return interaction.reply({ content: `⛔ \`${uid}\` добавлен в чёрный список.`, ephemeral: true });
    } else {
      adminData.blacklist = adminData.blacklist.filter(b => b.userId !== uid);
      saveJson(FILES.ADMIN, adminData);
      return interaction.reply({ content: `✅ \`${uid}\` удалён из чёрного списка.`, ephemeral: true });
    }
  }

  if (interaction.isButton() && (interaction.customId === 'ap_recruit_ctl' || interaction.customId.startsWith('ap_rec_tog_'))) {
    const adminData = getJson(FILES.ADMIN, { recruitOpen: true, captOpen: true, rpOpen: true, blacklist: [] });
    if (adminData.recruitOpen === undefined) adminData.recruitOpen = true;
    if (adminData.captOpen === undefined) adminData.captOpen = true;
    if (adminData.rpOpen === undefined) adminData.rpOpen = true;

    if (interaction.customId === 'ap_rec_tog_all') adminData.recruitOpen = !adminData.recruitOpen;
    if (interaction.customId === 'ap_rec_tog_capt') adminData.captOpen = !adminData.captOpen;
    if (interaction.customId === 'ap_rec_tog_rp') adminData.rpOpen = !adminData.rpOpen;

    if (interaction.customId.startsWith('ap_rec_tog_')) {
      saveJson(FILES.ADMIN, adminData);
    }

    const statusText =
      `📋 **Управление статусами набора в семью:**\n\n` +
      `• **Общий набор:** ${adminData.recruitOpen ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}\n` +
      `• **⚔️ Capt-состав:** ${adminData.captOpen ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}\n` +
      `• **🎭 RP-состав:** ${adminData.rpOpen ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}`;

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_rec_tog_all').setLabel(adminData.recruitOpen ? 'Закрыть общий набор' : 'Открыть общий набор').setStyle(adminData.recruitOpen ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ap_rec_tog_capt').setLabel(adminData.captOpen ? 'Закрыть Capt' : 'Открыть Capt').setStyle(adminData.captOpen ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ap_rec_tog_rp').setLabel(adminData.rpOpen ? 'Закрыть RP' : 'Открыть RP').setStyle(adminData.rpOpen ? ButtonStyle.Danger : ButtonStyle.Success)
    );

    if (interaction.customId === 'ap_recruit_ctl') {
      return interaction.reply({ content: statusText, components: [row], ephemeral: true });
    }
    return interaction.update({ content: statusText, components: [row] });
  }

  // 🔍 АУДИТ РОЛЕЙ И НИКОВ
  if (interaction.isButton() && interaction.customId === 'ap_audit') {
    await interaction.deferReply({ ephemeral: true });
    if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});
    const famMembers = interaction.guild.members.cache.filter(m => !m.user.bot && config.ROLES.FAMQ && m.roles.cache.has(config.ROLES.FAMQ));
    const badNicks = famMembers.filter(m => !m.displayName.includes('|') && !m.displayName.includes('#'));

    const embed = new EmbedBuilder()
      .setTitle('🔍 Аудит состава семьи')
      .setColor('#3498DB')
      .addFields(
        { name: '👥 Всего с ролью семьи', value: `**${famMembers.size}** чел.`, inline: true },
        { name: '⚠️ Ник не по форме (без | и #)', value: badNicks.size > 0 ? badNicks.map(m => `<@${m.id}> (\`${m.displayName}\`)`).slice(0, 20).join('\n') : 'Все ники в норме!', inline: false }
      );
    return interaction.editReply({ embeds: [embed] });
  }

  // 💼 КОНТРОЛЬ ПОРТФЕЛЕЙ
  if (interaction.isButton() && interaction.customId === 'ap_portfolios') {
    await interaction.deferReply({ ephemeral: true });
    if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});

    const catId = config.CHANNELS.PORTFOLIO_CATEGORY;
    const pChannels = interaction.guild.channels.cache.filter(
      c => c.parentId === catId && c.topic && c.topic.startsWith('Личный портфель')
    );

    const famMembers = interaction.guild.members.cache.filter(
      m => !m.user.bot && config.ROLES.FAMQ && m.roles.cache.has(config.ROLES.FAMQ)
    );

    const missing = famMembers.filter(m => !pChannels.some(ch => ch.topic.includes(m.id)));
    const missingList = missing.size > 0
      ? missing.map(m => `• <@${m.id}> (\`${m.displayName}\`)`).slice(0, 35).join('\n')
      : '✅ Все участники семьи создали личный портфель!';

    const embed = new EmbedBuilder()
            .setTitle('💼 Контроль личных портфелей')
      .setColor('#9B59B6')
      .addFields(
        { name: '📁 Создано портфелей', value: `**${pChannels.size} шт.** в <#${catId}>`, inline: true },
        { name: '⚠️ Без портфеля', value: `**${missing.size} чел.**`, inline: true },
        { name: '📋 Список участников без портфеля', value: missingList.slice(0, 1024), inline: false }
      )
      .setTimestamp();

    const components = [];
    if (missing.size > 0) {
      components.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('ap_portfolios_remind')
            .setLabel(`📩 Напомнить в ЛС (${missing.size} чел.)`)
            .setStyle(ButtonStyle.Primary)
        )
      );
    }

    return interaction.editReply({ embeds: [embed], components });
  }

  if (interaction.isButton() && interaction.customId === 'ap_portfolios_remind') {
    await interaction.deferUpdate();
    if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});

    const catId = config.CHANNELS.PORTFOLIO_CATEGORY;
    const pChannels = interaction.guild.channels.cache.filter(
      c => c.parentId === catId && c.topic && c.topic.startsWith('Личный портфель')
    );
    const famMembers = interaction.guild.members.cache.filter(
      m => !m.user.bot && config.ROLES.FAMQ && m.roles.cache.has(config.ROLES.FAMQ)
    );
    const missing = famMembers.filter(m => !pChannels.some(ch => ch.topic.includes(m.id)));

    let sent = 0;
    for (const [, m] of missing) {
      const ok = await m.send(
        `💼 **Напоминание от руководства ${interaction.guild.name}!**\nУ вас до сих пор не создан **личный портфель**. Пожалуйста, создайте его в канале портфелей, иначе вы не сможете получить повышение!`
      ).then(() => true).catch(() => false);
      if (ok) sent++;
    }

    return interaction.editReply({
      content: `✅ Напоминание о создании портфеля отправлено в ЛС **${sent} из ${missing.size}** участников!`,
      components: []
    });
  }

  // 🛡 МОДЕРАЦИЯ
  if (interaction.isButton() && interaction.customId === 'ap_mod') {
    const chSelect = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('ap_mod_sel_channel')
        .setPlaceholder('Выберите канал для очистки сообщений...')
        .setChannelTypes(ChannelType.GuildText)
    );
    return interaction.reply({
      content: '🛡 Выберите текстовый канал, в котором нужно удалить сообщения:',
      components: [chSelect],
      ephemeral: true
    });
  }

  if (interaction.isChannelSelectMenu() && interaction.customId === 'ap_mod_sel_channel') {
    const channelId = interaction.values.at(0);
    const modal = new ModalBuilder()
      .setCustomId(`ap_modal_clear_${channelId}`)
      .setTitle('Очистка сообщений в канале');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('cnt')
          .setLabel('Сколько сообщений удалить (1–100)?')
          .setPlaceholder('Например: 20')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_clear_')) {
    const channelId = interaction.customId.replace('ap_modal_clear_', '');
    const targetCh = interaction.guild.channels.cache.get(channelId);
    if (!targetCh) return interaction.reply({ content: '❌ Выбранный канал не найден.', ephemeral: true });

    const cnt = Math.min(100, Math.max(1, parseInt(interaction.fields.getTextInputValue('cnt'), 10) || 10));
    const deleted = await targetCh.bulkDelete(cnt, true).catch(() => null);

    sendAdminLog(interaction.guild, '🧹 Очистка сообщений (Модерация)', `Админ: <@${interaction.user.id}>\nКанал: <#${channelId}>\nУдалено: **${deleted ? deleted.size : 0}** шт.`, '#E67E22');
    return interaction.reply({ content: `🧹 В канале <#${channelId}> удалено сообщений: **${deleted ? deleted.size : 0}**.`, ephemeral: true });
  }

  // 📊 ДАЙДЖЕСТ АКТИВНОСТИ И ВИНРЕЙТ СЕМЬИ
  if (interaction.isButton() && interaction.customId === 'ap_activity') {
    await interaction.deferReply({ ephemeral: true });
    if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});

    const eco = getJson(FILES.ECONOMY, {});
    const act = getJson(FILES.ACTIVITY, {});
    const evStats = getJson(FILES.EVENTS_STATS, { totalWins: 0, totalLosses: 0, byType: {} });

    const top = Object.entries(eco)
      .sort((a, b) => (b[1].points || 0) - (a[1].points || 0))
      .slice(0, 10);

    const topText = top.length > 0
      ? top.map(([uid, d], i) => `${i + 1}. <@${uid}> — **${d.points || 0}** б. | ⚔️ **${d.eventsCount || 0}** МП | 🎙 ${Math.floor((d.voiceMinutes || 0) / 60)} ч.`).join('\n')
      : 'Данных пока нет.';

    const totalGames = (evStats.totalWins || 0) + (evStats.totalLosses || 0);
    const winrate = totalGames > 0 ? Math.round((evStats.totalWins / totalGames) * 100) : 0;
    const typeBreakdown = Object.entries(evStats.byType || {})
      .map(([t, s]) => `• **${t}:** ${s.wins || 0}W / ${s.losses || 0}L`)
      .join('\n') || '*Матчи ещё не зафиксированы*';

    const fiveDaysMs = 5 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const famMembers = interaction.guild.members.cache.filter(
      m => !m.user.bot &&
           config.ROLES.FAMQ && m.roles.cache.has(config.ROLES.FAMQ) &&
           (!config.ROLES.VACATION || !m.roles.cache.has(config.ROLES.VACATION))
    );

    const inactive = famMembers.filter(m => {
      const last = act[m.id]?.lastSeen || 0;
      return last > 0 && (now - last) > fiveDaysMs;
    });

    const inactiveText = inactive.size > 0
      ? inactive.map(m => {
          const days = Math.floor((now - act[m.id].lastSeen) / (24 * 60 * 60 * 1000));
          return `• <@${m.id}> — неактив **${days} дн.**`;
        }).slice(0, 15).join('\n')
      : '✅ Неактивных (> 5 дней без отпуска) не найдено.';

    const embed = new EmbedBuilder()
      .setTitle('📊 Дайджест активности и винрейт семьи')
      .setColor('#3498DB')
      .addFields(
        { name: `🏆 Винрейт МП: ${winrate}% (${evStats.totalWins || 0}W / ${evStats.totalLosses || 0}L)`, value: typeBreakdown.slice(0, 1024), inline: false },
        { name: '💎 Топ-10 по баллам, МП и войсу', value: topText.slice(0, 1024), inline: false },
        { name: '💤 Молчуны > 5 дней (без отпуска)', value: inactiveText.slice(0, 1024), inline: false }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }

  // 📅 ОТПУСК / 💤 АФК / 🕵️ АКТИВ РЕКРУТОВ / 👑 СОСТАВ СТАФФА / 🎥 ОТКАТЫ
  if (interaction.isButton() && ['ap_vacations', 'ap_afk_stats', 'ap_recruit_stats', 'ap_staff_list', 'ap_request_vods'].includes(interaction.customId)) {
    if (interaction.customId === 'ap_vacations') {
      if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});
      const vac = interaction.guild.members.cache.filter(m => !m.user.bot && config.ROLES.VACATION && m.roles.cache.has(config.ROLES.VACATION));
      return interaction.reply({ content: `📅 **В отпуске сейчас (${vac.size}):**\n${vac.map(m => `• <@${m.id}>`).join('\n') || 'Никого нет в отпуске.'}`, ephemeral: true });
    }
    if (interaction.customId === 'ap_afk_stats') {
      const afkCh = interaction.guild.channels.cache.get(config.CHANNELS.AFK_VOICE);
      const inAfk = afkCh ? afkCh.members.filter(m => !m.user.bot) : null;
      return interaction.reply({ content: `💤 **В АФК-войсе сейчас (${inAfk ? inAfk.size : 0}):**\n${inAfk && inAfk.size > 0 ? inAfk.map(m => `• <@${m.id}>`).join('\n') : 'В АФК-канале пусто.'}`, ephemeral: true });
    }
    if (interaction.customId === 'ap_recruit_stats') {
      const stats = getJson(FILES.STAFF_RATING, {});
      const list = Object.entries(stats).map(([uid, s], i) => `${i + 1}. <@${uid}> — Принято: **${s.accepted || 0}** | Отказов: **${s.declined || 0}**`).join('\n') || 'Статистика пока пуста.';
      return interaction.reply({ content: `🕵️ **Статистика отдела рекрутинга:**\n${list}`, ephemeral: true });
    }
    if (interaction.customId === 'ap_request_vods') {
      const select = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId('ap_vods_users').setPlaceholder('Выберите игроков (до 10)...').setMinValues(1).setMaxValues(10)
      );
      return interaction.reply({ content: '🎥 Выберите игроков для запроса отката:', components: [select], ephemeral: true });
    }
    if (interaction.customId === 'ap_staff_list') {
      if (interaction.guild.members.cache.size < 5) await interaction.guild.members.fetch().catch(() => {});
      const staffRoles = [
        { name: '11 | Leader', id: config.ROLES.LEADER },
        { name: '10 | Dep Leader', id: config.ROLES.DEP_LEADER },
        { name: '9 | Caller', id: config.ROLES.CALLER },
        { name: '8 | Chief Recruit', id: config.ROLES.CHIEF_RECRUIT },
        { name: '7 | Dep Chief Recruit', id: config.ROLES.DEP_CHIEF_RECRUIT },
        { name: '6 | High', id: config.ROLES.RANK_6_HIGH }
      ].filter(r => r.id);

      const lines = staffRoles.map(r => {
        const members = interaction.guild.members.cache.filter(m => !m.user.bot && m.roles.cache.has(r.id));
        const list = members.size > 0 ? members.map(m => `<@${m.id}>`).join(', ') : '*пусто*';
        return `• **${r.name}:** ${list}`;
      });

      return interaction.reply({ content: `👑 **Руководящий состав семьи:**\n\n${lines.join('\n')}`, ephemeral: true });
    }
  }

    // 🛒 РЕДАКТОР МАГАЗИНА, НАГРАД ЗА ЗАДАНИЯ, ВОЙСА И СБОРОВ
  if (interaction.isButton() && interaction.customId === 'ap_shop') {
    const v = settings.ECONOMY.voice;
    const ev = settings.ECONOMY.eventRewards;
    const itemsText = Object.values(settings.ECONOMY.shopItems).map(it => `• **${it.label}** — \`${it.cost} б.\``).join('\n');
    const actsText = Object.values(settings.ECONOMY.activities).map(ac => `• **${ac.label}** — \`+${ac.points} б.\``).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('🛒 Настройка магазина, заданий, войса и сборов')
      .setColor('#9B59B6')
      .addFields(
        { name: '🎙 Голосовой онлайн', value: `**+${v.POINTS_PER_INTERVAL} б.** каждые **${v.CHECK_INTERVAL_MINUTES} мин.**`, inline: true },
        { name: '⚔️ Авто-баллы за сборы', value: `WIN: **+${ev.WIN} б.** | LOSE: **+${ev.LOSE} б.**`, inline: true },
        { name: '💎 Награды за задания', value: actsText, inline: false },
        { name: '🛍 Товары в магазине', value: itemsText, inline: false }
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ap_eco_edit_shop').setLabel('🛍 Цены товаров').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ap_eco_edit_acts').setLabel('💎 Баллы за задания').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ap_eco_edit_voice').setLabel('🎙 Войс и сборы (WIN/LOSE)').setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === 'ap_eco_edit_shop') {
    const items = settings.ECONOMY.shopItems;
    const select = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ap_eco_sel_shop')
        .setPlaceholder('👇 Выберите товар для изменения...')
        .addOptions(Object.entries(items).map(([k, v]) => ({ label: `${v.label} (${v.cost} б.)`, description: (v.description || '').slice(0, 100), value: k })))
    );
    return interaction.reply({ content: '🛍 Выберите товар:', components: [select], ephemeral: true });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_eco_sel_shop') {
    const key = interaction.values.at(0);
    const item = settings.ECONOMY.shopItems[key];
    const modal = new ModalBuilder().setCustomId(`ap_modal_ecoshop_${key}`).setTitle('Редактор товара');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('s_label').setLabel('Название товара').setValue(item.label).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('s_cost').setLabel('Цена в баллах (число)').setValue(String(item.cost)).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('s_desc').setLabel('Описание товара').setValue(item.description || '').setStyle(TextInputStyle.Short).setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_ecoshop_')) {
    const key = interaction.customId.replace('ap_modal_ecoshop_', '');
    const label = interaction.fields.getTextInputValue('s_label').trim();
    const cost = Math.max(1, parseInt(interaction.fields.getTextInputValue('s_cost').trim(), 10) || 100);
    const description = interaction.fields.getTextInputValue('s_desc').trim();

    const customEco = getJson('economy_custom.json', {});
    if (!customEco.shopItems) customEco.shopItems = {};
    customEco.shopItems[key] = { label, cost, description };
    saveJson('economy_custom.json', customEco);

    await refreshPublishedPanel(interaction.guild, 'SHOP_PANEL');
    return interaction.reply({ content: `✅ Товар **${label}** обновлён (цена: **${cost} б.**), панель магазина в канале перерисована!`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === 'ap_eco_edit_acts') {
    const acts = settings.ECONOMY.activities;
    const select = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ap_eco_sel_act')
        .setPlaceholder('👇 Выберите задание...')
        .addOptions(Object.entries(acts).map(([k, v]) => ({ label: `${v.label} (+${v.points} б.)`, description: (v.desc || '').slice(0, 100), value: k })))
    );
    return interaction.reply({ content: '💎 Выберите активность:', components: [select], ephemeral: true });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'ap_eco_sel_act') {
    const key = interaction.values.at(0);
    const act = settings.ECONOMY.activities[key];
    const modal = new ModalBuilder().setCustomId(`ap_modal_ecoact_${key}`).setTitle('Награда за задание');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('a_label').setLabel('Название задания').setValue(act.label).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('a_pts').setLabel('Сколько баллов давать (число)').setValue(String(act.points)).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('a_desc').setLabel('Описание / условие').setValue(act.desc || '').setStyle(TextInputStyle.Short).setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_ecoact_')) {
    const key = interaction.customId.replace('ap_modal_ecoact_', '');
    const label = interaction.fields.getTextInputValue('a_label').trim();
    const points = Math.max(1, parseInt(interaction.fields.getTextInputValue('a_pts').trim(), 10) || 10);
    const desc = interaction.fields.getTextInputValue('a_desc').trim();

    const customEco = getJson('economy_custom.json', {});
    if (!customEco.activities) customEco.activities = {};
    customEco.activities[key] = { label, points, desc };
    saveJson('economy_custom.json', customEco);

    await refreshPublishedPanel(interaction.guild, 'POINTS_PANEL');
    return interaction.reply({ content: `✅ Задание **${label}** обновлено (**+${points} б.**), панель баллов в канале перерисована!`, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === 'ap_eco_edit_voice') {
    const v = settings.ECONOMY.voice;
    const ev = settings.ECONOMY.eventRewards;
    const modal = new ModalBuilder().setCustomId('ap_modal_ecovoice').setTitle('Настройка баллов за войс и сборы');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v_mins').setLabel('Интервал войса в минутах (например: 20)').setValue(String(v.CHECK_INTERVAL_MINUTES)).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v_pts').setLabel('Баллов за интервал войса (например: 5)').setValue(String(v.POINTS_PER_INTERVAL)).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ev_win').setLabel('Авто-баллы всему составу за ПОБЕДУ (WIN)').setValue(String(ev.WIN)).setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ev_lose').setLabel('Авто-баллы всему составу за ПОРАЖЕНИЕ (LOSE)').setValue(String(ev.LOSE)).setStyle(TextInputStyle.Short).setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ap_modal_ecovoice') {
    const mins = Math.max(1, parseInt(interaction.fields.getTextInputValue('v_mins').trim(), 10) || 20);
    const pts = Math.max(1, parseInt(interaction.fields.getTextInputValue('v_pts').trim(), 10) || 5);
    const evWin = Math.max(0, parseInt(interaction.fields.getTextInputValue('ev_win').trim(), 10) || 25);
    const evLose = Math.max(0, parseInt(interaction.fields.getTextInputValue('ev_lose').trim(), 10) || 10);

    const customEco = getJson('economy_custom.json', {});
    customEco.voice = { CHECK_INTERVAL_MINUTES: mins, POINTS_PER_INTERVAL: pts, IGNORE_DEAFENED: true };
    customEco.eventRewards = { WIN: evWin, LOSE: evLose };
    saveJson('economy_custom.json', customEco);

    const { startVoicePointsTracker } = require('./economy');
    startVoicePointsTracker(client);
    await refreshPublishedPanel(interaction.guild, 'POINTS_PANEL');

    return interaction.reply({ content: `✅ Обновлено: войс **+${pts} б.** / **${mins} мин.**, сборы WIN **+${evWin} б.** / LOSE **+${evLose} б.**!`, ephemeral: true });
  }

  if (interaction.isUserSelectMenu() && interaction.customId === 'ap_vods_users') {
    const ids = interaction.values;
    const modal = new ModalBuilder().setCustomId(`ap_modal_vods_${ids.join('-')}`).setTitle('Массовый запрос откатов');
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('vod_mp').setLabel('С какого МП нужен откат?').setPlaceholder('Капт / ВЗ / MCL').setStyle(TextInputStyle.Short).setRequired(true)));
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ap_modal_vods_')) {
    const ids = interaction.customId.replace('ap_modal_vods_', '').split('-');
    const mp = interaction.fields.getTextInputValue('vod_mp').trim();
    let ok = 0;
    for (const uid of ids) {
      const u = await client.users.fetch(uid).catch(() => null);
      if (u) {
        const sent = await u.send(`🎥 **Запрос отката от руководства ${interaction.guild.name}!**\nСрочно загрузите откат с мероприятия: **${mp}** в свой личный портфель.`).then(() => true).catch(() => false);
                if (sent) ok++;
      }
    }
    return interaction.reply({ content: `✅ Запрос отката отправлен в ЛС **${ok} из ${ids.length}** игрокам.`, ephemeral: true });
  }
}

module.exports = { adminCommand, handleAdmin, buildAdminPanelEmbed, buildAdminPanelRows };





