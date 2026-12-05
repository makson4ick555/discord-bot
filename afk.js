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
  PermissionFlagsBits
} = require('discord.js');

const STORAGE_FILE = 'vacation_roles.json';

function loadSavedVacations() {
  return getJson(STORAGE_FILE, {});
}

function saveVacationsData(data) {
  saveJson(STORAGE_FILE, data);
}

const afkCommand = new SlashCommandBuilder()
  .setName('панель_афк')
  .setDescription('Отправить в этот канал панель для оформления АФК и Отпуска')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

function startVacationWatcher(client) {
  setInterval(async () => {
    const guild = client.guilds.cache.get(config.GUILD_ID);
    if (!guild) return;

    const savedData = loadSavedVacations();
    const now = Date.now();
    let changed = false;

    for (const [userId, entry] of Object.entries(savedData)) {
      if (!entry || Array.isArray(entry)) continue;
      if (entry.endAt && now >= entry.endAt && !entry.reminded) {
        entry.reminded = true;
        changed = true;

        const user = await client.users.fetch(userId).catch(() => null);
        if (user) {
          await user.send(
            `⏰ **Срок вашего отпуска в семье ${guild.name} подошёл к концу!**\nНе забудьте зайти в канал АФК/Отпуска и нажать **«🟢 Вернуться в строй»**, чтобы восстановить свои роли.`
          ).catch(() => {});
        }

        const logsCh = client.channels.cache.get(config.CHANNELS.AFK_LOGS);
        if (logsCh) {
          const warnEmbed = new EmbedBuilder()
            .setTitle('⏰ Истёк срок отпуска участника')
            .setColor('#E67E22')
            .setDescription(`У игрока <@${userId}> закончился заявленный срок отпуска (${entry.days || '?'} дн.), но кнопка **«Вернуться в строй»** ещё не нажата.`)
            .setTimestamp();
          await logsCh.send({ embeds: [warnEmbed] }).catch(() => {});
        }
      }
    }

    if (changed) saveVacationsData(savedData);
  }, 15 * 60 * 1000);
}

