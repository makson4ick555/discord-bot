const config = require('./config');
const { getJson } = require('./db');

function resolveColor(hexColor, fallback = '#2B2D31') {
  if (!hexColor || typeof hexColor !== 'string') return fallback;
  const clean = hexColor.trim();
  return /^#?[0-9A-Fa-f]{6}$/.test(clean)
    ? (clean.startsWith('#') ? clean : `#${clean}`)
    : fallback;
}

function getPanelConfig(panelKey) {
  const base = BASE_PANELS[panelKey] || { title: panelKey, description: '', color: '#2B2D31' };
  const custom = getJson('panels_custom.json', {})[panelKey] || {};
  return {
    ...base,
    ...custom,
    buttons: { ...(base.buttons || {}), ...(custom.buttons || {}) },
    options: { ...(base.options || {}), ...(custom.options || {}) },
    fields: Array.isArray(custom.fields) && custom.fields.length > 0 ? custom.fields : base.fields
  };
}

function applyPanelStyle(embed, panelKeyOrObj, defaultColor = '#2B2D31') {
  const merged = typeof panelKeyOrObj === 'string'
    ? getPanelConfig(panelKeyOrObj)
    : (panelKeyOrObj._panelKey ? { ...panelKeyOrObj, ...getPanelConfig(panelKeyOrObj._panelKey) } : panelKeyOrObj);

  if (merged.title) embed.setTitle(merged.title);
  if (merged.description) embed.setDescription(merged.description);
  embed.setColor(resolveColor(merged.color, defaultColor));

  if (merged.image && /^https?:\/\//i.test(merged.image.trim())) {
    embed.setImage(merged.image.trim());
  }
  if (merged.thumbnail && /^https?:\/\//i.test(merged.thumbnail.trim())) {
    embed.setThumbnail(merged.thumbnail.trim());
  }
  if (merged.footer) {
    embed.setFooter({ text: merged.footer });
  }
  return embed;
}

