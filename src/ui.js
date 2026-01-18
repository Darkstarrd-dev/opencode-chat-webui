import { colorFromName } from './utils.js';
import { dictionary, helpContent } from './i18n.js';

let currentLang = 'zh';

const el = {
  userList: () => document.getElementById('userList'),
  messages: () => document.getElementById('messages'),
  chatInput: () => document.getElementById('chatInput'),
  logBox: () => document.getElementById('log'),
  statusText: () => document.getElementById('statusText'),
  statusDot: () => document.getElementById('statusDot'),
  agentSelect: () => document.getElementById('agentSelect'),
  modelSelect: () => document.getElementById('modelSelect'),
  favSelect: () => document.getElementById('favSelect'),
  baseUrlInput: () => document.getElementById('baseUrlInput'),
  usernameInput: () => document.getElementById('usernameInput'),
  passwordInput: () => document.getElementById('passwordInput'),
  editModal: () => document.getElementById('editModal'),
  editNameInput: () => document.getElementById('editNameInput'),
  editAvatarPreview: () => document.getElementById('editAvatarPreview'),
  editAvatarFile: () => document.getElementById('editAvatarFile'),
  helpBtn: () => document.getElementById('helpBtn'),
  helpModal: () => document.getElementById('helpModal'),
  helpCloseBtn: () => document.getElementById('helpCloseBtn'),
  helpOkBtn: () => document.getElementById('helpOkBtn'),
  toggleDebugBtn: () => document.getElementById('toggleDebugBtn'),
  closeDebugBtn: () => document.getElementById('closeDebugBtn'),
  debugPanel: () => document.getElementById('debugPanel'),
  clearLog: () => document.getElementById('clearLog'),
  chatHeaderControls: () => document.getElementById('chatHeaderControls'),
  settingsPanel: () => document.getElementById('settingsPanel'),
  stopBtn: () => document.getElementById('stopBtn'),
  loopMode: () => document.getElementById('loopMode'),
  loopValue: () => document.getElementById('loopValue'),
  loopVariance: () => document.getElementById('loopVariance'),
  inputLabelA: () => document.getElementById('inputLabelA'),
  varianceContainer: () => document.getElementById('varianceContainer'),
  coolDownBase: () => document.getElementById('coolDownBase'),
  coolDownVar: () => document.getElementById('coolDownVar'),
  langSelect: () => document.getElementById('langSelect'),
  helpContent: () => document.getElementById('helpContent')
};

const messageMap = new Map();

export function log(msg) {
  const time = new Date().toLocaleTimeString();
  const div = document.createElement('div');
  div.textContent = `[${time}] ${msg}`;
  const box = el.logBox();
  if (box) {
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }
}

export function setStatus(textKey, color = 'bg-amber-500') {
  const st = el.statusText();
  const sd = el.statusDot();
  const txt = dictionary[currentLang][textKey] || textKey;
  if (st) st.textContent = txt;
  if (sd) sd.className = `h-2 w-2 rounded-full ${color} animate-pulse`;
}

export function t(key, params = {}) {
  let str = dictionary[currentLang][key] || key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replace(`{${k}}`, v);
  }
  return str;
}

