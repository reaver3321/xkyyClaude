(function () {
  const STORAGE_KEY = 'xkyy-ai-workbench-config';
  const PROXY_BASE_URL = 'http://127.0.0.1:8787';

  const state = {
    config: null,
    promptCatalog: null,
    promptPanelExpanded: false,
    selectedPromptId: '',
    activeEvidencePatientId: '',
    retrieval: {
      loading: false,
      error: '',
      mode: '',
      queryText: '',
      question: '',
      retrievalSummary: null,
      citations: [],
      matchedPatients: [],
      selectedPatientId: ''
    },
    summary: {
      loading: false,
      error: '',
      result: null,
      context: null
    }
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function truncateText(value, maxLength) {
    const text = String(value || '').trim();
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}...`;
  }

  function escapeRegExp(value) {
    return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function getHighlightTerms(query) {
    const source = String(query || '').trim();
    if (!source) return [];
    const terms = new Set();
    const chinese = source.match(/[\u4e00-\u9fff]{2,}/g) || [];
    const latin = source.match(/[A-Za-z][A-Za-z0-9._-]+/g) || [];
    const numbers = source.match(/\d{3,}/g) || [];
    chinese.forEach((term) => terms.add(term));
    latin.forEach((term) => terms.add(term));
    numbers.forEach((term) => terms.add(term));
    return Array.from(terms)
      .filter((term) => term.length >= 2)
      .sort((left, right) => right.length - left.length)
      .slice(0, 10);
  }

  function highlightRelevantText(text, query) {
    let html = escapeHtml(text || '');
    for (const term of getHighlightTerms(query)) {
      const pattern = new RegExp(escapeRegExp(escapeHtml(term)), 'gi');
      html = html.replace(pattern, '<strong class="font-bold text-slate-900">$&</strong>');
    }
    return html;
  }

  function getPreviousSummary(record, fallback) {
    const candidate = [
      record?.summary,
      ...((record?.chiefComplaint) || []),
      ...((record?.conclusion) || []),
      ...((record?.plan) || [])
    ].find((item) => item && item !== '暂无结构化摘要。');
    return candidate || fallback || '暂无摘要';
  }

  function buildMatchReasons(patientId, query, limit = 3) {
    const citations = getCitationsByPatient(patientId);
    const seen = new Set();
    const reasons = [];
    const normalizedQuery = String(query || '').trim();
    if (/^\d{4,}$/.test(normalizedQuery) && String(patientId || '') === normalizedQuery) {
      reasons.push({ section: '患者ID', excerpt: `患者ID 精确匹配 ${normalizedQuery}` });
      seen.add(`患者ID::${normalizedQuery}`);
    }
    citations.forEach((citation) => {
      const section = citation.sectionTitle || '相关片段';
      const excerpt = truncateText(citation.excerpt || '', 120);
      const key = `${section}::${excerpt}`;
      if (!excerpt || seen.has(key) || reasons.length >= limit) return;
      seen.add(key);
      reasons.push({ section, excerpt });
    });
    return reasons;
  }

  function renderMatchReasons(patientId, query, limit = 3, title = '为什么命中当前患者') {
    const reasons = buildMatchReasons(patientId, query, limit);
    if (!reasons.length) return '';
    return `
      <div class="mt-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
        <div class="text-[11px] font-bold uppercase tracking-wide text-blue-700">${escapeHtml(title)}</div>
        <ul class="mt-2 space-y-2">
          ${reasons.map((reason) => `
            <li class="text-sm leading-6 text-slate-700">
              <span class="font-bold text-slate-900">${escapeHtml(reason.section)}：</span>${highlightRelevantText(reason.excerpt, query)}
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }

  function toneClass(tone) {
    return {
      slate: 'text-xs font-semibold text-slate-500',
      green: 'text-xs font-semibold text-green-600',
      red: 'text-xs font-semibold text-red-600',
      amber: 'text-xs font-semibold text-amber-600'
    }[tone] || 'text-xs font-semibold text-slate-500';
  }

  function setStatus(message, tone) {
    const el = $('workbenchStatus');
    if (!el) return;
    el.textContent = message;
    el.className = toneClass(tone || 'slate');
  }

  function setConfigState(message, tone) {
    const el = $('configState');
    if (!el) return;
    el.textContent = message;
    el.className = toneClass(tone || 'slate');
  }

  function getStoredConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function bytesToBase64(bytes) {
    let binary = '';
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary);
  }

  function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  async function deriveKey(passphrase, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptConfig(passphrase, payload) {
    const encoder = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(payload)));
    return {
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      cipherText: bytesToBase64(new Uint8Array(cipher))
    };
  }

  async function decryptConfig(passphrase, encrypted) {
    const decoder = new TextDecoder();
    const key = await deriveKey(passphrase, base64ToBytes(encrypted.salt));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(encrypted.iv) },
      key,
      base64ToBytes(encrypted.cipherText)
    );
    return JSON.parse(decoder.decode(plain));
  }

  function buildModelConfig() {
    return {
      baseUrl: $('configBaseUrl').value.trim() || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: $('configModel').value.trim() || 'qwen3.5-plus',
      apiKey: $('configApiKey').value.trim()
    };
  }

  function openSettings() {
    $('settingsModal').classList.remove('hidden');
    $('settingsModal').classList.add('flex');
  }

  function closeSettings() {
    $('settingsModal').classList.add('hidden');
    $('settingsModal').classList.remove('flex');
  }

  async function validateSettings() {
    const config = buildModelConfig();
    if (!config.apiKey) {
      setConfigState('请先填写 API Key，再执行验证。', 'red');
      return;
    }
    setConfigState('正在验证模型配置...', 'slate');
    try {
      const response = await fetch(`${PROXY_BASE_URL}/api/ai/settings/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelConfig: config })
      });
      const payload = await response.json();
      if (!response.ok || payload.ok === false) throw new Error(payload.error || '模型配置验证失败');
      setConfigState('模型配置验证通过，可以保存并用于第二阶段总结。', 'green');
    } catch (error) {
      setConfigState(error.message || '模型配置验证失败', 'red');
    }
  }

  async function saveConfig() {
    const config = buildModelConfig();
    const passphrase = $('configPassphrase').value.trim();
    if (!config.apiKey || !passphrase) {
      setConfigState('请填写 API Key 和加密保存口令。', 'red');
      return;
    }
    const encrypted = await encryptConfig(passphrase, config);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(encrypted));
    state.config = config;
    renderConfigSummary();
    setConfigState('已加密保存到当前浏览器。', 'green');
    setStatus('模型配置已完成，可以开始使用。', 'green');
    closeSettings();
  }

  async function unlockConfig() {
    const stored = getStoredConfig();
    if (!stored) {
      setConfigState('当前没有已保存的配置。', 'amber');
      return;
    }
    const passphrase = $('unlockPassphrase').value.trim();
    if (!passphrase) {
      setConfigState('请输入解锁口令。', 'red');
      return;
    }
    try {
      state.config = await decryptConfig(passphrase, stored);
      $('configBaseUrl').value = state.config.baseUrl || '';
      $('configModel').value = state.config.model || '';
      $('configApiKey').value = state.config.apiKey || '';
      renderConfigSummary();
      setConfigState('模型配置已解锁。', 'green');
      setStatus('模型配置已解锁，可以开始使用。', 'green');
      closeSettings();
    } catch {
      setConfigState('解锁失败，请检查口令是否正确。', 'red');
    }
  }

  function clearConfig() {
    localStorage.removeItem(STORAGE_KEY);
    state.config = null;
    $('configApiKey').value = '';
    $('configPassphrase').value = '';
    $('unlockPassphrase').value = '';
    renderConfigSummary();
    setConfigState('已清除本地加密配置。', 'amber');
    setStatus('模型未配置，请先完成模型配置。', 'amber');
    openSettings();
  }

  function renderConfigSummary() {
    const el = $('configSummary');
    if (!el) return;
    if (!state.config) {
      el.textContent = getStoredConfig()
        ? '检测到本地已保存的加密配置，等待解锁。'
        : '尚未配置模型，请先完成配置。';
      return;
    }
    el.textContent = `当前模型：${state.config.model} | 接口：${state.config.baseUrl}`;
  }

  function getCurrentPrompt() {
    if (!state.promptCatalog) return null;
    for (const category of state.promptCatalog.categories || []) {
      const hit = (category.items || []).find((item) => item.id === state.selectedPromptId);
      if (hit) return { ...hit, categoryLabel: category.label };
    }
    return null;
  }

  function syncQuestionState() {
    const query = $('questionInput').value.trim();
    $('runRetrievalButton').disabled = !query || state.retrieval.loading;
    $('runRetrievalButtonText').textContent = state.retrieval.loading ? '查找中...' : '本地查找';
    const current = getCurrentPrompt();
    $('questionInlineHint').textContent = !query
      ? '请先输入问题或选择一个预设问题。'
      : (current ? `已选择预设问题：${current.label}` : '可以直接执行本地查找。');
    $('questionInlineHint').className = toneClass(!query ? 'amber' : current ? 'green' : 'slate');
  }

  function renderPromptCatalog() {
    const current = getCurrentPrompt();
    const selectedDescription = current
      ? `${current.categoryLabel || '已选预设'} · ${truncateText(current.prompt || '', 64)}`
      : '选择后自动填入问题框';
    $('selectedPromptLabel').textContent = current ? current.label : '未选择预设问题';
    $('selectedPromptDescription').textContent = selectedDescription;
    $('selectedPromptDescription').title = current ? (current.prompt || '') : '';
    if (!state.promptCatalog) {
      $('promptPickerPanel').innerHTML = '<div class="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">正在加载预设问题...</div>';
      return;
    }
    if (!state.promptPanelExpanded) {
      $('promptPickerPanel').innerHTML = '';
      return;
    }
    $('promptPickerPanel').innerHTML = (state.promptCatalog.categories || []).map((category) => `
      <details class="prompt-group rounded-2xl border border-slate-200 bg-slate-50/80 p-2.5">
        <summary class="cursor-pointer">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-slate-900">${escapeHtml(category.label || '')}</h3>
              <p class="mt-0.5 truncate text-[11px] text-slate-500" title="${escapeHtml(category.description || '')}">${escapeHtml(category.description || '')}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 shadow-sm">${escapeHtml(String((category.items || []).length))} 条</span>
              <span class="prompt-group-chevron material-symbols-outlined text-slate-400 transition-transform">expand_more</span>
            </div>
          </div>
        </summary>
        <div class="mt-2 grid gap-1">
          ${(category.items || []).map((item) => `
            <button type="button" class="rounded-xl border ${item.id === state.selectedPromptId ? 'border-primary bg-blue-50/80 text-primary' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'} px-3 py-1.5 text-left shadow-sm transition-colors" data-prompt-id="${escapeHtml(item.id)}" data-prompt-text="${escapeHtml(item.prompt)}">
              <div class="text-sm font-semibold leading-5">${escapeHtml(item.label || '')}</div>
            </button>
          `).join('')}
        </div>
      </details>
    `).join('');
  }

  async function loadPromptCatalog() {
    try {
      const response = await fetch('../data/cardiology-workbench-prompts.json');
      if (!response.ok) throw new Error();
      state.promptCatalog = await response.json();
    } catch {
      state.promptCatalog = { categories: [] };
    }
    renderPromptCatalog();
  }

  function getPatientRecord(id) {
    const map = window.patientRecordingMap;
    return map && map.recordsById ? map.recordsById[String(id)] : null;
  }

  function getCitationsByPatient(id) {
    return state.retrieval.citations.filter((item) => item.patientId === String(id));
  }

  function buildEvidencePopover(patientId) {
    const citations = getCitationsByPatient(patientId);
    if (!citations.length) return '';
    return `
      <div class="absolute right-0 top-full z-20 mt-3 w-[min(32rem,calc(100vw-3rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-xs font-bold uppercase tracking-wide text-blue-700">相关证据</div>
            <div class="mt-1 text-xs text-slate-500">当前患者与本次查询相关的本地片段</div>
          </div>
          <span class="rounded-full bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700">${escapeHtml(String(citations.length))} 条</span>
        </div>
        <div class="mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
          ${citations.map((citation) => `
            <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <div class="text-[11px] font-bold uppercase tracking-wide text-blue-700">${escapeHtml(citation.snippetId || '')}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(citation.sectionTitle || '未命名片段')}</div>
              <div class="mt-1 text-xs text-slate-500 break-all">${escapeHtml(citation.filePath || '')}</div>
              <p class="mt-2 text-sm leading-6 text-slate-700">${escapeHtml(citation.excerpt || '')}</p>
            </article>
          `).join('')}
        </div>
      </div>
    `;
  }

  function buildPatientCard(item) {
    const patient = getPatientRecord(item.patientId) || {};
    const citations = getCitationsByPatient(item.patientId);
    const previousSummary = getPreviousSummary(patient, item.summary);
    const isSelected = String(item.patientId) === state.retrieval.selectedPatientId;
    const isLoading = isSelected && state.summary.loading;
    const isDone = isSelected && !state.summary.loading && Boolean(state.summary.result);
    return `
      <article class="rounded-xl border ${isSelected ? 'border-primary bg-blue-50/40' : 'border-slate-200 bg-white'} p-3 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex min-w-0 flex-wrap items-center gap-2">
            <h3 class="text-sm font-bold text-slate-900">${escapeHtml(item.patientId)}${patient.label ? ` · ${escapeHtml(patient.label)}` : ''}</h3>
            <span class="rounded-full bg-blue-50 px-2.5 py-1 font-bold text-[11px] text-blue-700">${escapeHtml(String(citations.length))} 条证据</span>
            ${isSelected ? '<span class="rounded-full bg-blue-100 px-2 py-1 text-[11px] font-bold text-blue-700">当前患者</span>' : ''}
          </div>
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <button type="button" class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100" data-patient-id="${escapeHtml(item.patientId)}">
            <span class="material-symbols-outlined text-sm">description</span>
            查看摘要
          </button>
          <button type="button" class="inline-flex items-center gap-1 rounded-lg ${isSelected ? 'bg-primary text-white' : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'} px-2.5 py-1.5 font-bold hover:brightness-105" data-select-patient="${escapeHtml(item.patientId)}">
            <span class="material-symbols-outlined text-sm">auto_awesome</span>
            ${isLoading ? '模型总结中...' : (isDone ? '模型总结完成' : '模型总结')}
          </button>
          <div class="relative" data-evidence-wrapper="${escapeHtml(item.patientId)}">
            <button type="button" class="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-700 hover:bg-amber-100" data-evidence-trigger="${escapeHtml(item.patientId)}">
              <span class="material-symbols-outlined text-sm">menu_book</span>
              相关证据
            </button>
            ${state.activeEvidencePatientId === String(item.patientId) ? buildEvidencePopover(item.patientId) : ''}
          </div>
        </div>
        <div class="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">前次摘要</div>
          <p class="mt-2 text-sm leading-6 text-slate-700">${escapeHtml(previousSummary)}</p>
        </div>
      </article>
    `;
  }

  function renderRetrievalResults() {
    const panel = $('retrievalResultsPanel');
    const debug = $('retrievalDebug');
    if (state.retrieval.loading) {
      debug.textContent = '正在执行本地查找...';
      panel.innerHTML = '<div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">正在执行本地查找...</div>';
      return;
    }
    if (state.retrieval.error) {
      debug.textContent = '本地查找失败';
      panel.innerHTML = `<div class="rounded-2xl border border-red-200 bg-red-50 p-4"><div class="text-sm font-bold text-red-700">本地查找失败</div><p class="mt-2 text-sm leading-6 text-red-600">${escapeHtml(state.retrieval.error)}</p></div>`;
      return;
    }
    if (!state.retrieval.retrievalSummary) {
      debug.textContent = '暂无检索结果';
      panel.innerHTML = '<div class="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">输入问题后执行本地查找，这里会展示命中的患者摘要和证据入口。</div>';
      return;
    }
    const summary = state.retrieval.retrievalSummary;
    debug.textContent = `命中 ${summary.totalPatients || 0} 位患者，关联 ${summary.totalHits || 0} 条证据。`;
    panel.innerHTML = `
      <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">当前问题</div>
        <div class="mt-2 text-sm font-semibold leading-7 text-slate-900">${escapeHtml(state.retrieval.question || summary.queryText || '')}</div>
      </div>
      <div class="mt-4 space-y-3">
        ${state.retrieval.matchedPatients.map((item) => buildPatientCard(item)).join('')}
      </div>
    `;
  }

  function renderSummaryState() {
    const panel = $('summaryResultPanel');
    const section = $('summarySection');
    if (!state.summary.loading && !state.summary.error && !state.summary.result) {
      section.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }
    section.classList.remove('hidden');
    if (state.summary.loading) {
      const ctx = state.summary.context || {};
      panel.innerHTML = `
        <div class="rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
          <div class="flex items-center gap-2 text-sm font-bold text-blue-700">
            <span class="material-symbols-outlined text-base animate-pulse">hourglass_top</span>
            正在基于当前患者资料生成总结...
          </div>
          <div class="mt-4">
            <div class="rounded-xl bg-white px-3 py-3">
              <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">当前问题</div>
              <div class="mt-2 text-sm font-semibold leading-7 text-slate-900">${escapeHtml(ctx.question || '--')}</div>
            </div>
          </div>
        </div>
      `;
      return;
    }
    if (state.summary.error) {
      panel.innerHTML = `<div class="rounded-2xl border border-red-200 bg-red-50 p-4"><div class="text-sm font-bold text-red-700">模型总结失败</div><p class="mt-2 text-sm leading-6 text-red-600">${escapeHtml(state.summary.error)}</p></div>`;
      return;
    }
    const result = state.summary.result;
    const claims = Array.isArray(result.claims) ? result.claims : [];
    const insufficiency = (Array.isArray(result.insufficientEvidence) ? result.insufficientEvidence : []).filter((item) => {
      const text = String(item || '');
      return !text.includes('多患者') && !text.includes('排序');
    });
    const currentQuestion = state.summary.context?.question || state.retrieval.question || '';
    const selectedPatientId = state.retrieval.selectedPatientId || state.summary.context?.patientId || '';
    panel.innerHTML = `
      <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        ${currentQuestion ? `
          <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">当前问题</div>
            <div class="mt-2 text-sm font-semibold leading-7 text-slate-900">${escapeHtml(currentQuestion)}</div>
          </div>
        ` : ''}
        ${selectedPatientId ? renderMatchReasons(selectedPatientId, currentQuestion, 5, '为什么命中当前患者') : ''}
        <div class="${currentQuestion ? 'mt-4 ' : ''}text-xs font-semibold text-slate-400">模型总结</div>
        <div class="mt-2 whitespace-pre-wrap text-sm leading-8 text-slate-800">${highlightRelevantText(result.answer || '未返回总结。', currentQuestion)}</div>
        ${claims.length ? `<ul class="mt-4 space-y-2">${claims.map((claim) => `<li class="flex gap-2 text-sm text-slate-700"><span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600"></span><span>${highlightRelevantText(claim.text || '', currentQuestion)}</span></li>`).join('')}</ul>` : ''}
        ${insufficiency.length ? `<div class="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">${escapeHtml(insufficiency.join('；'))}</div>` : ''}
      </article>
    `;
  }

  function resetSummaryState() {
    state.summary.loading = false;
    state.summary.error = '';
    state.summary.result = null;
    state.summary.context = null;
    renderSummaryState();
  }

  function resetRetrievalState() {
    state.retrieval.error = '';
    state.retrieval.retrievalSummary = null;
    state.retrieval.citations = [];
    state.retrieval.matchedPatients = [];
    state.retrieval.selectedPatientId = '';
    state.activeEvidencePatientId = '';
    resetSummaryState();
    renderRetrievalResults();
  }

  async function generateSummary() {
    if (!state.config) {
      openSettings();
      setStatus('请先完成模型配置或解锁。', 'red');
      return;
    }
    if (!state.retrieval.question || !state.retrieval.selectedPatientId || state.summary.loading) return;
    state.summary.loading = true;
    state.summary.error = '';
    state.summary.result = null;
    state.summary.context = {
      patientId: state.retrieval.selectedPatientId,
      question: state.retrieval.question,
      evidenceCount: getCitationsByPatient(state.retrieval.selectedPatientId).length
    };
    renderSummaryState();
    setStatus('正在等待模型返回总结...', 'slate');
    try {
      const response = await fetch(`${PROXY_BASE_URL}/api/ai/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: state.retrieval.selectedPatientId,
          question: state.retrieval.question,
          modelConfig: state.config
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || '模型总结失败');
      state.summary.result = payload;
      setStatus('模型总结完成。', 'green');
    } catch (error) {
      state.summary.error = error.message || '模型总结失败';
      setStatus(state.summary.error, 'red');
    } finally {
      state.summary.loading = false;
      renderSummaryState();
      renderRetrievalResults();
    }
  }

  function selectPatient(patientId) {
    state.retrieval.selectedPatientId = String(patientId || '');
    resetSummaryState();
    renderRetrievalResults();
    setStatus(`已锁定当前患者 ${state.retrieval.selectedPatientId}，正在自动生成模型总结。`, 'green');
    generateSummary();
  }

  async function runRetrieval(mode) {
    if (!state.config) {
      openSettings();
      setStatus('请先完成模型配置或解锁。', 'amber');
      return;
    }
    const query = (mode === 'patient' ? $('patientSearchInput').value : $('questionInput').value).trim();
    if (!query) {
      setStatus(mode === 'patient' ? '请输入患者搜索条件。' : '请输入问题后再执行本地查找。', 'amber');
      return;
    }
    state.retrieval.loading = true;
    state.retrieval.mode = mode === 'patient' ? 'patient' : 'question';
    state.retrieval.queryText = query;
    if (mode === 'question') state.retrieval.question = query;
    resetRetrievalState();
    syncQuestionState();
    renderRetrievalResults();
    try {
      const response = await fetch(`${PROXY_BASE_URL}/api/ai/retrieve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: state.retrieval.mode, query })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || '本地查找失败');
      state.retrieval.retrievalSummary = payload.retrievalSummary || null;
      state.retrieval.citations = Array.isArray(payload.citations) ? payload.citations : [];
      state.retrieval.matchedPatients = Array.isArray(payload.matchedPatients) ? payload.matchedPatients : [];
      renderRetrievalResults();
      setStatus(
        state.retrieval.matchedPatients.length
          ? `本地查找完成，命中 ${state.retrieval.matchedPatients.length} 位患者。`
          : '未命中患者，请调整搜索条件或问题。',
        state.retrieval.matchedPatients.length ? 'green' : 'amber'
      );
      if (state.retrieval.matchedPatients.length === 1) {
        selectPatient(state.retrieval.matchedPatients[0].patientId);
      }
    } catch (error) {
      state.retrieval.error = error.message || '本地查找失败';
      renderRetrievalResults();
      setStatus(state.retrieval.error, 'red');
    } finally {
      state.retrieval.loading = false;
      syncQuestionState();
      renderRetrievalResults();
    }
  }

  function closePatientModal() {
    if (typeof window.closePatientModal === 'function') {
      window.closePatientModal();
      return;
    }
    $('patientModal').classList.add('hidden');
    $('patientModal').classList.remove('flex');
    $('patientModal').innerHTML = '';
  }

  async function openPatientModal(patientId) {
    if (typeof window.openPatientModal === 'function') {
      window.openPatientModal(patientId);
      return;
    }
    const modal = $('patientModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.innerHTML = '<div class="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl text-sm text-slate-500">正在加载患者最近摘要...</div>';
    try {
      const response = await fetch(`${PROXY_BASE_URL}/api/ai/context/${encodeURIComponent(patientId)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || '患者最近摘要加载失败');
      const patient = payload.patient || {};
      const previousSummary = getPreviousSummary(patient, '');
      modal.innerHTML = `
        <div class="w-full max-w-3xl rounded-3xl bg-white shadow-2xl">
          <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <div class="text-lg font-bold text-slate-900">前次摘要</div>
              <div class="mt-1 text-xs text-slate-500">${escapeHtml(patient.patientId || '')}${patient.label ? ` · ${escapeHtml(patient.label)}` : ''}</div>
            </div>
            <button type="button" class="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600" data-close-patient-modal="true">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>
          <div class="px-6 py-5">
            <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-800">${escapeHtml(previousSummary)}</div>
          </div>
        </div>
      `;
    } catch (error) {
      modal.innerHTML = `<div class="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl"><div class="rounded-2xl border border-red-200 bg-red-50 p-4"><div class="text-sm font-bold text-red-700">患者最近摘要加载失败</div><p class="mt-2 text-sm leading-6 text-red-600">${escapeHtml(error.message || '请稍后重试')}</p></div></div>`;
    }
  }

  function bindEvents() {
    $('openSettingsButton').addEventListener('click', openSettings);
    $('closeSettingsButton').addEventListener('click', closeSettings);
    $('validateConfigButton').addEventListener('click', validateSettings);
    $('saveConfigButton').addEventListener('click', saveConfig);
    $('unlockConfigButton').addEventListener('click', unlockConfig);
    $('clearConfigButton').addEventListener('click', clearConfig);
    $('searchPatientButton').addEventListener('click', () => runRetrieval('patient'));
    $('runRetrievalButton').addEventListener('click', () => runRetrieval('question'));
    $('questionInput').addEventListener('input', () => {
      state.selectedPromptId = '';
      syncQuestionState();
      renderPromptCatalog();
    });
    $('patientSearchInput').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        runRetrieval('patient');
      }
    });
    $('questionInput').addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        runRetrieval('question');
      }
    });
    $('settingsModal').addEventListener('click', (event) => {
      if (event.target === $('settingsModal')) closeSettings();
    });
    $('patientModal').addEventListener('click', (event) => {
      if (event.target === $('patientModal')) closePatientModal();
    });

    document.addEventListener('click', (event) => {
      const promptToggle = event.target.closest('#promptPickerButton');
      if (promptToggle) {
        state.promptPanelExpanded = !state.promptPanelExpanded;
        renderPromptCatalog();
        return;
      }

      const promptItem = event.target.closest('[data-prompt-id]');
      if (promptItem) {
        state.selectedPromptId = promptItem.getAttribute('data-prompt-id') || '';
        $('questionInput').value = promptItem.getAttribute('data-prompt-text') || '';
        state.promptPanelExpanded = false;
        renderPromptCatalog();
        syncQuestionState();
        setStatus('已填入预设问题，可以执行本地查找。', 'green');
        return;
      }

      const patientSummary = event.target.closest('[data-patient-id]');
      if (patientSummary) {
        openPatientModal(patientSummary.getAttribute('data-patient-id'));
        return;
      }

      const selectPatientButton = event.target.closest('[data-select-patient]');
      if (selectPatientButton) {
        selectPatient(selectPatientButton.getAttribute('data-select-patient'));
        return;
      }

      const closePatient = event.target.closest('[data-close-patient-modal]');
      if (closePatient) {
        closePatientModal();
        return;
      }

      const evidenceButton = event.target.closest('[data-evidence-trigger]');
      if (evidenceButton) {
        const patientId = evidenceButton.getAttribute('data-evidence-trigger') || '';
        state.activeEvidencePatientId = state.activeEvidencePatientId === patientId ? '' : patientId;
        renderRetrievalResults();
        return;
      }

      if (!event.target.closest('[data-evidence-wrapper]') && state.activeEvidencePatientId) {
        state.activeEvidencePatientId = '';
        renderRetrievalResults();
      }
    });
  }

  function init() {
    $('configBaseUrl').value = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
    $('configModel').value = 'qwen3.5-plus';
    renderConfigSummary();
    syncQuestionState();
    renderPromptCatalog();
    renderRetrievalResults();
    renderSummaryState();
    bindEvents();
    loadPromptCatalog();
    openSettings();
    setStatus(
      getStoredConfig()
        ? '检测到本地已保存模型配置，请先完成解锁后再使用。'
        : '请先完成模型配置后再使用页面功能。',
      'amber'
    );
  }

  window.addEventListener('DOMContentLoaded', init);
}());