const BASE_PANELS = {
  RECRUIT: {
    title: '👋 Путь в семью начинается здесь!',
    description:
      `• После подачи заявки для вас автоматически создастся **личный закрытый канал** для связи с рекрутами.\n` +
      `• Уведомление об итогах дублируется в ЛС и в канал — <#${config.CHANNELS.RECRUIT_RESULTS}>.\n\n` +
      '⚠️ **Набор в семью закрыт для лиц младше 16 лет.**\n\n' +
      '• Откаты с GG — не более 1 недели (не менее 7 минут)\n' +
      '• Откаты с МП (ВЗЗ, MCL, Capt) — не более 60 дней назад.\n' +
      '• Откаты должны быть не в виде мувиков/нарезок.\n' +
      '• Минимум 2 отката (со спешика и с сайги).',
    color: '#002fff',
    image: '',
    thumbnail: '',
    footer: 'Заявки рассматриваются рекрутами в ближайшее время',
    placeholder: '👇 Выбери направление для вступления...',
    modalTitlePrefix: 'Заявка в семью',
    replySent: '✅ Твоя заявка создана! Перейди в свой личный канал заявки и ожидай рекрута.',
    options: {
      captLabel: '⚔️ Capt Состав',
      captDesc: 'Капты и турниры (нужны откаты)',
      rpLabel: '🎭 RP Состав',
      rpDesc: 'RP контент и развитие'
    },
    fields: [
      { id: 'r_nick', label: 'Ваш игровой Ник и Возраст (ООС)', placeholder: 'Например: Ivan_Begov | 18 лет', style: 'SHORT', required: true },
      { id: 'r_static', label: 'Ваш Статик ID и онлайн в день', placeholder: 'Например: #12345 | 5+ часов', style: 'SHORT', required: true },
      { id: 'r_exp', label: 'Опыт в семьях / откаты стрельбы (ссылки)', placeholder: 'Укажите прошлые семьи и ссылки на откаты (YouTube / Imgur)', style: 'PARAGRAPH', required: true }
    ]
  },

  PROMO: {
    title: '📈 СИСТЕМА ПОВЫШЕНИЯ',
    description:
      'Выберите нужный ранг в меню ниже и прикрепите доказательства выполнения условий.\n\n' +
      '**1(Test) ➔ 2(Begov):** Смена фамилии, 150 баллов, 5 МП, личный портфель.\n' +
      '**2(Begov) ➔ 3(Main):** 150 баллов + одобренная заявка.\n' +
      '**3(Main) ➔ 4(Main+):** 250 баллов + одобренная заявка.\n' +
      '**4(Main+) ➔ 5(Recruit):** 350 баллов + одобренная заявка.\n' +
      '**5(Recruit) ➔ 6(High):** 350 баллов + одобренная заявка.\n' +
      '**6+ ранги:** По одобрению старшего состава.',
    color: '#3498DB',
    image: '',
    thumbnail: '',
    footer: 'После одобрения отчёта роль выдаётся автоматически',
    placeholder: '👇 Выбери ранг для повышения...'
  },

  PORTFOLIO: {
    title: '💼 Личный портфель участника',
    description:
      'Для получения ранга и учёта твоей активности тебе необходим личный портфель.\n\n' +
      'Нажми на кнопку ниже, чтобы создать свой личный канал (при вступлении через рекрутинг он создаётся автоматически).',
    color: '#9B59B6',
    image: '',
    thumbnail: '',
    footer: 'Личный портфель виден только тебе и старшему составу',
    buttons: {
      create: '📁 Создать личный портфель'
    }
  },

  AFK: {
    title: '💤 Учёт отсутствия | АФК и Отпуск',
    description:
      'Если ты отходишь от компьютера или уезжаешь на несколько дней, отметься через кнопки ниже, чтобы не получить выговор.\n\n' +
      '• **💤 Взять АФК** — отход на пару часов (фиксируется в логах без снятия ролей).\n' +
      '• **🏖 Взять отпуск** — отсутствие от 1 дня (временная роль отпуска, прежние роли сохраняются, бот напомнит о возвращении).\n' +
      '• **🟢 Вернуться в строй** — снимает отпуск и возвращает все прежние роли.',
    color: '#F39C12',
    image: '',
    thumbnail: '',
    footer: 'Не забывайте нажимать «Вернуться в строй» по возвращении',
    buttons: {
      afk: '💤 Взять АФК',
      vacation: '🏖 Взять отпуск',
      returnActive: '🟢 Вернуться в строй'
    }
  },

  EVENTS: {
    title: '⚔️ Панель управления сборами | Капты, MCL, ВЗ, РП',
    description:
      'Нажми на нужную кнопку ниже, чтобы запустить сбор состава.\n' +
      `• Сборы на **Капт** публикуются в <#${config.CHANNELS.CAPT_TAGS}>.\n` +
      `• Сборы на **MCL, ВЗ и РП** публикуются в <#${config.CHANNELS.TAGS}>.\n\n` +
      '• **Сортировка:** участники выстраиваются по приоритету ролей (`Caller` → `Coach` → `Tier 1–3` → `Capt` → `RP`).\n' +
      '• **Авто-баллы:** после завершения МП организатор в 1 клик начисляет баллы всему основному составу.',
    color: '#E74C3C',
    image: '',
    thumbnail: '',
    footer: 'Запуск сборов доступен Caller, Coach и High Staff',
    buttons: {
      capt: '🔫 Капт',
      mcl: '🏆 MCL / Турнир',
      vz: '📦 ВЗ / Поставка / ФЗ',
      rp: '🎭 Семейное РП'
    }
  },

  POINTS_PANEL: {
    title: '💎 Система заработка баллов',
    description: 'Выполняй задания, участвуй в жизни семьи и обменивай баллы в магазине наград!',
    color: '#2ECC71',
    image: '',
    thumbnail: '',
    footer: 'Отчёты проверяются старшим составом',
    placeholder: '👇 Выбери активность для сдачи отчёта...',
    buttons: {
      balance: '💳 Мой баланс и войс',
      top: '🏆 Топ по баллам'
    },
    fields: [
      { id: 'p_nick', label: 'Ваш Ник и Статик', placeholder: 'Например: Ivan_Begov | #12345', style: 'SHORT', required: true },
      { id: 'p_proof', label: 'Доказательства (ссылка Imgur / YouTube)', placeholder: 'Вставьте ссылку на скриншоты или откат', style: 'PARAGRAPH', required: true }
    ]
  },

  SHOP_PANEL: {
    title: '🛍 Семейный магазин наград',
    description: 'Выбери желаемую награду из списка ниже. Баллы спишутся автоматически после подтверждения.',
    color: '#9B59B6',
    image: '',
    thumbnail: '',
    footer: 'Выдача игровых предметов производится через High Staff',
    placeholder: '👇 Выбери товар для покупки...',
    buttons: {
      balance: '💳 Проверить мой баланс'
    },
    fields: [
      { id: 'buy_details', label: 'Ваш Ник, Статик и № банковского счёта', placeholder: 'Например: Ivan_Begov | #12345 | Счёт: 98765', style: 'PARAGRAPH', required: true }
    ]
  },

  PAYOUT_PANEL: {
    title: '💸 Заявки на денежные выплаты и премии',
    description: 'Подай заявку на получение премии за участие в турнирах, каптах или закрытых контрактах.',
    color: '#F1C40F',
    image: '',
    thumbnail: '',
    footer: 'Выплаты производятся на банковский счёт',
    buttons: {
      request: '💰 Запросить выплату'
    },
    fields: [
      { id: 'pay_nick', label: 'Ваш Ник, Статик и банковский счёт', placeholder: 'Ivan_Begov | #12345 | Счёт: 12345', style: 'SHORT', required: true },
      { id: 'pay_sum', label: 'Сумма и за что выплата', placeholder: 'Например: 250.000$ за 5 каптов', style: 'PARAGRAPH', required: true }
    ]
  },

  FEEDBACK: {
    title: '💬 Центр идей и связи с руководством',
    description:
      'Здесь ты можешь повлиять на развитие нашей семьи или задать вопрос напрямую лидеру!\n\n' +
      `• **💡 Предложить идею** — публикуется в <#${config.CHANNELS.IDEAS}> для голосования **👍 / 👎**.\n` +
      `• **👑 Вопрос лидеру** — задай вопрос открыто или **анонимно** (публикуется в <#${config.CHANNELS.LEADER_QUESTIONS}>).`,
    color: '#5865F2',
    image: '',
    thumbnail: '',
    footer: 'Нажми на нужную кнопку ниже, чтобы создать обращение',
    buttons: {
      idea: '💡 Предложить идею',
      question: '👑 Вопрос лидеру'
    }
  },

  SKUPKA_PANEL: {
    title: '🔫 Скупка оружия и лута',
    description:
      'Семья скупает ваше оружие и моды для пополнения склада.\n\n' +
      '**📋 Прайс-лист:**\n' +
      '• Спешик мк2 — **8.500$**\n' +
      '• Тяжёлый дробовик — **3.500$**\n' +
      '• Винтовка Marksman | Mk2 — **25.000$ | 30.000$**\n' +
      '• Пулик Mk2 — **40.000$**\n' +
      '• Моды (ув. магаз / рукоятка / глушитель) — **1.200$**\n' +
      '• Опт. прицел — **300$**',
    color: '#E67E22',
    image: '',
    thumbnail: '',
    footer: 'Проверяется отделом Sclad и High Staff',
    buttons: {
      submit: '📦 Сдать лут на премию'
    }
  },

  CONTRACTS_PANEL: {
    title: '📦 Семейные контракты (Учёт и КД)',
    description: 'Отмечай взятие и сдачу контрактов, чтобы семья не путалась в таймингах!',
    color: '#1ABC9C',
    image: '',
    thumbnail: '',
    footer: 'Указывайте точное время КД при взятии контракта',
    buttons: {
      take: '⏳ Взял контракт',
      done: '✅ Закрыл контракт'
    }
  },

  GIVEAWAY_PANEL: {
        title: '🎉 Панель управления розыгрышами',
    description: 'Нажми на кнопку ниже, чтобы запустить новый розыгрыш для участников семьи.',
    color: '#F1C40F',
    image: '',
    thumbnail: '',
    footer: 'Запуск доступен только руководству',
    buttons: {
      create: '🎁 Создать розыгрыш'
    }
  },

  WARNS_INFO: {
    title: '⚠️ Система выговоров и дисциплина',
    description:
      'В семье действует система из **3 выговоров**:\n' +
      '• **1/3 выговор** — предупреждение.\n' +
      '• **2/3 выговор** — строгий выговор (блокируется повышение).\n' +
      '• **3/3 выговор** — автоматическое снятие семейных ролей.\n\n' +
      '**Условия отработки:**\n' +
      '• **1/3:** 500 Бинтов или 50.000$ на балик фамы\n' +
      '• **2/3:** 1000 Бинтов или 100.000$ на балик фамы\n' +
      '• **3/3:** 1500 Бинтов или 150.000$ на балик фамы',
    color: '#E74C3C',
    image: '',
    thumbnail: '',
    footer: 'Снять выговор также можно в магазине за баллы',
    buttons: {
      appeal: '⚖️ Обжаловать выговор',
      workoff: '🛠 Отработать выговор',
      check: '📊 Мои выговоры',
      give: '⚠️ Выдать выговор'
    }
  },

  SCLAD: {
    title: '📦 Состояние и нормы семейного склада',
    description: 'Управление нормами склада на Капт и РП дни.',
    color: '#E74C3C',
    image: '',
    thumbnail: '',
    footer: 'Управление доступно отделу Sclad и High Staff',
    captNorms:
      '• **Спешл Карбин Mk2** — от 30 шт.\n' +
      '• **Тяжёлый дробовик (Сайга)** — от 25 шт.\n' +
      '• **Marksman / Снайперки** — от 10 шт.\n' +
      '• **Тяжёлые бронежилеты (100%)** — от 60 шт.\n' +
      '• **Патроны 5.56 / 12ga / 7.62** — от 10.000 шт.\n' +
      '• **Аптечки / Эпинефрин / Бинты** — от 100 шт.',
    rpNorms:
      '• **Карабины / ПП / Тяжёлые пистолеты** — от 25 шт.\n' +
      '• **Лёгкие и тяжёлые бронежилеты** — от 40 шт.\n' +
      '• **Патроны 5.56 / 9mm** — от 6.000 шт.\n' +
      '• **Аптечки / Бинты / Еда** — от 80 шт.\n' +
      '• **Ремкомплекты / Отмычки / Канистры** — от 15 шт.',
    buttons: {
      mode: '🔄 Капт / РП день',
      status: '📊 Обновить статус склада',
      alert: '🚨 Срочный сбор на закуп/крафт'
    }
  },

  DISCIPLINE: {
    title: '⚖️ Отдел Дисциплины | Контроль и санкции',
    description:
      'Панель управления дисциплиной для сотрудников отдела **Discipline** и **High Staff**.\n\n' +
      '• **⚠️ Выдать / Снять выговор** — управление счётчиком выговоров (`1/3`, `2/3`, `3/3`).\n' +
      '• **📋 Активные выговоры** — список всех участников с предупреждениями.\n' +
      '• **🎥 Запросить откат** — отправить игроку официальный запрос видеозаписи.\n' +
      '• **📣 Перекличка строя** — проверить, кто из онлайн-участников не в войсе.',
    color: '#F1C40F',
    image: '',
    thumbnail: '',
    footer: 'Все действия фиксируются в #админ-логи',
    buttons: {
      warn: '⚠️ Выдать / Снять выговор',
      list: '📋 Активные выговоры',
      vod: '🎥 Запросить откат',
      rollcall: '📣 Перекличка строя'
    }
  },

  MAPS: {
    title: '🗺 Тактический справочник | Карты каптов',
    description: 'Выберите нужную карту в меню ниже, чтобы посмотреть позиции (коллы), точки захода и тактику.',
    color: '#E67E22',
    image: '',
    thumbnail: '',
    footer: 'Справочник обновляется Caller и Coach составом',
    placeholder: '👇 Выберите карту капта...'
  },

  ADMIN_PANEL: {
    title: '🛠 Главная панель управления семьёй',
    description:
      'Полное управление составом, ролями, каналами, набором, статистикой и конструктором всех панелей.\n\n' +
      '• **🎨 Конструктор панелей** — редактирование текстов, цветов, баннеров, кнопок, полей анкет и норм склада.\n' +
      '• **🎭 Роли, ранги и доступы** — настройка системных ролей, рангов повышения, выдачи при вступлении и прав.\n' +
      '• **📡 Каналы и мастер панелей** — привязка служебных каналов и массовая публикация панелей в 1 клик.\n' +
      '• **📊 Дайджест и бэкап** — статистика винрейта МП, отчёт активности и резервное копирование базы.',
    color: '#2B2D31',
    image: '',
    thumbnail: '',
    footer: 'Панель закреплена • Ответы видны только вам'
  }
};

