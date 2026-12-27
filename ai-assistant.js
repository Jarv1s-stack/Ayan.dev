/* Ayan.dev AI assistant. Its API key stays in the server environment. */

(function () {
  'use strict';

  /* ===================== config ===================== */
  const CONFIG = { maxHistoryMessages: 16 };
  const apiUrl = (route) => location.hostname === 'jarv1s-stack.github.io'
    ? `https://ayan-dev-projects.vercel.app/api/${route}`
    : `/api/${route}`;
  let voiceContext;
  let activeVoice;

  function stopVoice() {
    if (!activeVoice) return;
    const voice = activeVoice;
    activeVoice = null;
    voice.controller.abort();
    voice.analysis?.stop();
    try { voice.source?.stop(); } catch { /* already ended */ }
    window.Fluctlight?.setSpeaking(false);
    voice.button.textContent = voice.label;
    voice.button.setAttribute('aria-pressed', 'false');
  }

  async function speakReply(text, button) {
    if (activeVoice?.button === button) { stopVoice(); return; }
    stopVoice();
    const label = state.lang === 'ru' ? 'Озвучить' : 'Read aloud';
    const voice = { button, label, controller: new AbortController(), source: null };
    activeVoice = voice;
    button.textContent = state.lang === 'ru' ? 'Остановить' : 'Stop';
    button.setAttribute('aria-pressed', 'true');
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('audio_unavailable');
      voiceContext ||= new Context();
      await voiceContext.resume();
      const words = text.replace(/\s+/g, ' ').trim().split(' ');
      const chunks = [];
      let chunk = '';
      for (const word of words) {
        if (chunk && (chunk + ' ' + word).length > 350) { chunks.push(chunk); chunk = ''; }
        chunk += (chunk ? ' ' : '') + word.slice(0, 1000);
      }
      if (chunk) chunks.push(chunk);
      for (const part of chunks) {
        if (activeVoice !== voice) return;
        const response = await fetch(apiUrl('tts'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: part }), signal: voice.controller.signal,
        });
        if (!response.ok) throw new Error('voice_unavailable');
        const audio = await voiceContext.decodeAudioData(await response.arrayBuffer());
        if (activeVoice !== voice) return;
        await new Promise((resolve) => {
          const source = voiceContext.createBufferSource();
          voice.source = source;
          source.buffer = audio;
          voice.analysis = window.FluctlightAudio.connect(voiceContext, source, (levels) => window.Fluctlight?.setAudioLevels(levels));
          source.onended = () => {
            voice.analysis?.stop();
            voice.analysis = null;
            resolve();
          };
          source.start();
          window.Fluctlight?.setSpeaking(true);
        });
      }
    } catch (error) {
      if (activeVoice === voice && error.name !== 'AbortError') {
        button.textContent = state.lang === 'ru' ? 'Голос недоступен' : 'Voice unavailable';
      }
    } finally {
      if (activeVoice === voice) {
        const failed = button.textContent !== (state.lang === 'ru' ? 'Остановить' : 'Stop');
        stopVoice();
        if (failed) {
          button.textContent = state.lang === 'ru' ? 'Голос недоступен' : 'Voice unavailable';
          setTimeout(() => { if (activeVoice?.button !== button) button.textContent = label; }, 2500);
        }
      }
    }
  }

  const UI_TEXT = {
    en: {
      title: 'Ask about Ayan',
      subtitle: 'AI assistant · online',
      placeholder: 'Ask me anything about Ayan…',
      welcome: "Hi! I'm Ayan's AI assistant. Ask me about his projects, skills, or how to work with him.",
      suggestions: ['Who is Ayan?', 'What can he do?', 'How much would a project cost?'],
      error: 'Could not reach the assistant. Try again, or contact Ayan through the Contact section.',
      timeout: 'The assistant is taking longer than expected. Try again or contact Ayan through the Contact section.',
      configError: 'The assistant is not connected yet. Use the Contact section to reach Ayan.',
      close: 'Close assistant', conversation: 'Conversation',
      copy: 'Copy',
      copied: 'Copied',
    },
    ru: {
      title: 'Спросить про Ayan',
      subtitle: 'AI-ассистент · онлайн',
      placeholder: 'Спросите что-нибудь об Ayan…',
      welcome: 'Привет! Я AI-ассистент Ayan. Спросите про его проекты, навыки или как с ним начать работу.',
      suggestions: ['Кто такой Ayan?', 'Что он умеет?', 'Сколько будет стоить проект?'],
      error: 'Не удалось связаться с ассистентом. Попробуйте ещё раз или напишите Ayan через раздел Contact.',
      timeout: 'Ассистент отвечает дольше обычного. Попробуйте ещё раз или напишите Ayan через раздел Contact.',
      configError: 'Ассистент пока не подключён. Напишите Ayan через раздел Contact.',
      close: 'Закрыть ассистента', conversation: 'Диалог',
      copy: 'Копировать',
      copied: 'Скопировано',
    },
  };

  function getLang() {
    const htmlLang = document.documentElement.getAttribute('lang');
    if (htmlLang === 'ru' || htmlLang === 'en') return htmlLang;
    try {
      const stored = window.localStorage.getItem('lang');
      if (stored === 'ru' || stored === 'en') return stored;
    } catch (e) { /* ignore */ }
    return 'en';
  }

  /* ===================== tiny markdown renderer ===================== */
  /* Supports: fenced code blocks, inline code, bold, italic, links,
     unordered/ordered lists, tables, paragraphs. No dependency. */
  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function renderInline(text) {
    let out = escapeHtml(text);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return out;
  }

  function renderMarkdown(md) {
    const lines = md.replace(/\r\n/g, '\n').split('\n');
    let html = '';
    let i = 0;
    let listBuffer = null; // { type: 'ul'|'ol', items: [] }

    function flushList() {
      if (!listBuffer) return;
      const tag = listBuffer.type;
      html += `<${tag}>` + listBuffer.items.map((it) => `<li>${renderInline(it)}</li>`).join('') + `</${tag}>`;
      listBuffer = null;
    }

    while (i < lines.length) {
      const line = lines[i];

      // fenced code block
      const fence = line.match(/^```(\w*)\s*$/);
      if (fence) {
        flushList();
        const lang = fence[1] || 'text';
        const codeLines = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) { codeLines.push(lines[i]); i++; }
        i++; // skip closing fence
        const code = escapeHtml(codeLines.join('\n'));
        const id = 'aicode_' + Math.random().toString(36).slice(2, 9);
        html += `<div class="ai-code-block"><div class="ai-code-head"><span>${escapeHtml(lang)}</span>` +
          `<button class="ai-code-copy" data-copy-target="${id}"><i class="fa-regular fa-copy"></i></button></div>` +
          `<pre><code id="${id}">${code}</code></pre></div>`;
        continue;
      }

      // table (a line with | followed by a separator line of ---)
      if (/^\s*\|.*\|\s*$/.test(line) && lines[i + 1] && /^\s*\|?[\s:-]+\|[\s:|-]*$/.test(lines[i + 1])) {
        flushList();
        const headerCells = line.trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
          rows.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim()));
          i++;
        }
        html += '<table><thead><tr>' + headerCells.map((c) => `<th>${renderInline(c)}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c) => `<td>${renderInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
        continue;
      }

      // unordered list
      const ulMatch = line.match(/^\s*[-*]\s+(.*)$/);
      if (ulMatch) {
        if (!listBuffer || listBuffer.type !== 'ul') { flushList(); listBuffer = { type: 'ul', items: [] }; }
        listBuffer.items.push(ulMatch[1]);
        i++; continue;
      }

      // ordered list
      const olMatch = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (olMatch) {
        if (!listBuffer || listBuffer.type !== 'ol') { flushList(); listBuffer = { type: 'ol', items: [] }; }
        listBuffer.items.push(olMatch[1]);
        i++; continue;
      }

      flushList();

      // headings
      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = Math.min(heading[1].length + 2, 6); // keep small inside a chat bubble
        html += `<p style="font-weight:700;margin-top:4px;">${renderInline(heading[2])}</p>`;
        i++; continue;
      }

      if (line.trim() === '') { i++; continue; }

      // paragraph: gather until blank line / next block
      const paraLines = [line];
      i++;
      while (i < lines.length && lines[i].trim() !== '' && !/^```/.test(lines[i]) && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i])) {
        paraLines.push(lines[i]); i++;
      }
      html += `<p>${renderInline(paraLines.join(' '))}</p>`;
    }
    flushList();
    return html;
  }

  /* ===================== state ===================== */
  const state = {
    lang: getLang(),
    open: false,
    mode: 'floating', // 'floating' (corner pill) | 'embedded' (hero ai.chat tab)
    everOpened: false,
    messages: [], // { role: 'user' | 'assistant', content: string }
    loading: false,
  };
  const reduceMotionLocal = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===================== DOM building ===================== */
  let els = {};
  let voiceMode = null;
  let voiceLoading = false;
  const VOICE_TEXT = {
    ru: {
      button: 'Голосовой режим', stop: 'Выключить голос', hint: 'Vosk · локально · первая загрузка ~45 МБ',
      permission: 'Разрешите доступ к микрофону', loading: 'Загрузка Vosk', arming: 'Жду короткую паузу…', listening: 'Слушаю вас',
      preparing: 'Можно говорить · распознавание готовится', recording: 'Записываю · ответ после загрузки', queued: 'Запись сохранена · готовлю распознавание',
      hearing: 'Слышу речь', transcribing: 'Распознаю речь…', sending: 'Отвечаю…', speaking: 'Озвучиваю…',
      noLocalVoice: 'Локальный голос недоступен. Ответ показан текстом.', auto: 'Авто',
      permissionDenied: 'Доступ к микрофону запрещён. Проверьте разрешения сайта.',
      unsupported: 'Этот браузер не поддерживает локальный микрофон. Откройте сайт по HTTPS в современном браузере.',
      microphone: 'Не удалось подключить микрофон.', recognition: 'Не удалось запустить Vosk. Проверьте интернет и повторите.',
    },
    en: {
      button: 'Voice mode', stop: 'Stop voice mode', hint: 'Vosk · on-device · first download ~45 MB',
      permission: 'Allow microphone access', loading: 'Loading Vosk', arming: 'Waiting for a brief pause…', listening: 'Listening',
      preparing: 'You can speak · recognition is preparing', recording: 'Recording · reply after loading', queued: 'Recording saved · preparing recognition',
      hearing: 'Hearing speech', transcribing: 'Transcribing…', sending: 'Thinking…', speaking: 'Speaking…',
      noLocalVoice: 'No local voice is available. The reply is shown as text.', auto: 'Auto',
      permissionDenied: 'Microphone access was denied. Check site permissions.',
      unsupported: 'Local microphone input requires a supported browser and HTTPS.',
      microphone: 'Could not connect the microphone.', recognition: 'Vosk could not load or run. Check your connection and retry.',
    },
  };

  function updateVoiceUI(phase = 'idle', detail) {
    if (!els.voiceToggle) return;
    const t = VOICE_TEXT[state.lang];
    const active = !['idle', 'error'].includes(phase);
    els.voiceLanguage.disabled = active;
    els.voiceToggle.setAttribute('aria-pressed', String(active));
    els.voiceToggle.querySelector('span').textContent = active ? t.stop : t.button;
    els.voiceStatus.textContent = phase === 'error' ? (t[detail] || t.recognition)
      : phase === 'idle' ? t.hint
      : detail?.preparing ? `${phase === 'hearing' ? t.recording : t.preparing}${typeof detail.progress === 'number' ? ` · ${detail.progress}%` : ''}`
      : detail === 'noLocalVoice' ? `${t.listening} · ${t.noLocalVoice}`
      : phase === 'loading' && typeof detail === 'number' ? `${t.loading} · ${detail}%` : (t[phase] || t.hint);
    els.voiceStatus.classList.toggle('is-error', phase === 'error');
    window.Fluctlight?.setListening(phase === 'listening' || phase === 'hearing');
  }

  async function toggleVoiceMode() {
    if (voiceMode?.active || voiceLoading) {
      voiceLoading = false;
      voiceMode?.stop();
      updateVoiceUI();
      return;
    }
    stopVoice();
    voiceLoading = true;
    updateVoiceUI('permission');
    try {
      const { VoiceMode } = await import('./projects/fluctlight/voice/voice-mode.js');
      if (!voiceLoading) return;
      voiceMode ||= new VoiceMode({
        onState: updateVoiceUI,
        getLanguage: () => els.voiceLanguage.value,
        onSpeaking: (on) => window.Fluctlight?.setSpeaking(on),
        onPulse: () => window.Fluctlight?.pulse(0.22),
        onUtterance: (text) => { els.input.value = text; return sendMessage(true); },
      });
      voiceLoading = false;
      await voiceMode.start();
    } catch { voiceLoading = false; updateVoiceUI('error', 'recognition'); }
  }

  function stopVoiceMode() {
    voiceLoading = false;
    if (voiceMode?.active) voiceMode.stop();
    else updateVoiceUI();
  }

  let launcherTimeout;

  function buildWidget() {
    const t = UI_TEXT[state.lang];

    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.id = 'ai-launcher';
    launcher.setAttribute('aria-label', t.title);
    launcher.setAttribute('aria-controls', 'ai-panel');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.innerHTML = `
      <span class="ai-launcher-prompt">&gt;</span>
      <span class="ai-launcher-text" id="ai-launcher-text"></span>
      <span class="ai-launcher-caret"></span>
      <i class="fa-solid fa-xmark ai-launcher-close-icon" aria-hidden="true"></i>
    `;

    const panel = document.createElement('div');
    panel.id = 'ai-panel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', t.conversation);
    panel.setAttribute('aria-hidden', 'true');
    panel.inert = true;
    panel.innerHTML = `
      <div class="ai-header">
        <div class="ai-avatar"><i class="fa-solid fa-robot" aria-hidden="true"></i></div>
        <div>
          <div class="ai-title">${t.title}</div>
          <div class="ai-subtitle"><span class="ai-status-dot"></span>${t.subtitle}</div>
        </div>
        <button class="ai-header-close" id="ai-close" type="button" aria-label="${t.close}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <div class="ai-messages" id="ai-messages" role="log" aria-label="${t.conversation}"></div>
      <div class="ai-suggestions" id="ai-suggestions"></div>
      <div class="ai-voice-bar">
        <button type="button" id="ai-voice-toggle" aria-pressed="false"><i class="fa-solid fa-microphone" aria-hidden="true"></i><span></span></button>
        <select id="ai-voice-language" aria-label="Speech language"><option value="ru">RU</option><option value="en">EN</option></select>
        <span id="ai-voice-status" role="status" aria-live="polite"></span>
      </div>
      <div class="ai-input-row">
        <textarea id="ai-input" rows="1" aria-label="${t.placeholder}" placeholder="${t.placeholder}"></textarea>
        <button id="ai-send" type="button" aria-label="Send"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></button>
      </div>
    `;

    document.body.appendChild(launcher);
    document.body.appendChild(panel);

    els = {
      launcher,
      panel,
      launcherText: launcher.querySelector('#ai-launcher-text'),
      messages: panel.querySelector('#ai-messages'),
      suggestions: panel.querySelector('#ai-suggestions'),
      input: panel.querySelector('#ai-input'),
      send: panel.querySelector('#ai-send'),
      close: panel.querySelector('#ai-close'),
      voiceToggle: panel.querySelector('#ai-voice-toggle'),
      voiceStatus: panel.querySelector('#ai-voice-status'),
      voiceLanguage: panel.querySelector('#ai-voice-language'),
    };

    els.voiceLanguage.value = state.lang === 'ru' ? 'ru' : 'en';
    els.voiceToggle.addEventListener('click', toggleVoiceMode);
    updateVoiceUI();

    renderWelcome();
    wireEvents();
    wireEditorTabs();
    document.querySelector('[data-fluctlight-chat]')?.addEventListener('click', () => {
      if (state.mode === 'hero' && state.open) closePanel();
      else openHeroChat();
    });
    startLauncherTyping();
    document.addEventListener('portfolio:language-changed', () => {
      state.lang = getLang();
      if (!voiceMode?.active) els.voiceLanguage.value = state.lang === 'ru' ? 'ru' : 'en';
      updateVoiceUI(voiceMode?.active ? voiceMode.phase : 'idle');
      const nextText = UI_TEXT[state.lang];
      els.launcher.setAttribute('aria-label', nextText.title);
      els.panel.setAttribute('aria-label', nextText.conversation);
      els.messages.setAttribute('aria-label', nextText.conversation);
      els.close.setAttribute('aria-label', nextText.close);
      els.input.setAttribute('aria-label', nextText.placeholder);
      els.input.setAttribute('placeholder', nextText.placeholder);
      const title = els.panel.querySelector('.ai-title');
      if (title) title.textContent = nextText.title;
      startLauncherTyping();
    });

    // Draw the eye once, a couple seconds in — only if nobody has
    // interacted with the assistant yet and motion isn't disabled.
    if (!reduceMotionLocal) {
      setTimeout(() => {
        if (state.everOpened || state.mode === 'embedded') return;
        els.launcher.classList.add('attention');
        setTimeout(() => els.launcher.classList.remove('attention'), 3000);
      }, 2800);
    }
  }

  /* ===================== launcher: rotating typed prompt ===================== */
  function startLauncherTyping() {
    clearTimeout(launcherTimeout);
    const t = UI_TEXT[state.lang];
    const phrases = t.suggestions;
    if (!els.launcherText) return;
    if (reduceMotionLocal) { els.launcherText.textContent = phrases[0]; return; }
    let pi = 0, ci = 0, deleting = false;
    function tick() {
      if (state.mode === 'embedded') return; // pill is hidden while embedded
      const word = phrases[pi];
      if (!deleting) {
        ci++;
        els.launcherText.textContent = word.slice(0, ci);
        if (ci === word.length) { deleting = true; launcherTimeout = setTimeout(tick, 1800); return; }
        launcherTimeout = setTimeout(tick, 45);
      } else {
        ci--;
        els.launcherText.textContent = word.slice(0, ci);
        if (ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; }
        launcherTimeout = setTimeout(tick, 28);
      }
    }
    tick();
  }
  function stopLauncherTyping() { clearTimeout(launcherTimeout); }

  /* ===================== mount targets: floating pill vs. hero tab ===================== */
  function ensureFloating() {
    if (els.panel.parentElement !== document.body) document.body.appendChild(els.panel);
    els.panel.classList.remove('ai-panel-embedded', 'ai-panel-hero');
    els.launcher.classList.remove('is-hidden');
    els.launcher.inert = false;
    const title = els.panel.querySelector('.ai-title');
    if (title) title.textContent = UI_TEXT[state.lang].title;
    if (state.mode !== 'floating') {
      state.mode = 'floating';
      startLauncherTyping();
    }
  }

  let stagePlaceholder = null;

  function fitHeroDialog() {
    const dialog = document.getElementById('fluctlight-dialog');
    if (!dialog?.open || !window.visualViewport || !window.matchMedia('(max-width: 620px)').matches) return;
    dialog.style.setProperty('--fluct-vv-height', `${window.visualViewport.height}px`);
    dialog.style.setProperty('--fluct-vv-top', `${window.visualViewport.offsetTop}px`);
  }

  function openHeroChat() {
    const dialog = document.getElementById('fluctlight-dialog');
    const stage = document.querySelector('.fluctlight-hero .fluctlight-stage');
    const stageSlot = document.getElementById('fluctlight-dialog-stage');
    const chatSlot = document.getElementById('fluctlight-dialog-chat');
    const trigger = document.querySelector('[data-fluctlight-chat]');
    if (!dialog || !stage || !stageSlot || !chatSlot || !trigger) { ensureFloating(); openPanel(); return; }
    stagePlaceholder = document.createComment('Fluctlight stage');
    stage.before(stagePlaceholder);
    stageSlot.appendChild(stage);
    chatSlot.appendChild(els.panel);
    els.panel.classList.remove('open', 'ai-panel-embedded');
    els.panel.classList.add('ai-panel-hero');
    els.panel.inert = false;
    els.panel.setAttribute('aria-hidden', 'false');
    els.panel.querySelector('.ai-title').textContent = 'Fluctlight';
    els.launcher.classList.add('is-hidden');
    els.launcher.inert = true;
    trigger.setAttribute('aria-expanded', 'true');
    trigger.closest('.fluctlight-hero')?.classList.add('is-chat-open');
    state.mode = 'hero';
    state.open = true;
    state.everOpened = true;
    stopLauncherTyping();
    dialog.querySelector('#fluctlight-dialog-close').setAttribute('aria-label', UI_TEXT[state.lang].close);
    dialog.showModal();
    fitHeroDialog();
    if (window.matchMedia('(pointer: fine)').matches) els.input.focus({ preventScroll: true });
    scrollToBottom();
  }

  function ensureEmbedded(slotEl) {
    if (!slotEl) return;
    if (els.panel.parentElement !== slotEl) slotEl.appendChild(els.panel);
    els.panel.classList.add('ai-panel-embedded');
    els.panel.classList.remove('open');
    state.open = false;
    els.launcher.classList.add('is-hidden');
    els.launcher.classList.remove('attention');
    if (state.mode !== 'embedded') {
      state.mode = 'embedded';
      state.everOpened = true;
      stopLauncherTyping();
    }
    setTimeout(() => els.input && els.input.focus(), 220);
  }

  function wireEditorTabs() {
    const aiTab = document.querySelector('#editor-tabs button[data-tab="ai"]');
    const otherTabs = document.querySelectorAll('#editor-tabs button[data-tab]:not([data-tab="ai"])');
    const editorWindow = document.querySelector('.editor-window');
    const embedSlot = document.getElementById('ai-embed-slot');
    if (!aiTab || !editorWindow || !embedSlot) return;

    aiTab.addEventListener('click', () => {
      document.querySelectorAll('#editor-tabs button[data-tab]').forEach((tab) => {
        tab.classList.remove('active');
        tab.setAttribute('aria-pressed', 'false');
      });
      aiTab.classList.add('active');
      aiTab.setAttribute('aria-pressed', 'true');
      editorWindow.classList.add('ai-active');
      ensureEmbedded(embedSlot);
    });
    otherTabs.forEach((tabEl) => {
      tabEl.addEventListener('click', () => {
          stopVoiceMode();
        stopVoice();
        editorWindow.classList.remove('ai-active');
        if (state.mode === 'embedded') ensureFloating(); // stays closed, just moves back to the corner
      });
    });
  }

  /* Single entry point for every "open the assistant" trigger — the
     corner pill and the command palette both call this. */
  window.openAyanAI = function () {
    if (state.mode === 'hero' && state.open) {
      els.input.focus({ preventScroll: true });
      return;
    }
    if (state.mode === 'embedded') {
      els.panel.scrollIntoView({ behavior: reduceMotionLocal ? 'auto' : 'smooth', block: 'center' });
      setTimeout(() => els.input && els.input.focus(), reduceMotionLocal ? 0 : 320);
      return;
    }
    ensureFloating();
    openPanel();
  };

  function renderWelcome() {
    const t = UI_TEXT[state.lang];
    appendAssistantBubble(t.welcome, false);
    els.suggestions.innerHTML = '';
    t.suggestions.forEach((s) => {
      const chip = document.createElement('button');
      chip.className = 'ai-suggestion-chip';
      chip.textContent = s;
      chip.addEventListener('click', () => {
        els.input.value = s;
        sendMessage();
      });
      els.suggestions.appendChild(chip);
    });
  }

  function scrollToBottom() {
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function appendUserBubble(text) {
    const row = document.createElement('div');
    row.className = 'ai-msg user';
    row.innerHTML = `<div class="ai-bubble"></div>`;
    row.querySelector('.ai-bubble').textContent = text;
    els.messages.appendChild(row);
    scrollToBottom();
  }

  function appendAssistantBubble(initialText, isMarkdown) {
    const row = document.createElement('div');
    row.className = 'ai-msg assistant';
    const bubble = document.createElement('div');
    bubble.className = 'ai-bubble';
    bubble.innerHTML = isMarkdown === false ? escapeHtml(initialText) : renderMarkdown(initialText || '');
    row.appendChild(bubble);
    els.messages.appendChild(row);
    scrollToBottom();
    return bubble;
  }

  function appendTypingIndicator() {
    const row = document.createElement('div');
    row.className = 'ai-msg assistant';
    row.id = 'ai-typing-row';
    row.innerHTML = '<div class="ai-bubble ai-typing"><span></span><span></span><span></span></div>';
    els.messages.appendChild(row);
    scrollToBottom();
  }

  function removeTypingIndicator() {
    const row = document.getElementById('ai-typing-row');
    if (row) row.remove();
  }

  /* code-copy buttons: event delegation, survives re-renders */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.ai-code-copy');
    if (!btn) return;
    const target = document.getElementById(btn.getAttribute('data-copy-target'));
    if (!target) return;
    navigator.clipboard.writeText(target.textContent).then(() => {
      const t = UI_TEXT[state.lang];
      const original = btn.innerHTML;
      btn.innerHTML = `<i class="fa-solid fa-check"></i> ${t.copied}`;
      setTimeout(() => { btn.innerHTML = original; }, 1500);
    });
  });

  /* ===================== streaming client ===================== */
  async function streamAssistantReply() {
    const t = UI_TEXT[state.lang];
    const history = state.messages.slice(-CONFIG.maxHistoryMessages);
    const payload = {
      messages: history.map((message) => ({ role: message.role, content: message.content })),
    };

    appendTypingIndicator();
    window.Fluctlight?.setThinking(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(apiUrl('chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.reply !== 'string') throw new Error('Assistant unavailable');
      const reply = result.reply.trim();
      if (!reply) throw new Error('Empty assistant reply');
      removeTypingIndicator();
      const bubble = appendAssistantBubble(reply, true);
      const spokenText = bubble.textContent;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ai-read-aloud';
      button.textContent = state.lang === 'ru' ? 'Озвучить' : 'Read aloud';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => speakReply(spokenText, button));
      bubble.appendChild(button);
      state.messages.push({ role: 'assistant', content: reply });
      return reply;
    } catch (error) {
      removeTypingIndicator();
      appendAssistantBubble(error.name === 'AbortError' ? t.timeout : t.error, false);
    } finally {
      clearTimeout(timeoutId);
      window.Fluctlight?.setThinking(false);
    }
  }

  /* ===================== send flow ===================== */
  function autosizeInput() {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 110) + 'px';
  }

  function sendMessage(fromVoice = false) {
    const text = els.input.value.trim();
    if (!text || state.loading) return Promise.resolve(null);
    if (fromVoice !== true && voiceMode?.active) stopVoiceMode();

    els.suggestions.innerHTML = '';
    appendUserBubble(text);
    state.messages.push({ role: 'user', content: text });

    els.input.value = '';
    autosizeInput();
    setLoading(true);

    return streamAssistantReply().finally(() => setLoading(false));
  }

  function setLoading(isLoading) {
    state.loading = isLoading;
    els.send.disabled = isLoading;
  }

  function openPanel() {
    state.open = true;
    state.everOpened = true;
    els.panel.inert = false;
    els.panel.setAttribute('aria-hidden', 'false');
    els.launcher.setAttribute('aria-expanded', 'true');
    els.panel.classList.add('open');
    els.launcher.classList.add('open');
    els.launcher.classList.remove('attention');
    setTimeout(() => { if (state.open) els.input.focus(); }, 260);
  }

  function closePanel() {
    stopVoiceMode();
    stopVoice();
    if (state.mode === 'hero') {
      const trigger = document.querySelector('[data-fluctlight-chat]');
      const dialog = document.getElementById('fluctlight-dialog');
      const stage = document.querySelector('#fluctlight-dialog-stage .fluctlight-stage');
      state.open = false;
      if (stage && stagePlaceholder?.parentNode) stagePlaceholder.replaceWith(stage);
      stagePlaceholder = null;
      if (dialog?.open) dialog.close();
      dialog?.style.removeProperty('--fluct-vv-height');
      dialog?.style.removeProperty('--fluct-vv-top');
      trigger?.setAttribute('aria-expanded', 'false');
      trigger?.closest('.fluctlight-hero')?.classList.remove('is-chat-open');
      ensureFloating();
      els.panel.classList.remove('open');
      els.panel.setAttribute('aria-hidden', 'true');
      els.panel.inert = true;
      els.launcher.classList.remove('open');
      els.launcher.setAttribute('aria-expanded', 'false');
      trigger?.focus({ preventScroll: true });
      return;
    }
    state.open = false;
    els.panel.classList.remove('open');
    els.launcher.classList.remove('open');
    els.launcher.setAttribute('aria-expanded', 'false');
    els.panel.setAttribute('aria-hidden', 'true');
    els.panel.inert = true;
    const focusTarget = state.mode === 'embedded'
      ? document.querySelector('#editor-tabs button[data-tab="about"]')
      : els.launcher;
    focusTarget?.focus();
  }

  function wireEvents() {
    window.addEventListener('pagehide', stopVoiceMode);
    document.addEventListener('visibilitychange', () => { if (document.hidden && voiceMode?.active) stopVoiceMode(); });
    const dialog = document.getElementById('fluctlight-dialog');
    window.visualViewport?.addEventListener('resize', fitHeroDialog);
    window.visualViewport?.addEventListener('scroll', fitHeroDialog);
    document.getElementById('fluctlight-dialog-close')?.addEventListener('click', closePanel);
    dialog?.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (state.mode === 'hero' && state.open) closePanel();
    });
    dialog?.addEventListener('close', () => {
      if (state.mode === 'hero' && state.open) closePanel();
    });
    dialog?.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closePanel();
    });
    els.launcher.addEventListener('click', () => (state.open ? closePanel() : openPanel()));
    els.close.addEventListener('click', () => {
      if (state.mode === 'embedded') {
        const aboutTab = document.querySelector('#editor-tabs button[data-tab="about"]');
        if (aboutTab) aboutTab.click();
      } else {
        closePanel();
      }
    });
    els.send.addEventListener('click', sendMessage);
    els.input.addEventListener('input', autosizeInput);
    els.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.open) { e.preventDefault(); closePanel(); }
    });
  }

  document.addEventListener('DOMContentLoaded', buildWidget);
})();
