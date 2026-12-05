const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder
} = require('discord.js');
const settings = require('./settings');
const { getJson, saveJson } = require('./db');

const CUSTOM_PANELS_FILE = 'panels_custom.json';
const CUSTOM_ROLES_FILE = 'roles_custom.json';
const CUSTOM_CHANNELS_FILE = 'channels_custom.json';

function getCustomPanels() {
  return getJson(CUSTOM_PANELS_FILE, {});
}

function saveCustomPanels(data) {
  saveJson(CUSTOM_PANELS_FILE, data);
}

function getCustomRoles() {
  return getJson(CUSTOM_ROLES_FILE, {});
}

function saveCustomRoles(data) {
  saveJson(CUSTOM_ROLES_FILE, data);
}

function getCustomChannels() {
  return getJson(CUSTOM_CHANNELS_FILE, {});
}

function saveCustomChannels(data) {
  saveJson(CUSTOM_CHANNELS_FILE, data);
}

function getMergedPanelConfig(panelKey) {
  return settings.getPanelConfig(panelKey);
}

function renderPanelPayload(panelKey, guild) {
  const cfg = getMergedPanelConfig(panelKey);
  const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...cfg, _panelKey: panelKey }, '#2B2D31');

  if (panelKey === 'ADMIN_PANEL') {
    const { buildAdminPanelRows } = require('./admin_panel');
    if (!cfg.thumbnail && guild) embed.setThumbnail(guild.iconURL({ dynamic: true }));
    return { embeds: [embed], components: buildAdminPanelRows() };
  }

  if (panelKey === 'RECRUIT') {
    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('recruit_select_branch')
        .setPlaceholder(cfg.placeholder || '👇 Выбери направление для вступления...')
        .addOptions([
          {
            label: cfg.options?.captLabel || '⚔️ Capt Состав',
            description: (cfg.options?.captDesc || 'Капты и турниры').slice(0, 100),
            value: 'Capt'
          },
          {
            label: cfg.options?.rpLabel || '🎭 RP Состав',
            description: (cfg.options?.rpDesc || 'RP контент и развитие').slice(0, 100),
            value: 'RP'
          }
        ])
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'PROMO') {
    const ranks = settings.getPromoRanks();
    const options = Object.entries(ranks).map(([k, v]) => ({
      label: (v.label || k).slice(0, 100),
      description: (v.description || 'Повышение ранга').slice(0, 100),
      value: k
    }));

    if (options.length === 0) {
      return { embeds: [embed], components: [] };
    }

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('select_promo_rank')
        .setPlaceholder(cfg.placeholder || '👇 Выбери ранг для повышения...')
        .addOptions(options.slice(0, 25))
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'PORTFOLIO') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_portfolio_modal')
        .setLabel((cfg.buttons?.create || '📁 Создать личный портфель').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'AFK') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_take_afk')
        .setLabel((cfg.buttons?.afk || '💤 Взять АФК').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_take_vacation')
        .setLabel((cfg.buttons?.vacation || '🏖 Взять отпуск').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_return_active')
        .setLabel((cfg.buttons?.returnActive || '🟢 Вернуться в строй').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'EVENTS') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('evt_create_capt')
        .setLabel((cfg.buttons?.capt || '🔫 Капт').slice(0, 80))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('evt_create_mcl')
        .setLabel((cfg.buttons?.mcl || '🏆 MCL / Турнир').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('evt_create_vz')
        .setLabel((cfg.buttons?.vz || '📦 ВЗ / Поставка / ФЗ').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('evt_create_rp')
        .setLabel((cfg.buttons?.rp || '🎭 Семейное РП').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'POINTS_PANEL') {
    const acts = settings.ECONOMY.activities;
    const options = Object.entries(acts).map(([k, v]) => ({
      label: `${v.label} (+${v.points} б.)`.slice(0, 100),
      description: (v.desc || 'Отчёт на баллы').slice(0, 100),
      value: k
    }));

    const components = [];
    if (options.length > 0) {
      components.push(
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId('eco_select_activity')
            .setPlaceholder(cfg.placeholder || '👇 Выбери активность...')
            .addOptions(options.slice(0, 25))
        )
      );
    }

    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('eco_my_balance')
          .setLabel((cfg.buttons?.balance || '💳 Мой баланс и войс').slice(0, 80))
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('eco_show_top')
          .setLabel((cfg.buttons?.top || '🏆 Топ по баллам').slice(0, 80))
          .setStyle(ButtonStyle.Primary)
      )
    );
    return { embeds: [embed], components };
  }

  if (panelKey === 'SHOP_PANEL') {
    const items = settings.ECONOMY.shopItems;
    const options = Object.entries(items).map(([k, v]) => ({
      label: `${v.label} — ${v.cost} б.`.slice(0, 100),
      description: (v.description || 'Награда из магазина').slice(0, 100),
      value: k
    }));

    const components = [];
    if (options.length > 0) {
      components.push(
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId('eco_shop_buy')
            .setPlaceholder(cfg.placeholder || '👇 Выбери товар...')
            .addOptions(options.slice(0, 25))
        )
      );
    }

    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('eco_my_balance')
          .setLabel((cfg.buttons?.balance || '💳 Проверить мой баланс').slice(0, 80))
          .setStyle(ButtonStyle.Secondary)
      )
    );
    return { embeds: [embed], components };
  }

  if (panelKey === 'PAYOUT_PANEL') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('eco_request_payout')
        .setLabel((cfg.buttons?.request || '💰 Запросить выплату').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'FEEDBACK') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('fb_btn_idea')
        .setLabel((cfg.buttons?.idea || '💡 Предложить идею').slice(0, 80))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('fb_btn_question')
        .setLabel((cfg.buttons?.question || '👑 Вопрос лидеру').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'SKUPKA_PANEL') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ext_skupka_btn')
        .setLabel((cfg.buttons?.submit || '📦 Сдать лут на премию').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'CONTRACTS_PANEL') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ext_contract_take')
        .setLabel((cfg.buttons?.take || '⏳ Взял контракт').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('ext_contract_done')
        .setLabel((cfg.buttons?.done || '✅ Закрыл контракт').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'GIVEAWAY_PANEL') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ext_gw_create_btn')
        .setLabel((cfg.buttons?.create || '🎁 Создать розыгрыш').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'WARNS_INFO') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_warn_appeal')
        .setLabel((cfg.buttons?.appeal || '⚖️ Обжаловать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_warn_workoff')
        .setLabel((cfg.buttons?.workoff || '🛠 Отработать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_check_my_warns')
        .setLabel((cfg.buttons?.check || '📊 Мои выговоры').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_staff_give_warn')
                .setLabel((cfg.buttons?.give || '⚠️ Выдать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Danger)
    );
    return { embeds: [embed], components: [row] };
  }

  if (panelKey === 'SCLAD') {
    const { buildScladEmbed, buildScladButtons } = require('./sclad_discipline');
    return { embeds: [buildScladEmbed()], components: buildScladButtons() };
  }

  if (panelKey === 'DISCIPLINE') {
    const { buildDisciplineEmbed, buildDisciplineButtons } = require('./sclad_discipline');
    return { embeds: [buildDisciplineEmbed()], components: buildDisciplineButtons() };
  }

  if (panelKey === 'MAPS') {
    const maps = getJson('maps_data.json', settings.DEFAULT_MAPS || {});
    const options = Object.entries(maps).map(([k, v]) => ({
      label: (v.name || k).slice(0, 100),
      description: (v.shortDesc || 'Тактика карты').slice(0, 100),
      value: k
    }));
    if (options.length > 0) {
      const row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('auto_select_map')
          .setPlaceholder(cfg.placeholder || '👇 Выберите карту капта...')
          .addOptions(options.slice(0, 25))
      );
      return { embeds: [embed], components: [row] };
    }
  }

  if (panelKey === 'RULES') {
    const { buildRulesEmbed } = require('./rules');
    const rulesData = getJson('rules_data.json', {});
    const mergedRules = {
      ...rulesData,
      ...(cfg.title ? { title: cfg.title } : {}),
      ...(cfg.description ? { description: cfg.description } : {}),
      ...(cfg.color ? { color: cfg.color } : {}),
      ...(cfg.image !== undefined ? { image: cfg.image } : {}),
      ...(cfg.footer !== undefined ? { footer: cfg.footer } : {})
    };

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('rules_builder_open')
        .setLabel('🛠 Редактор правил (Админ)')
        .setStyle(ButtonStyle.Secondary)
    );
    return { embeds: [buildRulesEmbed(mergedRules)], components: [row] };
  }

  return { embeds: [embed], components: [] };
}

async function publishPanelToChannel(guild, panelKey, channelId) {
  if (!guild || !channelId) return { ok: false, error: 'Не указан канал' };
  const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return { ok: false, error: 'Канал не найден' };

  const customAll = getCustomPanels();
  const prev = customAll[panelKey];
  if (prev?.channelId && prev?.messageId) {
    const oldCh = guild.channels.cache.get(prev.channelId);
    if (oldCh) {
      const oldMsg = await oldCh.messages.fetch(prev.messageId).catch(() => null);
      if (oldMsg) await oldMsg.delete().catch(() => {});
    }
  }

  const payload = renderPanelPayload(panelKey, guild);
  const sent = await channel.send(payload).catch(() => null);
  if (!sent) return { ok: false, error: 'Нет прав на отправку сообщений в канал' };

  customAll[panelKey] = { ...(customAll[panelKey] || {}), channelId: channel.id, messageId: sent.id };
  saveCustomPanels(customAll);

  if (panelKey === 'RULES') {
    const rData = getJson('rules_data.json', {});
    rData.channelId = channel.id;
    rData.messageId = sent.id;
    saveJson('rules_data.json', rData);
  }
  return { ok: true, message: sent };
}

async function refreshPublishedPanel(guild, panelKey) {
  if (!guild) return false;
  const customAll = getCustomPanels();
  const saved = customAll[panelKey];
  if (!saved?.channelId || !saved?.messageId) return false;

  const ch = guild.channels.cache.get(saved.channelId) || await guild.channels.fetch(saved.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return false;

  const msg = await ch.messages.fetch(saved.messageId).catch(() => null);
  if (!msg) return false;

  const payload = renderPanelPayload(panelKey, guild);
  await msg.edit(payload).catch(() => {});
  return true;
}

async function deletePublishedPanels(guild, keys) {
  if (!guild) return 0;
  const customAll = getCustomPanels();
  let count = 0;

  for (const key of keys) {
    const saved = customAll[key];
    if (saved?.channelId && saved?.messageId) {
      const ch = guild.channels.cache.get(saved.channelId) || await guild.channels.fetch(saved.channelId).catch(() => null);
      if (ch && ch.isTextBased()) {
        const msg = await ch.messages.fetch(saved.messageId).catch(() => null);
        if (msg) {
          await msg.delete().catch(() => {});
          count++;
        }
      }
      delete customAll[key].messageId;
    }
  }
  saveCustomPanels(customAll);
  return count;
}

module.exports = {
  getCustomPanels,
  saveCustomPanels,
  getCustomRoles,
  saveCustomRoles,
  getCustomChannels,
  saveCustomChannels,
  getMergedPanelConfig,
  renderPanelPayload,
  publishPanelToChannel,
  refreshPublishedPanel,
  deletePublishedPanels
};