const DEFAULT_MAPS = {
  factory: {
    name: '🏭 Завод (Factory)',
    shortDesc: 'Ближние и средние дистанции, контроль крыш и ангаров',
    tactics:
      '• **Основное оружие:** Спешл Карбин Mk2, Сайга.\n' +
      '• **Ключевые точки:** Главный ангар, Верхние мостики, ЖД-пути, Синий контейнер.\n' +
      '• **Тактика:** 2 человека занимают верхние переходы, основа заходит через центральный пролёт под дым.',
    image: ''
  },
  construction: {
    name: '🏗 Стройка (Construction)',
    shortDesc: 'Многоуровневая карта, важен контроль этажей и крана',
    tactics:
      '• **Основное оружие:** Спешл Карбин Mk2, Marksman Mk2.\n' +
      '• **Ключевые точки:** 2-й и 3-й этажи, Лестничный пролёт, Бетонные плиты.\n' +
      '• **Тактика:** Быстрый прожим второго яруса с двух флангов, снайперы прикрывают перебежки.',
    image: ''
  }
};

function getBasePromoRanks() {
  return {
    rank_2: {
      label: '2 | Begov',
      description: '150 баллов, смена фамилии, 5 МП и портфель',
      requirements: 'Скрин смены фамилии, 150 баллов, 5 МП, портфель',
      add: [config.ROLES.RANK_2_BEGOV].filter(Boolean),
      remove: [config.ROLES.RANK_1].filter(Boolean)
    },
    rank_3: {
      label: '3 | Main',
      description: '150 баллов + ссылка на одобренную заявку',
      requirements: 'Скрин 150 баллов + ссылка на одобренную заявку',
      add: [config.ROLES.RANK_3_MAIN].filter(Boolean),
      remove: [config.ROLES.RANK_2_BEGOV].filter(Boolean)
    },
    rank_4: {
      label: '4 | Main+',
      description: '250 баллов + ссылка на одобренную заявку',
      requirements: 'Скрин 250 баллов + ссылка на одобренную заявку',
      add: [config.ROLES.RANK_4_MAIN_PLUS].filter(Boolean),
      remove: [config.ROLES.RANK_3_MAIN].filter(Boolean)
    },
    rank_5: {
      label: '5 | Recruiting',
      description: '350 баллов + ссылка на одобренную заявку',
      requirements: 'Скрин 350 баллов + ссылка на одобренную заявку',
      add: [config.ROLES.RECRUIT].filter(Boolean),
      remove: [config.ROLES.RANK_4_MAIN_PLUS].filter(Boolean)
    },
    rank_6: {
      label: '6 | High',
      description: '350 баллов + ссылка на одобренную заявку',
      requirements: 'Скрин 350 баллов + ссылка на одобренную заявку',
      add: [config.ROLES.RANK_6_HIGH, config.ROLES.HIGH_STAFF].filter(Boolean),
      remove: [config.ROLES.RECRUIT].filter(Boolean)
    },
    rank_7: {
      label: '7 | Dep Chief Recruit',
      description: 'Ссылка на одобренную заявку',
      requirements: 'Ссылка на одобренную заявку',
      add: [config.ROLES.DEP_CHIEF_RECRUIT, config.ROLES.HIGH_STAFF].filter(Boolean),
      remove: [config.ROLES.RANK_6_HIGH].filter(Boolean)
    },
    chief_recruit: {
      label: '8 | Chief Recruit',
      description: 'Ссылка на одобренную заявку',
      requirements: 'Ссылка на одобренную заявку',
      add: [config.ROLES.CHIEF_RECRUIT, config.ROLES.HIGH_STAFF].filter(Boolean),
      remove: [config.ROLES.DEP_CHIEF_RECRUIT].filter(Boolean)
    },
    rank_9: {
      label: '9 | Caller',
      description: 'Ссылка на одобренную заявку',
      requirements: 'Ссылка на одобренную заявку',
      add: [config.ROLES.CALLER, config.ROLES.HIGH_STAFF].filter(Boolean),
      remove: []
    }
  };
}

