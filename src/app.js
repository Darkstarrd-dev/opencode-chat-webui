import { state } from './state.js';
import * as UI from './ui.js';
import * as API from './api.js';
import * as Utils from './utils.js';

function findUserByAgent(agentName) {
  if (!agentName) return null;
  let u = state.users.find(u => u.agent === agentName || u.name === agentName);
  if (u) return u;
  return { name: agentName, color: Utils.colorFromName(agentName) };
}

function refreshConfigFromInputs() {
  const dom = UI.DOM;
  state.config.baseURL = dom.baseUrlInput()?.value || state.config.baseURL;
  state.config.username = 'opencode';
  state.config.password = '';
}

async function send(text) {
  const clean = text.trim();
  if (!clean) return;

  UI.appendMessage('user', clean, state.currentUser);
  UI.DOM.chatInput().value = '';
  
  state.globalHistory.push({
    id: `user_${Date.now()}`,
    name: 'User',
    text: clean,
    isUser: true,
    timestamp: Date.now()
  });
  
  UI.log(`${state.currentUser.name}: ${clean}`);
  
  if (!state.isLoopRunning) {
     startAutoChat();
  }
}

async function startAutoChat() {
  if (state.isLoopRunning) return;
  state.isLoopRunning = true;
  state.relayAbort = false;
  
  UI.toggleChatControls(false);
  UI.toggleAgentActions(false);
  UI.toggleSidebarControls(false);
  
  const dom = UI.DOM;
  const mode = dom.loopMode()?.value || 'count'; 
  const val = parseInt(dom.loopValue()?.value || '4', 10);
  const variance = parseInt(dom.loopVariance()?.value || '0', 10);
  
  const participants = state.users.filter((u) => u.id !== 'user').map((u) => u.agent);
  if (participants.length === 0) {
      UI.log('No Agents');
      state.isLoopRunning = false;
      UI.toggleChatControls(true); 
      UI.toggleAgentActions(true);
      UI.toggleSidebarControls(true);
      return;
  }
  
  UI.log(UI.t('log_start_auto'));
  
  const loops = participants.map(agent => {
      let limit = {};
      if (mode === 'time') {
          const durationMs = Math.max(1, val) * 1000;
          limit = { type: 'time', endTime: Date.now() + durationMs };
      } else {
          const v = Math.max(0, variance);
          const rand = Math.floor(Math.random() * (2 * v + 1)) - v; 
          const target = Math.max(1, val + rand);
          limit = { type: 'count', target: target };
      }
      return runAgentLoop(agent, limit);
  });
  
  try {
      await Promise.all(loops);
      if (state.relayAbort) UI.log(UI.t('log_stop_loop'));
      else UI.log(UI.t('log_all_done'));
  } finally {
      state.isLoopRunning = false;
      state.activeAgents.clear();
      state.agentStatus.clear();
      state.agentMsgIDs.clear();
      UI.refreshAgentStatusUI();
      UI.toggleChatControls(true);
      UI.toggleAgentActions(true);
      UI.toggleSidebarControls(true);
  }
}

async function runAgentLoop(agentName, limit) {
    let replyCount = 0;
    const dom = UI.DOM;
    
    while (!state.relayAbort) {
        if (limit.type === 'count') {
            if (replyCount >= limit.target) break;
        } else {
            if (Date.now() >= limit.endTime) break;
        }
        
        state.activeAgents.add(agentName);
        state.setAgentStatus(agentName, 'thinking');
        UI.updateAgentStatus(agentName, 'thinking');
        
        const delay = Utils.randomDelay(
            state.concurrentConfig.reactionDelay.min, 
            state.concurrentConfig.reactionDelay.max
        );
        await Utils.sleep(delay);
        
        if (state.relayAbort) break;
        
        const success = await snapshotAndReply(agentName);
        if (success) {
            replyCount++;
            
            const cdBase = parseFloat(dom.coolDownBase()?.value || '0');
            const cdVar = parseFloat(dom.coolDownVar()?.value || '0');
            
            if (cdBase > 0 || cdVar > 0) {
                 state.setAgentStatus(agentName, 'waiting');
                 UI.updateAgentStatus(agentName, 'waiting');
                 
                 const v = Math.max(0, cdVar);
                 const rand = (Math.random() * (2 * v)) - v; 
                 const cdMs = Math.max(0, (cdBase + rand) * 1000);
                 
                 await Utils.sleep(cdMs);
            }
        } else {
            await Utils.sleep(500);
        }
    }
    
    state.activeAgents.delete(agentName);
    state.setAgentStatus(agentName, 'done');
    UI.updateAgentStatus(agentName, 'done');
}

