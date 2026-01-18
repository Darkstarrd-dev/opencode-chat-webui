export const DEFAULT_CONFIG = {
  baseURL: 'http://127.0.0.1:4096',
  username: 'opencode',
  password: '',
  language: 'zh',
  agents: [],
  models: [],
  favorites: [],
};

export const CONCURRENT_CONFIG = {
  enabled: true,
  reactionDelay: {
    min: 500,
    max: 3000,
  },
  timeout: 30000,
  showThinkingStatus: true,
};

export const PALETTE = [
  '#0ea5e9', '#a855f7', '#22c55e', '#f97316', 
  '#6366f1', '#ec4899', '#14b8a6'
];

export const DEFAULT_USERS = [
  { id: 'user', name: 'User', agent: 'build', color: '#0f172a', model: 'opencode/default' },
  { id: 'u1', name: 'Alice', agent: 'build', color: '#0ea5e9', model: 'opencode/default' },
  { id: 'u2', name: 'Bob', agent: 'general', color: '#a855f7', model: 'opencode/default' },
  { id: 'u3', name: 'Carol', agent: 'plan', color: '#22c55e', model: 'opencode/default' },
  { id: 'u4', name: 'Dave', agent: 'custom', color: '#f97316', model: 'opencode/default' },
];