export function setLanguage(lang) {
  if (!dictionary[lang]) return;
  currentLang = lang;
  
  document.querySelectorAll('[data-i18n]').forEach(elem => {
    const key = elem.getAttribute('data-i18n');
    if (dictionary[lang][key]) {
      elem.textContent = dictionary[lang][key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(elem => {
    const key = elem.getAttribute('data-i18n-placeholder');
    if (dictionary[lang][key]) {
      elem.placeholder = dictionary[lang][key];
    }
  });

  document.querySelectorAll('[data-i18n-title]').forEach(elem => {
    const key = elem.getAttribute('data-i18n-title');
    if (dictionary[lang][key]) {
      elem.title = dictionary[lang][key];
    }
  });

  const hc = el.helpContent();
  if (hc && helpContent[lang]) {
    hc.innerHTML = helpContent[lang];
  }
}

export function renderFavorites(favorites) {
  const sel = el.favSelect();
  if (!sel) return;
  const defaultOpt = document.createElement('option');
  defaultOpt.value = "";
  defaultOpt.setAttribute('data-i18n', 'fav_select');
  defaultOpt.textContent = t('fav_select');
  sel.innerHTML = '';
  sel.appendChild(defaultOpt);
  
  favorites.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    sel.appendChild(opt);
  });
}

export function populateAgents(list) {
  const sel = el.agentSelect();
  if (!sel) return;
  
  sel.innerHTML = '';
  list.forEach((item) => {
    const opt = document.createElement('option');
    const name = item.name || item;
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
}

export function populateModels(models) {
  const sel = el.modelSelect();
  if (!sel) return;
  sel.innerHTML = '';
  models.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    sel.appendChild(opt);
  });
}

export function renderUsers(users, currentUser, handlers) {
  const list = el.userList();
  if (!list) return;
  list.innerHTML = '';
  
  users.forEach((u) => {
    const row = document.createElement('div');
    row.className = `w-full flex items-center gap-2 p-1 rounded-xl transition ${
      currentUser.id === u.id ? 'bg-slate-100' : ''
    }`;

    const btn = document.createElement('button');
    btn.className = `flex-1 flex items-center justify-between px-2 py-2 rounded-lg text-left transition ${
      currentUser.id === u.id ? 'bg-slate-900 text-white shadow-md' : 'hover:bg-slate-50 text-slate-700'
    }`;
    
    btn.setAttribute('data-agent-btn', u.agent);
    
    const avatarContent = u.avatar 
      ? `<img src="${u.avatar}" />`
      : `<span style="background:${u.color || colorFromName(u.name)}" class="w-full h-full flex items-center justify-center">${u.name.slice(0,1)}</span>`;
    
    const statusHtml = `<span class="status-icon ml-auto text-xs" data-agent-status="${u.agent}"></span>`;

    btn.innerHTML = `<span class="flex items-center gap-3"><div class="avatar">${avatarContent}</div><span class="font-medium">${u.name}</span></span>${statusHtml}`;
    
    btn.addEventListener('click', () => handlers.onUserSelect(u));
    
    row.appendChild(btn);

    const editBtn = document.createElement('button');
    editBtn.className = 'agent-action-btn p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200';
    editBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>';
    editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handlers.onUserEdit(u);
    });
    row.appendChild(editBtn);

    if (u.id !== 'user') {
      const delBtn = document.createElement('button');
      delBtn.className = 'agent-action-btn p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50';
      delBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(t('confirm_delete', {name: u.name}))) {
            handlers.onUserDelete(u);
        }
      });
      row.appendChild(delBtn);
    }

    list.appendChild(row);
  });
}

let isUserAtBottom = true;
let loadHistoryCallback = null;
let sentinelObserver = null;

export function setupScrollHandler(onLoadHistory) {
    loadHistoryCallback = onLoadHistory;
    const messages = el.messages();
    
    if (!messages) return;

    messages.addEventListener('scroll', () => {
        const threshold = 50;
        const distanceToBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight;
        isUserAtBottom = distanceToBottom < threshold;
    });

    if (sentinelObserver) sentinelObserver.disconnect();
    
    sentinelObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
            if (loadHistoryCallback) loadHistoryCallback();
        }
    }, { root: messages, threshold: 0.1 });
}

function ensureSentinel() {
    const messages = el.messages();
    if (!messages) return;
    
    let sentinel = document.getElementById('history-sentinel');
    if (!sentinel) {
        sentinel = document.createElement('div');
        sentinel.id = 'history-sentinel';
        sentinel.className = 'w-full h-8 flex items-center justify-center text-xs text-slate-300';
        messages.prepend(sentinel);
        if (sentinelObserver) sentinelObserver.observe(sentinel);
    }
    return sentinel;
}

