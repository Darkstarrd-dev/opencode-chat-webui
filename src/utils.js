import { PALETTE } from './config.js';

export function colorFromName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function safeJSONParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function filterParts(parts) {
  if (!Array.isArray(parts)) return [];
  return parts
    .filter((p) => p.type === 'text' && p.synthetic !== true)
    .map((p) => p.text);
}

export function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function parseModelValue(value) {
  if (!value || !value.includes('/')) return { providerID: 'opencode', modelID: 'default' };
  const [providerID, ...rest] = value.split('/');
  return { providerID, modelID: rest.join('/') || 'default' };
}

export function extractModels(providerData) {
  const models = [];
  const addFromProvider = (p) => {
    if (!p?.models) return;
    const pid = p.id || p.providerID || p.name || 'provider';
    Object.keys(p.models).forEach((mid) => models.push(`${pid}/${mid}`));
  };

  if (providerData && Array.isArray(providerData.all)) {
    providerData.all.forEach(addFromProvider);
  } else if (Array.isArray(providerData)) {
    providerData.forEach(addFromProvider);
  } else if (providerData && typeof providerData === 'object') {
    if (Array.isArray(providerData.providers)) {
      providerData.providers.forEach(addFromProvider);
    } else {
      Object.values(providerData).forEach(addFromProvider);
    }
  }
  
  if (models.length === 0) models.push('opencode/default');
  return models;
}

export function isPromptEcho(text) {
  if (!text) return false;
  const trimmed = text.trim();
  return trimmed.startsWith('[Instruction]') || trimmed.startsWith('Conversation Context:');
}

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function compressAvatar(file, maxWidth = 128, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height *= maxWidth / width));
            width = maxWidth;
          }
        } else {
          if (height > maxWidth) {
            width = Math.round((width *= maxWidth / height));
            height = maxWidth;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        const dataUrl = canvas.toDataURL('image/webp', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}
