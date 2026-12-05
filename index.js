const { Client, GatewayIntentBits, Partials, REST, Routes, ActivityType } = require('discord.js');
const config = require('./config');
const { flushAll } = require('./db');

// Подключение модулей
const { adminCommand, handleAdmin } = require('./admin_panel');
const { recruitCommands, handleRecruit } = require('./recruit');
const { promoCommand, handlePromo } = require('./promo');
const { portfolioCommand, handlePortfolio } = require('./portfolio');
const { afkCommand, handleAfk, startVacationWatcher } = require('./afk');
const { warnCommands, handleWarns } = require('./warns');
const { eventCommand, handleEvents } = require('./events');
const { economyCommands, handleEconomy, startVoicePointsTracker } = require('./economy');
const { feedbackCommand, handleFeedback } = require('./feedback');
const { rulesCommand, handleRules } = require('./rules');
const { extraCommands, handleExtra } = require('./extra_features');
const { scladDisciplineCommands, handleScladDiscipline } = require('./sclad_discipline');
const { setupAutomation, automationCommands, handleAutomation } = require('./automation');
const { setupLogs } = require('./logs');
const { helpCommands, handleHelp } = require('./help');
const { setupAutoBackup } = require('./backup');

if (!config.TOKEN) {
  console.error('❌ ОШИБКА: Не указан DISCORD_TOKEN в файле .env!');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildPresences
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User, Partials.GuildMember]
});

// Собираем все команды для регистрации в Discord
const allCommands = [
  adminCommand,
  ...recruitCommands,
  promoCommand,
  portfolioCommand,
  afkCommand,
  ...warnCommands,
  eventCommand,
  ...economyCommands,
  feedbackCommand,
  rulesCommand,
  ...extraCommands,
  ...scladDisciplineCommands,
  ...automationCommands,
  ...helpCommands
].map(cmd => cmd.toJSON());

client.once('clientReady', async () => {
  console.log(`✅ Бот успешно запущен как ${client.user.tag}!`);

  client.user.setActivity('Majestic RP • Управление семьёй', { type: ActivityType.Watching });

  // Регистрируем слэш-команды на сервере
  try {
    const rest = new REST({ version: '10' }).setToken(config.TOKEN);
    await rest.put(
      Routes.applicationGuildCommands(config.CLIENT_ID, config.GUILD_ID),
      { body: allCommands }
    );
    console.log(`📌 Успешно зарегистрировано слэш-команд: ${allCommands.length}`);
  } catch (err) {
    console.error('❌ Ошибка регистрации слэш-команд:', err);
  }

  // Запускаем фоновые процессы
  startVoicePointsTracker(client);
  startVacationWatcher(client);
  setupAutomation(client);
  setupLogs(client);
  setupAutoBackup(client);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.guild) return;

  try {
    await handleAdmin(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleRecruit(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handlePromo(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handlePortfolio(interaction);
    if (interaction.replied || interaction.deferred) return;

    await handleAfk(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleWarns(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleEvents(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleEconomy(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleFeedback(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleRules(interaction);
    if (interaction.replied || interaction.deferred) return;

    await handleExtra(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleScladDiscipline(interaction, client);
    if (interaction.replied || interaction.deferred) return;

    await handleAutomation(interaction);

    // Если ни один модуль не обработал взаимодействие — сообщаем об этом,
    // чтобы у пользователя не высветилось «Взаимодействие не удалось»
    if (!interaction.replied && !interaction.deferred && !interaction.isModalSubmit()) {
      await interaction.reply({
        content: '⚠️ Эта кнопка/меню устарела или не поддерживается ботом.',
        ephemeral: true
      }).catch(() => {});
    }
  } catch (err) {
    console.error('❌ Ошибка при обработке взаимодействия:', err);
    const errPayload = { content: '❌ Произошла внутренняя ошибка при выполнении действия.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errPayload).catch(() => {});
    } else {
      await interaction.reply(errPayload).catch(() => {});
    }
  }
});

// Защита от падения процесса при сетевых сбоях Discord API
process.on('unhandledRejection', async (err) => {
  console.error('Unhandled Rejection:', err);
  await flushAll();
});
process.on('uncaughtException', async (err) => {
  console.error('Uncaught Exception:', err);
  await flushAll();
});

client.login(config.TOKEN);