async function snapshotAndReply(agentName) {
  if (state.relayAbort) return false;

  try {
    const observationPoint = state.globalHistory.length - 1;
    
    let s = state.agentStates.get(agentName);
    if (!s) { s = { sessionID: null, cursor: -1 }; state.agentStates.set(agentName, s); }
    
    const deltaMsgs = state.globalHistory.slice(s.cursor + 1, observationPoint + 1);
    
    if (deltaMsgs.length === 0) {
      return false;
    }

    state.setAgentStatus(agentName, 'responding');
    UI.updateAgentStatus(agentName, 'responding');

    const context = deltaMsgs.map((m) => `[${m.name}]: ${m.text}`).join('\n\n');
    const prompt = `[Instruction]
You are acting as ${agentName}.
Read the conversation history. Reply to the last message naturally.
DO NOT repeat the history.
DO NOT output [User] or [System] tags.
Just output the reply content.

[History]
${context}
`;

    const sid = await API.ensureSession(agentName);
    const userObj = findUserByAgent(agentName);
    const targetModel = userObj ? userObj.model : (UI.DOM.modelSelect()?.value || 'opencode/default');
    
    const payload = {
      parts: [{ type: 'text', text: prompt }],
      agent: agentName,
      model: Utils.parseModelValue(targetModel),
    };

    const forcedMsgID = `msg_${Date.now()}_${agentName}_${Math.random().toString(36).slice(2)}`;
    state.agentMsgIDs.set(agentName, forcedMsgID);
    
    const completionPromise = new Promise((resolve) => {
        state.pendingResolvers.set(agentName, resolve);
    });

    const res = await API.sendMessageToSession(sid, payload);
    const bufferPromise = new Promise(r => setTimeout(() => r(null), 2000));
    let fullText = await Promise.race([completionPromise, bufferPromise]);
    
    if (!fullText && res?.parts) {
        fullText = Utils.filterParts(res.parts).join('\n');
        if (fullText) {
             const author = findUserByAgent(agentName);
             if (!fullText.trim().startsWith('[Instruction]')) {
                 UI.appendMessage('assistant', fullText, author, forcedMsgID);
             }
        }
    }

    state.pendingResolvers.delete(agentName);
    state.agentMsgIDs.delete(agentName);

    if (fullText) {
      state.globalHistory.push({
        id: forcedMsgID,
        name: agentName,
        text: fullText,
        isUser: false,
        timestamp: Date.now()
      });
      
      s.cursor = state.globalHistory.length - 1; 
      return true;
    } else {
      return false;
    }

  } catch (e) {
    UI.log(`Agent ${agentName} Error: ${e.message}`);
    return false;
  }
}

function handleEventPayload(evt) {
  const data = Utils.safeJSONParse(evt.data);
  if (!data || !data.type) return;
  
  let agentName = null;
  let msgID = null;

  if (data.type === 'message.part.updated') {
     const part = data.properties?.part;
     agentName = part?.agent;
  } else if (data.type === 'message.updated') {
     const info = data.properties?.info;
     agentName = info?.agent;
  }

  if (agentName) {
      msgID = state.agentMsgIDs.get(agentName);
  }
  
  if (!agentName || !msgID) return; 

  if (data.type === 'message.part.updated') {
    const part = data.properties?.part;
    if (part && part.type === 'text' && part.synthetic !== true) {
    }
  }

  if (data.type === 'message.updated') {
    const parts = data.properties?.parts;
    if (parts) {
      const author = findUserByAgent(agentName);
      const texts = Utils.filterParts(parts);
      const validTexts = texts.filter(t => !Utils.isPromptEcho(t));
      
      if (validTexts.length > 0) {
          validTexts.forEach((text) => UI.appendMessage('assistant', text, author, msgID));
      }
      
      const resolver = state.pendingResolvers.get(agentName);
      if (resolver) {
          const fullText = validTexts.join('\n');
          resolver(fullText);
      }
    }
  }
}