function createMessageDOM(text, author, msgID) {
  const wrap = document.createElement('div');
  wrap.className = 'flex justify-start';
  const row = document.createElement('div');
  row.className = 'flex items-start gap-3 max-w-[90%]';

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  
  if (author?.avatar) {
      const img = document.createElement('img');
      img.src = author.avatar;
      avatar.appendChild(img);
  } else {
      avatar.style.background = author?.color || '#0f172a';
      avatar.textContent = author?.name ? author.name.slice(0,1) : 'A';
  }

  const bubbleWrap = document.createElement('div');
  bubbleWrap.className = 'flex flex-col gap-1 min-w-[200px]';

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-2';
  const name = document.createElement('span');
  name.className = 'text-xs text-slate-500 font-medium';
  name.textContent = author?.name || 'Agent';
  
  const timeSpan = document.createElement('span');
  timeSpan.className = 'text-[10px] text-slate-400';
  timeSpan.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  header.appendChild(name);
  header.appendChild(timeSpan);

  const bubble = document.createElement('div');
  bubble.className = 'message-content px-4 py-3 rounded-2xl border text-sm leading-6 bg-white border-slate-200 text-slate-800 shadow-sm prose prose-sm max-w-none';
  bubble.innerHTML = window.marked.parse(text);
  bubble.querySelectorAll('pre code').forEach((block) => window.hljs.highlightElement(block));

  bubbleWrap.appendChild(header);
  bubbleWrap.appendChild(bubble);

  row.appendChild(avatar);
  row.appendChild(bubbleWrap);

  wrap.appendChild(row);
  
  if (msgID) wrap.dataset.msgId = msgID;
  
  return wrap;
}

export function appendMessage(role, text, author, msgID) {
  const messages = el.messages();
  if (!messages) return;
  ensureSentinel();

  if (msgID && messageMap.has(msgID)) {
    const wrap = messageMap.get(msgID);
    const bubble = wrap.querySelector('.message-content');
    bubble.innerHTML = window.marked.parse(text);
    bubble.querySelectorAll('pre code').forEach((block) => window.hljs.highlightElement(block));
    
    if (isUserAtBottom) {
        messages.scrollTop = messages.scrollHeight;
    }
    return;
  }

  const wrap = createMessageDOM(text, author, msgID);
  messages.appendChild(wrap);
  
  if (msgID) messageMap.set(msgID, wrap);

  if (isUserAtBottom || role === 'user') {
      messages.scrollTop = messages.scrollHeight;
  }
}

export function prependMessages(msgDataList) {
    const messages = el.messages();
    const sentinel = ensureSentinel();
    if (!messages || !sentinel) return;

    const oldHeight = messages.scrollHeight;
    const oldTop = messages.scrollTop;

    const fragment = document.createDocumentFragment();
    msgDataList.forEach(({ text, author, id }) => {
        if (id && messageMap.has(id)) return;
        const wrap = createMessageDOM(text, author, id);
        if (id) messageMap.set(id, wrap);
        fragment.appendChild(wrap);
    });

    sentinel.after(fragment);

    const newHeight = messages.scrollHeight;
    messages.scrollTop = oldTop + (newHeight - oldHeight);
}

export function resetMessageMap() {
    messageMap.clear();
    const msgs = el.messages();
    if(msgs) {
        msgs.innerHTML = '';
        ensureSentinel();
        const info = document.createElement('div');
        info.className = 'text-center text-slate-400 text-xs py-4';
        info.innerText = t('msg_new_session');
        msgs.appendChild(info);
    }
    isUserAtBottom = true;
}

let tempAvatar = null;
let currentEditUser = null;

export function renderAvatarPreview(user, avatarData) {
    const preview = el.editAvatarPreview();
    if(!preview) return;
    
    preview.innerHTML = '';
    preview.style.backgroundImage = 'none';
    preview.style.backgroundColor = 'transparent';
    preview.textContent = '';
    
    if (avatarData) {
        preview.style.backgroundImage = `url(${avatarData})`;
    } else {
        preview.style.backgroundColor = user ? (user.color || colorFromName(user.name)) : '#e2e8f0';
        preview.textContent = user && user.name ? user.name.slice(0,1) : '?';
    }
}