function getPromoRanks() {
  const custom = getJson('roles_custom.json', {}).PROMO || {};
  const result = getBasePromoRanks();

  for (const [key, override] of Object.entries(custom)) {
    if (override === null) {
      delete result[key];
      continue;
    }
    if (!result[key]) {
      result[key] = {
        label: override.label || key,
        description: override.description || 'Повышение ранга',
        requirements: override.requirements || 'Ссылки на доказательства',
        add: Array.isArray(override.add) ? override.add : [],
        remove: Array.isArray(override.remove) ? override.remove : []
      };
    } else {
      if (override.label) result[key].label = override.label;
      if (override.description) result[key].description = override.description;
      if (override.requirements) result[key].requirements = override.requirements;
      if (Array.isArray(override.add)) result[key].add = override.add;
      if (Array.isArray(override.remove)) result[key].remove = override.remove;
    }
  }
  return result;
}

function getJoinRoles(branch) {
  const custom = getJson('roles_custom.json', {});
  if (branch === 'Capt') {
    return {
      add: custom.JOIN_CAPT_ADD || [
        config.ROLES.FAMQ,
        config.ROLES.RP_SQUAD,
        config.ROLES.RANK_1,
        config.ROLES.NO_VERIF,
        config.ROLES.CAPT_SQUAD
      ].filter(Boolean),
      remove: custom.JOIN_CAPT_REMOVE || []
    };
  }
  return {
    add: custom.JOIN_RP_ADD || [
      config.ROLES.FAMQ,
      config.ROLES.RP_SQUAD,
      config.ROLES.RANK_1,
      config.ROLES.NO_VERIF
    ].filter(Boolean),
    remove: custom.JOIN_RP_REMOVE || []
  };
}

