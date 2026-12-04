// The chat window. It never owns settings: it listens to the main window's broadcast, and tells
// the main window when its pet is thinking or has answered, so the pet can react on screen.
import { emit, listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CHAT_STATE_EVENT, CHAT_TARGET_EVENT, ChatState, ChatTarget, DesktopSettings, SETTINGS_EVENT, SETTINGS_REQUEST_EVENT } from './settings';

type Message = { role: 'user' | 'assistant', content: string };

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const log = el('log');
const input = el<HTMLTextAreaElement>('input');
const send = el<HTMLButtonElement>('send');

const histories = new Map<string, Message[]>(); // one conversation per pet
let target: ChatTarget | null = null;
let settings: DesktopSettings | null = null;
let busy = false;

function bubble(kind: 'user' | 'pet' | 'error', text: string) {
  const div = document.createElement('div');
  div.className = `msg ${kind}`;
  div.textContent = text;
  log.append(div);
  log.scrollTop = log.scrollHeight;
}

function render() {
  log.replaceChildren();
  el('title').textContent = target ? `💬 ${target.label}` : 'Chat';
  const history = target ? histories.get(target.key) ?? [] : [];
  if (history.length === 0) {
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = target ? `Say hi to ${target.label}!` : 'Right-click a pet and choose Chat.';
    log.append(hint);
  }
  for (const m of history) bubble(m.role === 'user' ? 'user' : 'pet', m.content);
}

function systemPrompt(t: ChatTarget): string {
  const about = settings?.aiAbout.trim();
  return [
    `You are ${t.label}, a tiny pixel-art ${t.species} pet living on the user's desktop (an app called DashPets).`,
    `Stay in character: playful and warm, answer in one to three short sentences, and add an occasional pet noise or emoji.`,
    `You cannot see the user's screen or any dashboard unless they tell you about it. If you don't know something, say so cheerfully.`,
    about ? `What you know about the user and their work:\n${about}` : '',
    t.context ?? '',
  ].filter(Boolean).join('\n');
}

async function submit() {
  const text = input.value.trim();
  if (!text || busy || !target || !settings) return;
  if (!settings.aiEnabled || !settings.aiApiKey.trim()) {
    bubble('error', 'Turn on AI chat and add your API key in Settings first.');
    return;
  }
  const t = target;
  const history = histories.get(t.key) ?? [];
  histories.set(t.key, history);
  if (history.length === 0) log.replaceChildren();
  history.push({ role: 'user', content: text });
  bubble('user', text);
  input.value = '';
  busy = send.disabled = true;
  void emit(CHAT_STATE_EVENT, { key: t.key, state: 'thinking' } satisfies ChatState);
  try {
    const reply = await invoke<string>('ai_chat', {
      req: {
        provider: settings.aiProvider,
        baseUrl: settings.aiBaseUrl,
        apiKey: settings.aiApiKey,
        model: settings.aiModel,
        system: systemPrompt(t),
        messages: history,
      },
    });
    history.push({ role: 'assistant', content: reply });
    if (target?.key === t.key) bubble('pet', reply);
    void emit(CHAT_STATE_EVENT, { key: t.key, state: 'reply', text: reply } satisfies ChatState);
  } catch (error) {
    history.pop(); // let the user resend the same message
    bubble('error', String(error));
  } finally {
    busy = send.disabled = false;
    input.focus();
  }
}

el('form').addEventListener('submit', e => {
  e.preventDefault();
  void submit();
});
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    void submit();
  }
});

const win = getCurrentWindow();
listen<ChatTarget>(CHAT_TARGET_EVENT, e => {
  target = e.payload;
  render();
  input.focus();
});
listen<DesktopSettings>(SETTINGS_EVENT, e => (settings = e.payload)).then(() => void emit(SETTINGS_REQUEST_EVENT));
win.onFocusChanged(({ payload: focused }) => focused && void emit(SETTINGS_REQUEST_EVENT));
win.onCloseRequested(e => {
  e.preventDefault();
  void win.hide();
});
render();
