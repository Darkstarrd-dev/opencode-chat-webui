import { DEFAULT_CONFIG, DEFAULT_USERS, CONCURRENT_CONFIG } from './config.js';

class AppState {
  constructor() {
    this.users = this.loadUsers();
    this.currentUser = this.users[0] || DEFAULT_USERS[0];
    
    this.config = {
      ...DEFAULT_CONFIG,
      favorites: this.loadFavorites(),
      language: this.loadLanguage()
    };
    
    this.concurrentConfig = { ...CONCURRENT_CONFIG };

    this.globalHistory = [];
    this.agentStates = new Map();

    this.eventSource = null;
    this.isLoopRunning = false;
    this.relayAbort = false;
    
    this.activeAgents = new Set();
    this.agentStatus = new Map();
    
    this.pendingAgent = null;
    this.pendingMsgID = null;
    this.agentMsgIDs = new Map();
    this.pendingResolvers = new Map();
  }

  loadUsers() {
    try {
      const raw = localStorage.getItem('opencode-users');
      if (raw) return JSON.parse(raw);
    } catch {}
    return [...DEFAULT_USERS];
  }

  saveUsers() {
    localStorage.setItem('opencode-users', JSON.stringify(this.users));
  }

  loadFavorites() {
    try {
      const raw = localStorage.getItem('opencode-model-favorites');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveFavorites() {
    localStorage.setItem('opencode-model-favorites', JSON.stringify(this.config.favorites));
  }

  loadLanguage() {
    const saved = localStorage.getItem('opencode-language');
    if (saved) return saved;
    
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('ja')) return 'ja';
    if (lang.startsWith('zh')) return 'zh';
    return 'en';
  }

  saveLanguage() {
    localStorage.setItem('opencode-language', this.config.language);
  }

  setCurrentUser(user) {
    this.currentUser = user;
  }
  
  resetSession() {
    this.agentStates.clear();
    this.globalHistory = [];
    this.pendingAgent = null;
    this.pendingMsgID = null;
    this.pendingResolvers.clear();
    this.isLoopRunning = false;
    this.activeAgents.clear();
    this.agentStatus.clear();
    this.agentMsgIDs.clear();
  }
  
  setAgentStatus(agentName, status) {
    this.agentStatus.set(agentName, status);
  }
  
  getAgentStatus(agentName) {
    return this.agentStatus.get(agentName) || 'idle';
  }
}

export const state = new AppState();
