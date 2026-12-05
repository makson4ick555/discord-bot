require('dotenv').config();
const { getJson } = require('./db');

const ownerIds = (process.env.OWNER_IDS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const BASE_ROLES = {
  FAMQ: process.env.ROLE_FAMQ || '',
  HIGH_STAFF: process.env.ROLE_HIGH_STAFF || '',
  CAPT_SQUAD: process.env.ROLE_CAPT_SQUAD || '',
  RP_SQUAD: process.env.ROLE_RP_SQUAD || '',
  TIER_1: process.env.ROLE_TIER_1 || '',
  TIER_2: process.env.ROLE_TIER_2 || '',
  TIER_3: process.env.ROLE_TIER_3 || '',
  COACH: process.env.ROLE_COACH || '',
  CALLER: process.env.ROLE_CALLER || '',
  SCLAD: process.env.ROLE_SCLAD || '',
  DISCIPLINE: process.env.ROLE_DISCIPLINE || '',
  CHECKER: process.env.ROLE_CHECKER || '',
  STAFF_PORTFOLIO: process.env.ROLE_STAFF_PORTFOLIO || '',
  VACATION: process.env.ROLE_VACATION || '',
  WARN_1: process.env.ROLE_WARN_1 || '',
  WARN_2: process.env.ROLE_WARN_2 || '',
  WARN_3: process.env.ROLE_WARN_3 || '',
  NO_VERIF: process.env.ROLE_NO_VERIF || '',
  VERIF: process.env.ROLE_VERIF || '',
  RANK_1: process.env.ROLE_RANK_1 || '',
  RANK_2_BEGOV: process.env.ROLE_RANK_2_BEGOV || '',
  RANK_3_MAIN: process.env.ROLE_RANK_3_MAIN || '',
  RANK_4_MAIN_PLUS: process.env.ROLE_RANK_4_MAIN_PLUS || '',
  RECRUIT: process.env.ROLE_RECRUIT || '',
  RANK_6_HIGH: process.env.ROLE_RANK_6_HIGH || '',
  DEP_CHIEF_RECRUIT: process.env.ROLE_DEP_CHIEF_RECRUIT || '',
  CHIEF_RECRUIT: process.env.ROLE_CHIEF_RECRUIT || '',
  DEP_LEADER: process.env.ROLE_DEP_LEADER || '',
  LEADER: process.env.ROLE_LEADER || ''
};

const BASE_CHANNELS = {
  ADMIN_LOGS: process.env.CH_ADMIN_LOGS || '',
  SERVER_LOGS: process.env.CH_SERVER_LOGS || '',
  AFK_LOGS: process.env.CH_AFK_LOGS || '',
  AFK_VOICE: process.env.CH_AFK_VOICE || '',
  WAITING_VOICE: process.env.CH_WAITING_VOICE || '',
  RECRUIT_RESULTS: process.env.CH_RECRUIT_RESULTS || '',
  RECRUIT_CATEGORY: process.env.CH_RECRUIT_CATEGORY || '',
  PORTFOLIO_CATEGORY: process.env.CH_PORTFOLIO_CATEGORY || '',
  PROMO_REPORTS: process.env.CH_PROMO_REPORTS || '',
  PROMO_LOGS: process.env.CH_PROMO_LOGS || '',
  WARNS_INFO: process.env.CH_WARNS_INFO || '',
  WARNS_APPEAL: process.env.CH_WARNS_APPEAL || '',
  WARNS_WORKOFF: process.env.CH_WARNS_WORKOFF || '',
  TAGS: process.env.CH_TAGS || '',
  CAPT_TAGS: process.env.CH_CAPT_TAGS || '',
  POINTS_REPORTS: process.env.CH_POINTS_REPORTS || '',
  SHOP_ORDERS: process.env.CH_SHOP_ORDERS || '',
  PAYOUT_REQUESTS: process.env.CH_PAYOUT_REQUESTS || '',
  IDEAS: process.env.CH_IDEAS || '',
  LEADER_QUESTIONS: process.env.CH_LEADER_QUESTIONS || ''
};

const ROLES = new Proxy(BASE_ROLES, {
  get(target, prop) {
    const custom = getJson('roles_custom.json', {}).SYSTEM_ROLES || {};
    return custom[prop] !== undefined ? custom[prop] : target[prop];
  }
});

const CHANNELS = new Proxy(BASE_CHANNELS, {
  get(target, prop) {
    const custom = getJson('channels_custom.json', {});
    return custom[prop] !== undefined ? custom[prop] : target[prop];
  }
});

module.exports = {
  TOKEN: process.env.DISCORD_TOKEN || '',
  CLIENT_ID: process.env.CLIENT_ID || '',
  GUILD_ID: process.env.GUILD_ID || '',
  OWNER_IDS: ownerIds,
  ROLES,
  CHANNELS,
  EVENTS: {
    get CAPTS_VOICE_ID() {
      return process.env.CAPTS_VOICE_ID || getJson('channels_custom.json', {}).CAPTS_VOICE_ID || '';
    },
    get ROLE_PRIORITIES() {
      return [
        { roleId: ROLES.CALLER, priority: 1, label: 'Caller' },
        { roleId: ROLES.COACH, priority: 2, label: 'Coach' },
        { roleId: ROLES.TIER_1, priority: 3, label: 'Tier 1' },
        { roleId: ROLES.TIER_2, priority: 4, label: 'Tier 2' },
        { roleId: ROLES.TIER_3, priority: 5, label: 'Tier 3' },
        { roleId: ROLES.CAPT_SQUAD, priority: 6, label: 'Capt' },
        { roleId: ROLES.RP_SQUAD, priority: 7, label: 'RP' }
      ];
    }
  }
};