function getAccessRoles(accessKey) {
  const custom = getJson('roles_custom.json', {}).ACCESS || {};
  const defaults = {
    ADMIN_ACCESS: [
      config.ROLES.HIGH_STAFF,
      config.ROLES.CALLER,
      config.ROLES.CHIEF_RECRUIT,
      config.ROLES.DEP_CHIEF_RECRUIT,
      config.ROLES.DEP_LEADER,
      config.ROLES.LEADER
    ].filter(Boolean),
    RECRUIT_CALLERS: [
      config.ROLES.RECRUIT,
      config.ROLES.DEP_CHIEF_RECRUIT,
      config.ROLES.CHIEF_RECRUIT,
      config.ROLES.HIGH_STAFF
    ].filter(Boolean),
    RECRUIT_PINGS: [config.ROLES.RECRUIT].filter(Boolean),
    EVENT_ORGANIZERS: [
      config.ROLES.HIGH_STAFF,
      config.ROLES.CHECKER,
      config.ROLES.CALLER,
            config.ROLES.COACH
    ].filter(Boolean),
    ECONOMY_STAFF: [config.ROLES.HIGH_STAFF].filter(Boolean),
    WARN_STAFF: [config.ROLES.CHECKER, config.ROLES.DISCIPLINE, config.ROLES.HIGH_STAFF].filter(Boolean),
    SCLAD_STAFF: [config.ROLES.SCLAD, config.ROLES.HIGH_STAFF].filter(Boolean),
    DISCIPLINE_STAFF: [config.ROLES.DISCIPLINE, config.ROLES.HIGH_STAFF, config.ROLES.CALLER].filter(Boolean)
  };
  return custom[accessKey] || defaults[accessKey] || [];
}