function bindEvents() {
  const dom = UI.DOM;
  
  dom.helpBtn()?.addEventListener('click', UI.openHelpModal);
  dom.helpCloseBtn()?.addEventListener('click', UI.closeHelpModal);
  dom.helpOkBtn()?.addEventListener('click', UI.closeHelpModal);
  
  dom.toggleDebugBtn()?.addEventListener('click', UI.toggleDebugPanel);
  dom.closeDebugBtn()?.addEventListener('click', UI.toggleDebugPanel);

  dom.langSelect()?.addEventListener('change', (e) => {
      const lang = e.target.value;
      state.config.language = lang;
      state.saveLanguage();
      UI.setLanguage(lang);
  });

  const refreshUserList = () => {
      UI.renderUsers(state.users, state.currentUser, {
          onUserSelect: (u) => {
              state.setCurrentUser(u);
              if (dom.agentSelect()) dom.agentSelect().value = u.agent;
              
              const modelSel = dom.modelSelect();
              if (modelSel) {
                  if (state.config.models.includes(u.model)) {
                      modelSel.value = u.model;
                  } else {
                      modelSel.value = 'opencode/default';
                  }
              }
              refreshUserList(); 
              UI.log(`User: ${u.name}`);
          },
          onUserEdit: (u) => {
              UI.openEditModal(u);
          },
          onUserDelete: (u) => {
              state.users = state.users.filter(x => x.id !== u.id);
              state.saveUsers();
              if (state.currentUser.id === u.id) {
                  state.setCurrentUser(state.users[0] || UI.DEFAULT_USERS[0]); 
              }
              refreshUserList();
              UI.log(`Deleted: ${u.name}`);
          }
      });
  };

  dom.editAvatarFile()?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const compressedDataUrl = await Utils.compressAvatar(file, 128, 0.8);
        UI.setTempAvatar(compressedDataUrl);
        UI.renderAvatarPreview(null, compressedDataUrl);
      } catch (err) {
        alert(UI.t('alert_img_fail'));
      }
  });

  dom.editAvatarPreview()?.parentElement.querySelector('button.text-red-500')?.addEventListener('click', () => {
      UI.setTempAvatar(null);
      UI.renderAvatarPreview(null, null);
      if(dom.editAvatarFile()) dom.editAvatarFile().value = '';
  });

  dom.editModal()?.querySelector('#editCancelBtn')?.addEventListener('click', UI.closeEditModal);
  
  dom.editModal()?.querySelector('#editSaveBtn')?.addEventListener('click', () => {
      const data = UI.getEditData();
      if (!data.user) return;
      if (!data.name?.trim()) {
          alert(UI.t('alert_name_empty'));
          return;
      }
      data.user.name = data.name.trim();
      data.user.avatar = data.avatar;
      state.saveUsers();
      refreshUserList();
      UI.closeEditModal();
  });

  dom.chatInput()?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          send(dom.chatInput().value);
      }
  });
  
  document.getElementById('sendBtn')?.addEventListener('click', () => {
      send(dom.chatInput()?.value || '');
  });

  document.getElementById('connectBtn')?.addEventListener('click', async () => {
      try {
          refreshConfigFromInputs();
          UI.setStatus('status_connecting', 'bg-sky-500');
          
          const agents = await API.fetchAgents();
          UI.populateAgents(agents || []);
          UI.log(UI.t('log_connected'));
          
          const providers = await API.fetchProviders();
          const models = Utils.extractModels(providers);
          state.config.models = models;
          UI.populateModels(models);
          
          if (state.config.models.length === 0 || state.config.models.every((m) => m === 'opencode/default')) {
               try {
                   const cfg = await API.fetchConfigProviders();
                   const fallbackModels = Utils.extractModels(cfg);
                   state.config.models = fallbackModels;
                   UI.populateModels(fallbackModels);
               } catch(e) {
               }
          }
          
          UI.log(UI.t('log_model_loaded'));
          UI.setStatus('status_connected', 'bg-emerald-500');
          UI.clearMessages();
          
          API.connectSSE(handleEventPayload, () => UI.log(UI.t('log_sse_connected')));
          
      } catch(e) {
          UI.log(`Err: ${e.message}`);
          UI.setStatus('status_disconnected', 'bg-rose-500');
      }
  });
  
  document.getElementById('stopBtn')?.addEventListener('click', () => {
      state.relayAbort = true;
      UI.log(UI.t('log_stop_loop'));
  });

  dom.loopMode()?.addEventListener('change', (e) => {
      const mode = e.target.value;
      const label = dom.inputLabelA();
      const varianceBox = dom.varianceContainer();
      
      if (mode === 'time') {
          if(label) {
              label.setAttribute('data-i18n', 'label_seconds');
              label.textContent = UI.t('label_seconds');
          }
          if(varianceBox) varianceBox.classList.add('hidden');
      } else {
          if(label) {
              label.setAttribute('data-i18n', 'label_count');
              label.textContent = UI.t('label_count');
          }
          if(varianceBox) varianceBox.classList.remove('hidden');
      }
  });

  document.getElementById('resetBtn')?.addEventListener('click', () => {
      state.resetSession();
      UI.resetMessageMap();
      UI.log(UI.t('msg_new_session'));
  });
  
  document.getElementById('agentAddBtn')?.addEventListener('click', () => {
      const input = document.getElementById('agentAddInput');
      const name = input?.value?.trim();
      if (!name) return;
      state.users.push({
          id: 'u_' + Date.now(),
          name: name,
          agent: name,
          color: Utils.colorFromName(name),
          model: 'opencode/default'
      });
      state.saveUsers();
      if(input) input.value = '';
      refreshUserList();
  });
  
  dom.agentSelect()?.addEventListener('change', (e) => {
      state.currentUser.agent = e.target.value;
      refreshUserList();
  });
  
  dom.modelSelect()?.addEventListener('change', (e) => {
      state.currentUser.model = e.target.value;
      state.saveUsers();
  });
  
  dom.favSelect()?.addEventListener('change', (e) => {
      if(!e.target.value) return;
      if(dom.modelSelect()) dom.modelSelect().value = e.target.value;
      state.currentUser.model = e.target.value;
      state.saveUsers();
  });
  
  document.getElementById('favAddBtn')?.addEventListener('click', () => {
      const val = dom.modelSelect()?.value;
      if(!val) return;
      if(!state.config.favorites.includes(val)) {
          state.config.favorites.push(val);
          state.saveFavorites();
          UI.renderFavorites(state.config.favorites);
      }
  });

  document.getElementById('clearLog')?.addEventListener('click', () => {
      const box = dom.logBox();
      if(box) box.innerHTML = '';
  });

  document.getElementById('exportBtn')?.addEventListener('click', () => {
        const dataStr = JSON.stringify(state.globalHistory, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `openchat_history_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.log(UI.t('log_export'));
  });

  UI.setupScrollHandler(() => {
      const msgs = state.globalHistory;
      if (msgs.length === 0) return;
      
      const sentinel = document.getElementById('history-sentinel');
      const firstMsgNode = sentinel?.nextElementSibling;
      
      let endIndex = 0;
      
      if (!firstMsgNode) {
          endIndex = msgs.length;
      } else if (firstMsgNode.dataset.msgId) {
          const id = firstMsgNode.dataset.msgId;
          const idx = msgs.findIndex(m => m.id === id);
          if (idx !== -1) endIndex = idx;
      }
      
      if (endIndex <= 0) return; 
      
      const BATCH = 50;
      const startIndex = Math.max(0, endIndex - BATCH);
      const slice = msgs.slice(startIndex, endIndex);
      
      if (slice.length > 0) {
          const dataList = slice.map(m => ({
              text: m.text,
              id: m.id,
              author: m.isUser ? state.currentUser : findUserByAgent(m.name)
          }));
          
          UI.prependMessages(dataList);
          if (slice.length > 1) UI.log(`Loaded History: ${startIndex}-${endIndex}`);
      }
  });

  refreshUserList();
  UI.renderFavorites(state.config.favorites);
  
  const savedLang = state.config.language;
  UI.setLanguage(savedLang);
  if(dom.langSelect()) dom.langSelect().value = savedLang;
}

document.addEventListener('DOMContentLoaded', bindEvents);
