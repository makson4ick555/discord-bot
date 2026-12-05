const config = require('./config');
const settings = require('./settings');
const { getCustomPanels, saveCustomPanels } = require('./panel_manager');
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const portfolioCommand = new SlashCommandBuilder()
  .setName('панель_портфеля')
  .setDescription('Отправить в этот канал кнопку для создания личного портфеля')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

function findUserPortfolioChannel(guild, userId) {
  const catId = config.CHANNELS.PORTFOLIO_CATEGORY;
  if (!guild || !catId) return null;
  return guild.channels.cache.find(
    ch => ch.parentId === catId && ch.topic && ch.topic.includes(userId)
  ) || null;
}

async function createPortfolioForMember(guild, user, { fullName, staticId, rank }) {
  if (!guild || !user) return null;
  const existing = findUserPortfolioChannel(guild, user.id);
  if (existing) return existing;

  const catId = config.CHANNELS.PORTFOLIO_CATEGORY;
  const staffRoleId = config.ROLES.STAFF_PORTFOLIO || config.ROLES.HIGH_STAFF;
  const pCfg = settings.getPanelConfig('PORTFOLIO');

  const cleanName = String(fullName || user.username)
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-|-$/g, '');
  const channelName = `портфель-${cleanName || user.username}`.slice(0, 95);

  const overwrites = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ReadMessageHistory
      ]
    },
    {
      id: guild.client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];

  if (staffRoleId) {
    overwrites.push({
      id: staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    });
  }

  const createdChannel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: catId || undefined,
    topic: `Личный портфель игрока ${fullName} | Owner ID: ${user.id}`,
    permissionOverwrites: overwrites
  }).catch(() => null);

  if (!createdChannel) return null;

  const infoEmbed = new EmbedBuilder()
    .setTitle(`📁 Личный портфель: ${fullName}`)
    .setThumbnail(user.displayAvatarURL())
    .setColor(settings.resolveColor(pCfg.color, '#9B59B6'))
    .addFields(
      { name: '👤 Владелец', value: `<@${user.id}>`, inline: true },
      { name: '🆔 Статик', value: `\`${staticId}\``, inline: true },
      { name: '🎖 Ранг', value: rank, inline: true }
    )
    .setFooter({ text: 'Сюда ты можешь загружать свои скриншоты и отчёты для старшего состава.' })
    .setTimestamp();

  const msg = await createdChannel.send({ content: `<@${user.id}>`, embeds: [infoEmbed] }).catch(() => null);
  if (msg) await msg.pin().catch(() => {});

  return createdChannel;
}

async function updatePortfolioRank(guild, userId, newRankLabel) {
  const ch = findUserPortfolioChannel(guild, userId);
  if (!ch) return false;

  const messages = await ch.messages.fetch({ limit: 10 }).catch(() => null);
  if (!messages) return false;

  const cardMsg = messages.find(m => m.author.id === guild.client.user.id && m.embeds.length > 0 && m.embeds.at(0).title?.startsWith('📁 Личный портфель'));
  if (!cardMsg) return false;

  const oldEmbed = cardMsg.embeds.at(0);
  const updatedEmbed = EmbedBuilder.from(oldEmbed);
  const fields = [...oldEmbed.fields];
  const rankIdx = fields.findIndex(f => f.name.includes('Ранг'));

  if (rankIdx !== -1) {
    fields[rankIdx] = { name: '🎖 Ранг', value: newRankLabel, inline: true };
    updatedEmbed.setFields(fields);
    await cardMsg.edit({ embeds: [updatedEmbed] }).catch(() => {});
    return true;
  }
  return false;
}

async function handlePortfolio(interaction) {
  const pCfg = settings.getPanelConfig('PORTFOLIO');

  // 1. Отправка сообщения с кнопкой
  if (interaction.isChatInputCommand() && interaction.commandName === 'панель_портфеля') {
    const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...pCfg, _panelKey: 'PORTFOLIO' }, '#9B59B6');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_portfolio_modal')
        .setLabel((pCfg.buttons?.create || '📁 Создать личный портфель').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    );

    const sent = await interaction.channel.send({ embeds: [embed], components: [row] });
    const customAll = getCustomPanels();
    customAll.PORTFOLIO = { ...(customAll.PORTFOLIO || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель создания портфеля успешно отправлена!', ephemeral: true });
  }

  // 2. Нажатие на кнопку -> открытие окна с 3 пунктами
  if (interaction.isButton() && interaction.customId === 'open_portfolio_modal') {
    const existingChannel = findUserPortfolioChannel(interaction.guild, interaction.user.id);
    if (existingChannel) {
      return interaction.reply({
        content: `⚠️ У тебя уже есть созданный портфель: ${existingChannel}!`,
        ephemeral: true
      });
    }

    const modal = new ModalBuilder()
      .setCustomId('modal_create_portfolio')
      .setTitle('Создание личного портфеля');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('port_name')
          .setLabel('1. Имя и Фамилия (в игре)')
          .setPlaceholder('Например: Ivan_Begov')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('port_static')
          .setLabel('2. Ваш Статик ID')
          .setPlaceholder('Например: #12345')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('port_rank')
          .setLabel('3. Ваш текущий ранг')
          .setPlaceholder('Например: 1 | Test')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  // 3. Обработка формы -> создание закрытого канала
  if (interaction.isModalSubmit() && interaction.customId === 'modal_create_portfolio') {
    await interaction.deferReply({ ephemeral: true });
    const fullName = interaction.fields.getTextInputValue('port_name').trim();
    const staticId = interaction.fields.getTextInputValue('port_static').trim();
    const rank = interaction.fields.getTextInputValue('port_rank').trim();

    const createdChannel = await createPortfolioForMember(interaction.guild, interaction.user, {
      fullName,
      staticId,
      rank
    });

    if (!createdChannel) {
      return interaction.editReply({
        content: '❌ Не удалось создать канал. Проверь ID категории портфелей в админ-панели и права бота.'
      });
    }

    return interaction.editReply({
      content: `✅ Твой личный портфель успешно создан: ${createdChannel}!`
    });
  }
}

module.exports = {
  portfolioCommand,
  handlePortfolio,
  findUserPortfolioChannel,
  createPortfolioForMember,
  updatePortfolioRank
};