const ECONOMY = {
  get voice() {
    const custom = getJson('economy_custom.json', {});
    return {
      CHECK_INTERVAL_MINUTES: custom.voice?.CHECK_INTERVAL_MINUTES ?? 20,
      POINTS_PER_INTERVAL: custom.voice?.POINTS_PER_INTERVAL ?? 5,
      IGNORE_DEAFENED: custom.voice?.IGNORE_DEAFENED ?? true
    };
  },
  get eventRewards() {
    const custom = getJson('economy_custom.json', {}).eventRewards || {};
    return {
      WIN: custom.WIN ?? 25,
      LOSE: custom.LOSE ?? 10
    };
  },
  get activities() {
    const base = {
      capt_win: { label: 'Победа на капте', points: 25, desc: 'Скрин итога или откат с мероприятия' },
      vz_supply: { label: 'Победа в семейном группе', points: 20, desc: 'Скриншот с мероприятия' },
      contract_done: { label: 'Закрытие семейного контракта', points: 15, desc: 'Скрин сдачи контракта' },
      invite_friend: { label: 'Поражение в семейном группе', points: 10, desc: 'Скриншот с мероприятия' }
    };
    const custom = getJson('economy_custom.json', {}).activities || {};
    for (const [k, v] of Object.entries(custom)) {
      if (v === null) delete base[k];
      else base[k] = { ...(base[k] || {}), ...v };
    }
    return base;
  },
  get shopItems() {
    const base = {
      remove_warn: { label: 'Снятие 1 выговора', cost: 150, description: 'Автоматически снимает 1 активный выговор' },
      money_100k: { label: 'Выплата 50.000$', cost: 200, description: 'Перевод на ваш банковский счёт в игре' },
      heavy_sniper: { label: 'Выплата 100.000$', cost: 350, description: 'Перевод на ваш банковский счёт в игре' }
    };
    const custom = getJson('economy_custom.json', {}).shopItems || {};
    for (const [k, v] of Object.entries(custom)) {
      if (v === null) delete base[k];
      else base[k] = { ...(base[k] || {}), ...v };
    }
    return base;
  }
};