export function openEditModal(user, onSave) {
    currentEditUser = user;
    tempAvatar = user.avatar || null;
    
    const modal = el.editModal();
    const input = el.editNameInput();
    const file = el.editAvatarFile();
    
    if(modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    if(input) input.value = user.name;
    if(file) file.value = '';
    
    renderAvatarPreview(user, tempAvatar);
}

export function closeEditModal() {
    const modal = el.editModal();
    if(modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    currentEditUser = null;
    tempAvatar = null;
}

export function getEditData() {
    return {
        user: currentEditUser,
        name: el.editNameInput()?.value,
        avatar: tempAvatar
    };
}

export function setTempAvatar(data) {
    tempAvatar = data;
}

export function getTempAvatar() {
    return tempAvatar;
}

export const DOM = el;

export function updateAgentStatus(agentName, status) {
  const el = document.querySelector(`[data-agent-status="${agentName}"]`);
  if (!el) return;
  
  if (status === 'thinking') {
    el.innerHTML = '⏳';
    el.setAttribute('data-i18n-title', 'agent_thinking');
    el.title = t('agent_thinking');
    el.className = 'status-icon ml-auto text-xs animate-pulse';
  } else if (status === 'waiting') {
    el.innerHTML = '☕';
    el.setAttribute('data-i18n-title', 'agent_cooling');
    el.title = t('agent_cooling');
    el.className = 'status-icon ml-auto text-xs opacity-50';
  } else if (status === 'responding') {
    el.innerHTML = '✍️';
    el.setAttribute('data-i18n-title', 'agent_responding');
    el.title = t('agent_responding');
    el.className = 'status-icon ml-auto text-xs animate-bounce';
  } else if (status === 'done') {
    el.innerHTML = '';
    el.removeAttribute('data-i18n-title');
    el.title = '';
    el.className = 'status-icon ml-auto text-xs';
  } else {
    el.innerHTML = '';
    el.removeAttribute('data-i18n-title');
    el.title = '';
    el.className = 'status-icon ml-auto text-xs';
  }
}

export function refreshAgentStatusUI() {
  document.querySelectorAll('[data-agent-status]').forEach(el => {
    el.innerHTML = '';
    el.className = 'status-icon ml-auto text-xs';
  });
}

export function openHelpModal() {
    const m = el.helpModal();
    if(m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

export function closeHelpModal() {
    const m = el.helpModal();
    if(m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

export function toggleChatControls(visible) {
    const el = document.getElementById('chatHeaderControls');
    if (!el) return;
    if (visible) {
        el.classList.remove('hidden');
        el.classList.add('flex');
    } else {
        el.classList.add('hidden');
        el.classList.remove('flex');
    }
}

export function toggleAgentActions(visible) {
    const btns = document.querySelectorAll('.agent-action-btn');
    btns.forEach(btn => {
        if (visible) {
            btn.classList.remove('hidden');
        } else {
            btn.classList.add('hidden');
        }
    });
}

export function toggleSidebarControls(isIdle) {
    const settings = el.settingsPanel();
    const stop = el.stopBtn();
    
    if (isIdle) {
        if(settings) {
            settings.classList.remove('hidden');
            settings.classList.add('flex');
        }
        if(stop) {
            stop.classList.add('hidden');
            stop.classList.remove('block');
        }
    } else {
        if(settings) {
            settings.classList.add('hidden');
            settings.classList.remove('flex');
        }
        if(stop) {
            stop.classList.remove('hidden');
            stop.classList.add('block');
        }
    }
}

export function toggleDebugPanel() {
    const panel = el.debugPanel();
    if (!panel) return;
    
    if (panel.classList.contains('translate-y-full')) {
        panel.classList.remove('translate-y-full');
        panel.classList.add('translate-y-0');
    } else {
        panel.classList.remove('translate-y-0');
        panel.classList.add('translate-y-full');
    }
}

export function clearMessages() {
    const msgs = el.messages();
    if (msgs) {
        const demo = msgs.querySelector('[data-i18n="msg_demo"]');
        if (demo) demo.remove();
    }
}
