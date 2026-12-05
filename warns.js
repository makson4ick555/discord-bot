const config = require('./config');
const settings = require('./settings');
const { getJson, saveJson } = require('./db');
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
  UserSelectMenuBuilder,
  PermissionFlagsBits
} = require('discord.js');

const WARNS_FILE = 'warns_data.json';

function loadWarns() {
  return getJson(WARNS_FILE, {});
}

function saveWarns(data) {
  saveJson(WARNS_FILE, data);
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

function canManageWarns(member) {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  return settings.getAccessRoles('WARN_STAFF').some(r => member.roles.cache.has(r));
}

const warnInfoPanelCommand = new SlashCommandBuilder()
  .setName('панель_информация')
  .setDescription('Отправить информационную панель о системе выговоров')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const warnPanelCommand = new SlashCommandBuilder()
  .setName('панель_выговоров')
  .setDescription('Отправить панель с кнопками Обжаловать и Отработать выговор')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const giveWarnCommand = new SlashCommandBuilder()
  .setName('выговор')
  .setDescription('Выдать выговор участнику семьи')
  .addUserOption(opt => opt.setName('участник').setDescription('Кому выдать выговор').setRequired(true))
  .addStringOption(opt => opt.setName('причина').setDescription('Причина выдачи выговора').setRequired(true))
  .addStringOption(opt => opt.setName('доказательства').setDescription('Ссылка на скриншот или откат (необязательно)').setRequired(false));

const removeWarnCommand = new SlashCommandBuilder()
  .setName('снять_выговор')
  .setDescription('Снять 1 выговор с участника семьи')
  .addUserOption(opt => opt.setName('участник').setDescription('С кого снять выговор').setRequired(true))
  .addStringOption(opt => opt.setName('причина').setDescription('Причина снятия выговора').setRequired(true));

const warnCommands = [warnInfoPanelCommand, warnPanelCommand, giveWarnCommand, removeWarnCommand];

async function handleWarns(interaction, client) {
  const wCfg = settings.getPanelConfig('WARNS_INFO');

  // 0. /панель_информация или /панель_выговоров
  if (interaction.isChatInputCommand() && (interaction.commandName === 'панель_информация' || interaction.commandName === 'панель_выговоров')) {
    const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...wCfg, _panelKey: 'WARNS_INFO' }, '#E74C3C');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_warn_appeal')
        .setLabel((wCfg.buttons?.appeal || '⚖️ Обжаловать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_warn_workoff')
        .setLabel((wCfg.buttons?.workoff || '🛠 Отработать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_check_my_warns')
        .setLabel((wCfg.buttons?.check || '📊 Мои выговоры').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_staff_give_warn')
        .setLabel((wCfg.buttons?.give || '⚠️ Выдать выговор').slice(0, 80))
        .setStyle(ButtonStyle.Danger)
    );

    const sent = await interaction.channel.send({ embeds: [embed], components: [row] });
    const customAll = getCustomPanels();
    customAll.WARNS_INFO = { ...(customAll.WARNS_INFO || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель выговоров успешно опубликована!', ephemeral: true });
  }

  // Кнопка "Проверить мои выговоры"
  if (interaction.isButton() && interaction.customId === 'btn_check_my_warns') {
    const warnsData = loadWarns();
    const count = warnsData[interaction.user.id] || 0;

    return interaction.reply({
      content: count > 0
        ? `⚠️ У тебя сейчас активных выговоров: **${count} / 3**.`
        : '✅ У тебя нет активных выговоров (**0 / 3**). Так держать!',
      ephemeral: true
    });
  }

  // 2. Команда /выговор
  if (interaction.isChatInputCommand() && interaction.commandName === 'выговор') {
    if (!canManageWarns(interaction.member)) {
      return interaction.reply({ content: '❌ У вас нет прав для выдачи выговоров!', ephemeral: true });
    }

    const targetUser = interaction.options.getUser('участник');
    const reason = interaction.options.getString('причина');
    const proof = interaction.options.getString('доказательства') || 'Не приложены';
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

    const warnsData = loadWarns();
    const currentCount = Math.min(3, (warnsData[targetUser.id] || 0) + 1);
    warnsData[targetUser.id] = currentCount;
    saveWarns(warnsData);

    await syncWarnRoles(targetMember, currentCount);

    const isCritical = currentCount >= 3;
    const infoEmbed = new EmbedBuilder()
      .setTitle(isCritical ? '🚨 ВЫДАН 3/3 ВЫГОВОР (СНЯТИЕ РОЛЕЙ)' : '⚠️ Выдан выговор')
      .setColor(isCritical ? '#992D22' : '#E74C3C')
      .setThumbnail(targetUser.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${targetUser.id}> (${targetUser.tag})`, inline: true },
        { name: '👮 Выдал', value: `<@${interaction.user.id}>`, inline: true },
        { name: '📊 Всего выговоров', value: `**${currentCount} / 3**`, inline: true },
        { name: '📝 Причина', value: reason, inline: false },
        { name: '📎 Доказательства', value: proof, inline: false }
      )
      .setTimestamp();

    const infoChannel = client.channels.cache.get(config.CHANNELS.WARNS_INFO);
    if (infoChannel) {
      const ping = config.ROLES.CHECKER ? `<@&${config.ROLES.CHECKER}> ` : '';
      await infoChannel.send({
        content: isCritical ? `${ping}Участник <@${targetUser.id}> набрал **3/3** выговора!` : `<@${targetUser.id}>`,
        embeds: [infoEmbed]
      }).catch(() => {});
    }

    await targetUser.send(
      `⚠️ Вам был выдан выговор в семье **${interaction.guild.name}**!\n**Счётчик:** ${currentCount}/3\n**Выдал:** ${interaction.user.tag}\n**Причина:** ${reason}`
    ).catch(() => {});

    return interaction.reply({
      content: `✅ Выговор выдан игроку <@${targetUser.id}>. Текущий счётчик: **${currentCount}/3**.${isCritical ? '\n🚨 Семейные роли автоматически сняты!' : ''}`,
      ephemeral: true
    });
  }

  // 3. Команда /снять_выговор
  if (interaction.isChatInputCommand() && interaction.commandName === 'снять_выговор') {
    if (!canManageWarns(interaction.member)) {
      return interaction.reply({ content: '❌ У вас нет прав для снятия выговоров!', ephemeral: true });
    }

    const targetUser = interaction.options.getUser('участник');
    const reason = interaction.options.getString('причина');
    const warnsData = loadWarns();
    const currentCount = warnsData[targetUser.id] || 0;

    if (currentCount <= 0) {
      return interaction.reply({ content: `⚠️ У игрока <@${targetUser.id}> нет активных выговоров.`, ephemeral: true });
    }

    const newCount = currentCount - 1;
    if (newCount === 0) delete warnsData[targetUser.id];
    else warnsData[targetUser.id] = newCount;
    saveWarns(warnsData);

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    await syncWarnRoles(targetMember, newCount);

    const infoEmbed = new EmbedBuilder()
      .setTitle('🟢 Выговор снят')
      .setColor('#2ECC71')
      .setThumbnail(targetUser.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${targetUser.id}> (${targetUser.tag})`, inline: true },
        { name: '👮 Снял', value: `<@${interaction.user.id}>`, inline: true },
        { name: '📊 Осталось выговоров', value: `**${newCount} / 3**`, inline: true },
        { name: '📝 Причина снятия', value: reason, inline: false }
      )
      .setTimestamp();

    const infoChannel = client.channels.cache.get(config.CHANNELS.WARNS_INFO);
    if (infoChannel) {
      await infoChannel.send({ content: `<@${targetUser.id}>`, embeds: [infoEmbed] }).catch(() => {});
    }

    return interaction.reply({
      content: `✅ С игрока <@${targetUser.id}> снят 1 выговор. Осталось: **${newCount}/3**.`,
      ephemeral: true
    });
  }

    // 4. Нажатие кнопок "Обжаловать" или "Отработать"
  if (interaction.isButton() && (interaction.customId === 'btn_warn_appeal' || interaction.customId === 'btn_warn_workoff')) {
    const warnsData = loadWarns();
    const currentCount = warnsData[interaction.user.id] || 0;

    if (currentCount <= 0) {
      return interaction.reply({ content: '✅ У тебя нет активных выговоров!', ephemeral: true });
    }

    const isAppeal = interaction.customId === 'btn_warn_appeal';
    const modal = new ModalBuilder()
      .setCustomId(isAppeal ? 'modal_warn_appeal' : 'modal_warn_workoff')
      .setTitle(isAppeal ? 'Обжалование выговора' : 'Отработка выговора');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('warn_nick')
          .setLabel('Ваш игровой Ник и Статик ID')
          .setPlaceholder('Например: Ivan_Begov | #12345')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('warn_who')
          .setLabel(isAppeal ? 'Кто и за что выдал выговор?' : 'За что был получен выговор?')
          .setPlaceholder(isAppeal ? 'Например: Ник старшего / неявка на строй' : 'Например: Неявка на МП')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('warn_proof')
          .setLabel(isAppeal ? 'Объяснение и доказательства (ссылки)' : 'Доказательства отработки (ссылки)')
          .setPlaceholder(isAppeal ? 'Опишите ситуацию и приложите ссылку на скрин/откат' : 'Ссылки на скриншоты выполненной работы')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  // 5. Отправка формы в канал Обжалования или Отработки
  if (interaction.isModalSubmit() && (interaction.customId === 'modal_warn_appeal' || interaction.customId === 'modal_warn_workoff')) {
    const isAppeal = interaction.customId === 'modal_warn_appeal';
    const nick = interaction.fields.getTextInputValue('warn_nick').trim();
    const who = interaction.fields.getTextInputValue('warn_who').trim();
    const proof = interaction.fields.getTextInputValue('warn_proof').trim();

    const warnsData = loadWarns();
    const currentCount = warnsData[interaction.user.id] || 1;

    const targetChannelId = isAppeal ? config.CHANNELS.WARNS_APPEAL : config.CHANNELS.WARNS_WORKOFF;
    const targetChannel = client.channels.cache.get(targetChannelId);

    if (!targetChannel) {
      return interaction.reply({
        content: `❌ Канал для ${isAppeal ? 'обжалований' : 'отработок'} не настроен в админ-панели.`,
        ephemeral: true
      });
    }

    const embed = new EmbedBuilder()
      .setTitle(isAppeal ? '⚖️ Новое обжалование выговора' : '🛠 Отчёт на отработку выговора')
      .setColor(isAppeal ? '#F39C12' : '#3498DB')
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: true },
        { name: '🆔 Ник и Статик', value: nick, inline: true },
        { name: '📊 Текущие выговоры', value: `**${currentCount} / 3**`, inline: true },
        { name: isAppeal ? '📌 Кто / за что выдал' : '📌 Причина выговора', value: who, inline: false },
        { name: '📎 Доказательства', value: proof, inline: false }
      )
      .setTimestamp();

    const typeTag = isAppeal ? 'appeal' : 'workoff';
    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`warn_approve_${typeTag}_${interaction.user.id}`)
        .setLabel('✅ Одобрить и снять выговор')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`warn_deny_${typeTag}_${interaction.user.id}`)
        .setLabel('❌ Отклонить')
        .setStyle(ButtonStyle.Danger)
    );

    const ping = config.ROLES.CHECKER ? `<@&${config.ROLES.CHECKER}> ` : '';
    await targetChannel.send({
      content: `${ping}Новая заявка на проверку!`,
      embeds: [embed],
      components: [buttons]
    });

    return interaction.reply({
      content: isAppeal
        ? '✅ Твоё обжалование отправлено старшему составу на рассмотрение!'
        : '✅ Твой отчёт об отработке отправлен старшему составу на проверку!',
      ephemeral: true
    });
  }

  // 6. Проверка заявки старшим составом (Кнопки Одобрить / Отклонить)
  if (interaction.isButton() && (interaction.customId.startsWith('warn_approve_') || interaction.customId.startsWith('warn_deny_'))) {
    if (!canManageWarns(interaction.member)) {
      return interaction.reply({ content: '❌ У вас нет прав для проверки этих заявок!', ephemeral: true });
    }

    const parts = interaction.customId.split('_');
    const decision = parts.at(1);
    const typeTag = parts.at(2);
    const targetUserId = parts.at(3);

    if (decision === 'approve') {
      const warnsData = loadWarns();
      const currentCount = warnsData[targetUserId] || 0;
      const newCount = Math.max(0, currentCount - 1);

      if (newCount === 0) delete warnsData[targetUserId];
      else warnsData[targetUserId] = newCount;
      saveWarns(warnsData);

      const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
      await syncWarnRoles(targetMember, newCount);

      const approvedEmbed = EmbedBuilder.from(interaction.message.embeds.at(0))
        .setColor('#2ECC71')
        .setTitle(typeTag === 'appeal' ? '✅ Обжалование ОДОБРЕНО' : '✅ Отработка ЗАСЧИТАНА')
        .addFields({
          name: '👮 Проверил',
          value: `<@${interaction.user.id}> (Выговор снят, осталось: **${newCount}/3**)`,
          inline: false
        });

      await interaction.update({ content: '', embeds: [approvedEmbed], components: [] });

      const infoChannel = client.channels.cache.get(config.CHANNELS.WARNS_INFO);
      if (infoChannel) {
        const infoLog = new EmbedBuilder()
          .setTitle('🟢 Выговор снят')
          .setColor('#2ECC71')
          .addFields(
            { name: '👤 Участник', value: `<@${targetUserId}>`, inline: true },
            { name: '👮 Снял', value: `<@${interaction.user.id}>`, inline: true },
            { name: '📊 Осталось выговоров', value: `**${newCount} / 3**`, inline: true },
            { name: '📝 Основание', value: typeTag === 'appeal' ? 'Одобрено обжалование' : 'Отработка выговора', inline: false }
          )
          .setTimestamp();
        await infoChannel.send({ content: `<@${targetUserId}>`, embeds: [infoLog] }).catch(() => {});
      }

      if (targetMember) {
        await targetMember.send(
          `✅ Ваша заявка (${typeTag === 'appeal' ? 'обжалование' : 'отработка'}) одобрена! 1 выговор снят. Осталось: **${newCount}/3**.`
        ).catch(() => {});
      }
    }

    if (decision === 'deny') {
      const rejectModal = new ModalBuilder()
        .setCustomId(`modal_warndeny_${typeTag}_${targetUserId}_${interaction.message.id}`)
        .setTitle('Причина отказа');

      rejectModal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('deny_reason')
            .setLabel('Укажите причину отклонения')
            .setPlaceholder('Например: Недостаточно доказательств / не выполнены все условия')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
        )
      );

      return interaction.showModal(rejectModal);
    }
  }

  // 7. Обработка причины отклонения обжалования/отработки
  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_warndeny_')) {
    const parts = interaction.customId.split('_');
    const typeTag = parts.at(2);
    const targetUserId = parts.at(3);
    const msgId = parts.at(4);
    const reason = interaction.fields.getTextInputValue('deny_reason').trim();

    const targetMsg = await interaction.channel.messages.fetch(msgId).catch(() => null);
    if (targetMsg) {
      const deniedEmbed = EmbedBuilder.from(targetMsg.embeds.at(0))
        .setColor('#E74C3C')
        .setTitle(typeTag === 'appeal' ? '❌ Обжалование ОТКЛОНЕНО' : '❌ Отработка ОТКЛОНЕНА')
        .addFields(
          { name: '👮 Отклонил', value: `<@${interaction.user.id}>`, inline: true },
          { name: '💬 Причина', value: reason, inline: false }
        );

      await targetMsg.edit({ content: '', embeds: [deniedEmbed], components: [] });
    }

    const targetUser = await client.users.fetch(targetUserId).catch(() => null);
    if (targetUser) {
      await targetUser.send(
        `❌ Ваша заявка (${typeTag === 'appeal' ? 'обжалование' : 'отработка'} выговора) была отклонена.\n**Причина:** ${reason}`
      ).catch(() => {});
    }

    return interaction.reply({ content: '✅ Заявка отклонена, участник уведомлён.', ephemeral: true });
  }

  // 8. Выдача выговора через кнопку на панели
  if (interaction.isButton() && interaction.customId === 'btn_staff_give_warn') {
    if (!canManageWarns(interaction.member)) {
      return interaction.reply({ content: '❌ Эта кнопка доступна только старшему составу!', ephemeral: true });
    }

    const userSelect = new UserSelectMenuBuilder()
      .setCustomId('select_warn_target_user')
      .setPlaceholder('👇 Выбери участника, которому выдать выговор...');

    return interaction.reply({
      content: 'Выбери нарушителя из списка ниже:',
      components: [new ActionRowBuilder().addComponents(userSelect)],
      ephemeral: true
    });
  }

  if (interaction.isUserSelectMenu() && interaction.customId === 'select_warn_target_user') {
    const targetUserId = interaction.values.at(0);

    const modal = new ModalBuilder()
      .setCustomId(`modal_panel_givewarn_${targetUserId}`)
      .setTitle('Выдача выговора участнику');

        modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_warn_reason')
          .setLabel('Причина выговора')
          .setPlaceholder('Например: Неявка на МП / нарушение правил семьи')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_warn_proof')
          .setLabel('Доказательства (ссылка, необязательно)')
          .setPlaceholder('Вставь ссылку на скриншот или откат')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_panel_givewarn_')) {
    const targetUserId = interaction.customId.replace('modal_panel_givewarn_', '');
    const reason = interaction.fields.getTextInputValue('panel_warn_reason').trim();
    const proof = interaction.fields.getTextInputValue('panel_warn_proof')?.trim() || 'Не приложены';

    const targetUser = await client.users.fetch(targetUserId).catch(() => null);
    const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);

    if (!targetUser) {
      return interaction.reply({ content: '❌ Не удалось найти выбранного пользователя.', ephemeral: true });
    }

    const warnsData = loadWarns();
    const currentCount = Math.min(3, (warnsData[targetUser.id] || 0) + 1);
    warnsData[targetUser.id] = currentCount;
    saveWarns(warnsData);

    await syncWarnRoles(targetMember, currentCount);

    const isCritical = currentCount >= 3;
    const infoEmbed = new EmbedBuilder()
      .setTitle(isCritical ? '🚨 ВЫДАН 3/3 ВЫГОВОР (СНЯТИЕ РОЛЕЙ)' : '⚠️ Выдан выговор')
      .setColor(isCritical ? '#992D22' : '#E74C3C')
      .setThumbnail(targetUser.displayAvatarURL())
      .addFields(
        { name: '👤 Участник', value: `<@${targetUser.id}> (${targetUser.tag})`, inline: true },
        { name: '👮 Выдал', value: `<@${interaction.user.id}>`, inline: true },
        { name: '📊 Всего выговоров', value: `**${currentCount} / 3**`, inline: true },
        { name: '📝 Причина', value: reason, inline: false },
        { name: '📎 Доказательства', value: proof, inline: false }
      )
      .setTimestamp();

    const infoChannel = client.channels.cache.get(config.CHANNELS.WARNS_INFO);
    if (infoChannel) {
      const ping = config.ROLES.CHECKER ? `<@&${config.ROLES.CHECKER}> ` : '';
      await infoChannel.send({
        content: isCritical ? `${ping}Участник <@${targetUser.id}> набрал **3/3** выговора!` : `<@${targetUser.id}>`,
        embeds: [infoEmbed]
      }).catch(() => {});
    }

    await targetUser.send(
      `⚠️ Вам был выдан выговор в семье **${interaction.guild.name}**!\n**Счётчик:** ${currentCount}/3\n**Выдал:** ${interaction.user.tag}\n**Причина:** ${reason}`
    ).catch(() => {});

    return interaction.reply({
      content: `✅ Выговор выдан игроку <@${targetUser.id}>. Текущий счётчик: **${currentCount}/3**.${isCritical ? '\n🚨 Семейные роли автоматически сняты!' : ''}`,
      ephemeral: true
    });
  }
}

module.exports = { warnCommands, handleWarns, syncWarnRoles };