const CALLERS = {
  get RECRUIT_CALLER_ROLES() { return getAccessRoles('RECRUIT_CALLERS'); },
  get RECRUIT_PING_ROLES() { return getAccessRoles('RECRUIT_PINGS'); },
  CHECKLIST:
    '📋 **Чек-лист обзвона (памятка рекруту):**\n' +
    '1. Уточнить реальный возраст и часовой пояс.\n' +
    '2. Проверить знание правил сервера Majestic RP и правил семьи.\n' +
    '3. Если идёт в Capt — посмотреть откаты с ГГ / каптов.\n' +
    '4. Объяснить систему тегов, баллов и портфелей.\n' +
    '5. При одобрении ввести ник строго по форме: `Имя_Фамилия | #Статик`.',
  RECRUIT_CALL_CHANNEL_MSG: '📞 Обзвонник {caller} вызвал кандидата {candidate} на обзвон в {voice}!',
  RECRUIT_CALL_DM_MSG: '📞 Обзвонник **{caller}** вызывает вас на обзвон в семью **{guild}**!\nЗайдите в голосовой канал ожидания: {voice}'
};

module.exports = {
  resolveColor,
  BASE_PANELS,
  getPanelConfig,
  applyPanelStyle,
  DEFAULT_MAPS,
  getPromoRanks,
  getJoinRoles,
  getAccessRoles,
  ECONOMY,
  CALLERS
};