async function handleAfk(interaction, client) {
  const afkCfg = settings.getPanelConfig('AFK');
  const vacRoleId = config.ROLES.VACATION;

  // 1. Отправка панели с 3 кнопками
  if (interaction.isChatInputCommand() && interaction.commandName === 'панель_афк') {
    const embed = settings.applyPanelStyle(new EmbedBuilder(), { ...afkCfg, _panelKey: 'AFK' }, '#F39C12');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_take_afk')
        .setLabel((afkCfg.buttons?.afk || '💤 Взять АФК').slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_take_vacation')
        .setLabel((afkCfg.buttons?.vacation || '🏖 Взять отпуск').slice(0, 80))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_return_active')
        .setLabel((afkCfg.buttons?.returnActive || '🟢 Вернуться в строй').slice(0, 80))
        .setStyle(ButtonStyle.Success)
    );

    const sent = await interaction.channel.send({ embeds: [embed], components: [row] });
    const customAll = getCustomPanels();
    customAll.AFK = { ...(customAll.AFK || {}), channelId: interaction.channel.id, messageId: sent.id };
    saveCustomPanels(customAll);

    return interaction.reply({ content: '✅ Панель АФК и Отпуска успешно создана!', ephemeral: true });
  }

  // 2. Нажатие кнопок АФК, Отпуск или Возвращение
  if (interaction.isButton()) {
    if (interaction.customId === 'btn_take_afk') {
      const modal = new ModalBuilder()
        .setCustomId('modal_submit_afk')
        .setTitle('Оформление АФК');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('afk_nick')
            .setLabel('Ваш игровой Ник и Статик')
            .setPlaceholder('Например: Ivan_Begov | #12345')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('afk_time')
            .setLabel('На сколько отходите?')
            .setPlaceholder('Например: на 2 часа / до 22:00 по МСК')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('afk_reason')
            .setLabel('Причина АФК')
            .setPlaceholder('Например: Ушёл по делам / учёба / отдых')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
        )
      );
      return interaction.showModal(modal);
    }

    if (interaction.customId === 'btn_take_vacation') {
      if (vacRoleId && interaction.member.roles.cache.has(vacRoleId)) {
        return interaction.reply({ content: '⚠️ Ты уже находишься в отпуске!', ephemeral: true });
      }

      const modal = new ModalBuilder()
        .setCustomId('modal_submit_vacation')
        .setTitle('Оформление отпуска');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('vac_nick')
            .setLabel('Ваш игровой Ник и Статик')
            .setPlaceholder('Например: Ivan_Begov | #12345')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('vac_days')
            .setLabel('На сколько дней отпуск (число от 1 до 30)?')
            .setPlaceholder('Например: 3')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('vac_reason')
            .setLabel('Причина отпуска')
            .setPlaceholder('Например: Уезжаю в другой город / работа')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
        )
      );
      return interaction.showModal(modal);
    }

    if (interaction.customId === 'btn_return_active') {
      const isOnVacation = vacRoleId ? interaction.member.roles.cache.has(vacRoleId) : false;
      const savedData = loadSavedVacations();
      const record = savedData[interaction.user.id];
      const userRolesToRestore = Array.isArray(record) ? record : record?.roles;

      let statusText = 'Вышел из АФК и снова активен.';

      if (isOnVacation || userRolesToRestore) {
        try {
          if (isOnVacation && vacRoleId) {
            await interaction.member.roles.remove(vacRoleId);
          }

          if (Array.isArray(userRolesToRestore) && userRolesToRestore.length > 0) {
            const botHighestPos = interaction.guild.members.me.roles.highest.position;
            const validRoles = userRolesToRestore.filter(roleId => {
              const role = interaction.guild.roles.cache.get(roleId);
              return role && !role.managed && role.position < botHighestPos;
            });

            if (validRoles.length > 0) {
              await interaction.member.roles.add(validRoles);
            }
          }

          delete savedData[interaction.user.id];
          saveVacationsData(savedData);

          statusText = 'Вернулся из отпуска. Прежние роли успешно восстановлены!';
        } catch (err) {
          console.error('Ошибка восстановления ролей:', err);
          return interaction.reply({
            content: '❌ Не удалось восстановить роли. Проверь, что роль бота стоит выше всех ролей семьи.',
            ephemeral: true
          });
        }
      }

      const logsChannel = client.channels.cache.get(config.CHANNELS.AFK_LOGS);
      if (logsChannel) {
        const returnEmbed = new EmbedBuilder()
          .setTitle('🟢 Участник вернулся в строй')
          .setColor('#2ECC71')
          .setDescription(`**Игрок:** <@${interaction.user.id}> (${interaction.user.tag})\n**Статус:** ${statusText}`)
          .setTimestamp();
        await logsChannel.send({ embeds: [returnEmbed] }).catch(() => {});
      }

      return interaction.reply({
        content: `✅ С возвращением! ${statusText}`,
        ephemeral: true
      });
    }
  }

  // 3. Обработка отправленной формы АФК или Отпуска
  if (interaction.isModalSubmit()) {
    const isAfk = interaction.customId === 'modal_submit_afk';
    const isVac = interaction.customId === 'modal_submit_vacation';

    if (!isAfk && !isVac) return;

    const nick = interaction.fields.getTextInputValue(isAfk ? 'afk_nick' : 'vac_nick').trim();
    const reason = interaction.fields.getTextInputValue(isAfk ? 'afk_reason' : 'vac_reason').trim();

    let durationText = '';
    let footerNote = 'Отметка АФК зафиксирована в логах';

    if (isAfk) {
      durationText = interaction.fields.getTextInputValue('afk_time').trim();
    } else {
      const daysRaw = parseInt(interaction.fields.getTextInputValue('vac_days').trim(), 10);
      const days = (!isNaN(daysRaw) && daysRaw > 0 && daysRaw <= 30) ? daysRaw : 3;
      const endAt = Date.now() + days * 24 * 60 * 60 * 1000;
      const endUnix = Math.floor(endAt / 1000);
      durationText = `${days} дн. (до <t:${endUnix}:D>)`;

      const botHighestPos = interaction.guild.members.me.roles.highest.position;
      const currentRoles = interaction.member.roles.cache.filter(
        role => role.id !== interaction.guild.id && !role.managed && role.position < botHighestPos && role.id !== vacRoleId
      );
      const roleIds = currentRoles.map(r => r.id);

      const savedData = loadSavedVacations();
      savedData[interaction.user.id] = {
        roles: roleIds,
        days,
        startedAt: Date.now(),
        endAt,
        reminded: false
      };
      saveVacationsData(savedData);

      try {
        if (roleIds.length > 0) {
          await interaction.member.roles.remove(roleIds);
        }
        if (vacRoleId) {
          await interaction.member.roles.add(vacRoleId);
        }
        footerNote = `Сохранено и временно снято ролей: ${roleIds.length} шт.`;
      } catch (err) {
        console.error('Ошибка при выдаче отпуска:', err);
        footerNote = '⚠️ Ошибка изменения ролей (проверь иерархию роли бота)';
      }
    }

    const logsChannel = client.channels.cache.get(config.CHANNELS.AFK_LOGS);
    if (logsChannel) {
      const logEmbed = new EmbedBuilder()
        .setTitle(isAfk ? '💤 Уход в АФК' : '🏖 Заявление на отпуск')
        .setColor(isAfk ? '#95A5A6' : '#3498DB')
        .setThumbnail(interaction.user.displayAvatarURL())
        .addFields(
          { name: '👤 Участник', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: true },
          { name: '🆔 Ник и Статик', value: nick, inline: true },
          { name: isAfk ? '⏳ Время отсутствия' : '📅 Срок отпуска', value: durationText, inline: false },
          { name: '📝 Причина', value: reason, inline: false }
        )
        .setFooter({ text: footerNote })
        .setTimestamp();

      await logsChannel.send({ embeds: [logEmbed] }).catch(() => {});
    }

    return interaction.reply({
      content: isAfk
        ? `💤 Ты отметился в **АФК** (${durationText}). Не забудь нажать «Вернуться в строй», когда придёшь!`
        : `🏖 Твой **отпуск** (${durationText}) оформлен! Твои текущие роли сохранены и вернутся автоматически, когда ты нажмёшь «Вернуться в строй».`,
      ephemeral: true
    });
  }
}

module.exports = { afkCommand, handleAfk, startVacationWatcher };
