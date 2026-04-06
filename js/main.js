const markedScript = document.createElement('script');
markedScript.src = 'https://cdn.jsdelivr.net/npm/marked/marked.min.js';
document.head.appendChild(markedScript);

const patientModalHTML = `
<div class="bg-white w-full max-w-7xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scale-in">
    <header class="px-8 py-5 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
        <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-blue-600">assignment_ind</span>
            <div>
                <h2 class="text-xl font-bold text-slate-900 headline-font">患者摘要</h2>
            </div>
        </div>
        <button onclick="closePatientModal()" class="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all">
            <span class="material-symbols-outlined">close</span>
        </button>
    </header>

    <div class="flex-1 overflow-y-auto bg-slate-50/50">
        <div class="p-7 space-y-6">
            <section class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5">
                <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div class="xl:col-span-7">
                        <div class="flex items-start gap-5">
                            <div id="modalAvatar" class="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white text-3xl font-bold shadow-lg">
                                29
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-3 mb-2 flex-wrap">
                                    <h1 id="modalPatientName" class="text-3xl font-bold text-slate-900 headline-font">29461</h1>
                                    <span id="modalVisitType" class="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold ring-1 ring-blue-100">门诊</span>
                                    <span id="modalSourceGroup" class="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">韩主任的门诊</span>
                                </div>
                                <div class="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                                    <span><span class="font-medium text-slate-700">患者ID:</span> <span id="modalPatientId">29461</span></span>
                                    <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                    <span><span class="font-medium text-slate-700">医生:</span> <span id="modalDoctor">韩主任</span></span>
                                    <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                    <span><span class="font-medium text-slate-700">录音时间:</span> <span id="modalRecordedAt">2026-03-23</span></span>
                                    <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                    <span><span class="font-medium text-slate-700">文件标签:</span> <span id="modalCaseLabel">023</span></span>
                                </div>
                                <p id="modalScene" class="mt-3 text-sm text-slate-600 leading-relaxed"></p>
                            </div>
                        </div>
                    </div>

                    <div class="xl:col-span-5">
                        <div class="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                            <p class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">文件 Mapping</p>
                            <div class="space-y-2 text-xs text-slate-600 break-all">
                                <p><span class="font-bold text-slate-700">Markdown:</span> <span id="modalMdPath"></span></p>
                                <p><span class="font-bold text-slate-700">Audio:</span> <span id="modalWavPath"></span></p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-t border-slate-100 pt-5">
                    <div class="bg-slate-50 border border-slate-200 rounded-xl px-4 py-4">
                        <details class="details-reset group">
                            <summary class="cursor-pointer">
                                <div class="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                                    <div class="flex flex-wrap items-center gap-x-5 gap-y-2 min-w-0">
                                        <div class="flex items-center gap-2 min-w-0">
                                            <span class="material-symbols-outlined text-blue-600 text-[18px]">mic</span>
                                            <h3 class="text-sm font-bold text-slate-800">录音模块</h3>
                                        </div>
                                        <p class="text-xs text-slate-500"><span class="font-bold text-slate-700">录音文件:</span> <span id="modalAudioFile"></span></p>
                                        <p class="text-xs text-slate-500"><span class="font-bold text-slate-700">大小:</span> <span id="modalAudioSize"></span></p>
                                    </div>
                                    <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 transition-colors xl:shrink-0">
                                        重要缺失项
                                        <span class="material-symbols-outlined details-arrow text-slate-400 text-[18px]">expand_more</span>
                                    </span>
                                </div>
                            </summary>
                            <div class="pt-4 mt-4 border-t border-slate-100">
                                <ul id="modalMissingInfo" class="space-y-3 text-sm text-slate-700"></ul>
                            </div>
                        </details>
                        <p id="modalAudioStatus" class="mt-4 text-sm text-slate-500"></p>
                        <audio id="modalAudio" controls class="w-full mt-4" style="max-height: 40px;">
                            您的浏览器不支持音频播放。
                        </audio>
                    </div>
                </div>

                <div>
                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">summarize</span>
                            智能临床总结
                        </h3>
                        <div id="modalClinicalSummary" class="space-y-3 text-sm text-slate-700 leading-7"></div>
                    </section>
                </div>
            </section>

            <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div class="xl:col-span-7 space-y-5">
                    <section class="priority-panel priority-panel-blue priority-panel-view p-4">
                        <div class="priority-panel-header">
                            <div class="priority-panel-title">
                                <span class="material-symbols-outlined priority-panel-icon">clinical_notes</span>
                                <h3 class="priority-panel-heading">医生判断/初步结论</h3>
                            </div>
                        </div>
                        <ul id="modalConclusion" class="priority-list text-sm text-slate-700"></ul>
                    </section>

                    <section class="priority-panel priority-panel-red priority-panel-view p-4">
                        <div class="priority-panel-header">
                            <div class="priority-panel-title">
                                <span class="material-symbols-outlined priority-panel-icon">warning</span>
                                <h3 class="priority-panel-heading">风险信号</h3>
                            </div>
                        </div>
                        <ul id="modalRisks" class="priority-list text-sm text-slate-700"></ul>
                    </section>

                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">symptoms</span>
                            主诉与核心症状
                        </h3>
                        <ul id="modalChiefComplaint" class="space-y-3 text-sm text-slate-700"></ul>
                    </section>

                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">history</span>
                            既往相关病史
                        </h3>
                        <ul id="modalHistory" class="space-y-3 text-sm text-slate-700"></ul>
                    </section>

                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-slate-500 text-xl">history_edu</span>
                            关键原文证据
                        </h3>
                        <div id="modalEvidence" class="space-y-3"></div>
                    </section>
                </div>

                <div class="xl:col-span-5 space-y-5">
                    <section class="priority-panel priority-panel-indigo priority-panel-action p-4">
                        <div class="priority-panel-header">
                            <div class="priority-panel-title">
                                <span class="material-symbols-outlined priority-panel-icon">event_note</span>
                                <h3 class="priority-panel-heading">医嘱与下一步计划</h3>
                            </div>
                        </div>
                        <ul id="modalPlan" class="priority-list text-sm text-slate-700"></ul>
                    </section>

                    <section class="priority-panel priority-panel-orange priority-panel-action p-4">
                        <div class="priority-panel-header">
                            <div class="priority-panel-title">
                                <span class="material-symbols-outlined priority-panel-icon">task_alt</span>
                                <h3 class="priority-panel-heading">患者待办事项</h3>
                            </div>
                        </div>
                        <ul id="modalTodo" class="priority-list text-sm text-slate-700"></ul>
                    </section>

                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">monitor_heart</span>
                            当前关键检查/结果
                        </h3>
                        <ul id="modalFindings" class="space-y-3 text-sm text-slate-700"></ul>
                    </section>

                    <section class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">medication</span>
                            当前药物与治疗
                        </h3>
                        <ul id="modalTreatment" class="space-y-3 text-sm text-slate-700"></ul>
                    </section>
                </div>
            </div>
        </div>
    </div>

    <footer class="p-5 border-t border-slate-100 bg-white flex justify-end gap-3">
        <button onclick="closePatientModal()" class="px-6 py-2.5 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-all">关闭</button>
    </footer>
</div>
`;

function getRecordingMap() {
    return window.patientRecordingMap || null;
}

function resolvePatientRecord(patientRef) {
    if (!patientRef) {
        return null;
    }

    const normalized = String(patientRef).trim();
    const map = getRecordingMap();
    if (!map || !map.recordsById) {
        return null;
    }

    return map.recordsById[normalized] || null;
}

function buildCosAudioUrl(record) {
    if (!record) {
        return '';
    }

    if (record.wavUrl) {
        return record.wavUrl;
    }

    if (!record.audioBucket || !record.audioRegion || !record.cosKey) {
        return '';
    }

    const encodedKey = String(record.cosKey)
        .split('/')
        .filter(Boolean)
        .map(segment => encodeURIComponent(segment))
        .join('/');

    return `https://${record.audioBucket}.cos.${record.audioRegion}.myqcloud.com/${encodedKey}`;
}

function prepareModalAudio(audioPlayer, record) {
    if (!audioPlayer) {
        return;
    }

    if (record && record.audioPlayable === false) {
        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
        audioPlayer.preload = 'none';
        audioPlayer.dataset.audioUrl = '';
        audioPlayer.dataset.audioReady = 'false';
        audioPlayer.classList.add('hidden');
        return;
    }

    audioPlayer.classList.remove('hidden');
    const audioUrl = buildCosAudioUrl(record);

    audioPlayer.pause();
    audioPlayer.removeAttribute('src');
    audioPlayer.load();
    audioPlayer.preload = 'none';
    audioPlayer.dataset.audioUrl = audioUrl;
    audioPlayer.dataset.audioReady = 'false';

    if (!audioUrl) {
        return;
    }

    const hydrateAudioSource = () => {
        if (audioPlayer.dataset.audioReady === 'true') {
            return;
        }

        audioPlayer.src = audioPlayer.dataset.audioUrl;
        audioPlayer.dataset.audioReady = 'true';
        audioPlayer.load();
    };

    audioPlayer.addEventListener('pointerdown', hydrateAudioSource, { once: true });
    audioPlayer.addEventListener('focus', hydrateAudioSource, { once: true });
    audioPlayer.addEventListener('play', hydrateAudioSource, { once: true });
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatAudioSize(size) {
    if (!size || Number.isNaN(size)) {
        return '--';
    }

    if (size < 1024 * 1024) {
        return `${Math.round(size / 1024)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function splitLabeledContent(value) {
    const text = String(value || '').trim();
    if (!text) {
        return null;
    }

    const fullWidthIndex = text.indexOf('：');
    const asciiIndex = text.indexOf(':');
    const candidates = [fullWidthIndex, asciiIndex].filter(index => index > 0);
    if (candidates.length === 0) {
        return null;
    }

    const splitIndex = Math.min(...candidates);
    const label = text.slice(0, splitIndex).trim();
    const content = text.slice(splitIndex + 1).trim();
    if (!label || !content || label.length > 24) {
        return null;
    }

    return {
        label,
        value: content
    };
}

function renderStructuredText(value, options = {}) {
    const parsed = splitLabeledContent(value);
    const plainClass = options.plainClass || 'detail-value';
    const labelClass = options.labelClass || 'detail-label text-slate-700';
    const valueClass = options.valueClass || 'detail-value';

    if (!parsed) {
        return `<span class="${plainClass}">${escapeHtml(value)}</span>`;
    }

    return `
        <div class="detail-pair">
            <span class="${labelClass}">${escapeHtml(parsed.label)}：</span>
            <span class="${valueClass}">${escapeHtml(parsed.value)}</span>
        </div>
    `;
}

function renderCheckToggle(options = {}) {
    const toggleClass = options.checkClass || 'check-toggle';
    const icon = options.checkIcon || 'done';
    return `
        <button type="button" class="${toggleClass}" data-check-toggle aria-pressed="false">
            <span class="material-symbols-outlined text-[14px]">${icon}</span>
        </button>
    `;
}

function renderSectionList(containerId, items, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) {
        return;
    }

    if (!Array.isArray(items) || items.length === 0) {
        container.innerHTML = `<li class="${options.emptyItemClass || ''}"><span class="${options.emptyClass || 'text-slate-400'}">${escapeHtml(options.emptyText || '当前没有内容。')}</span></li>`;
        return;
    }

    const itemClass = options.itemClass || 'flex items-start gap-2.5 leading-snug';
    const contentClass = options.contentClass || '';

    container.innerHTML = items.map((item, index) => {
        const contentHtml = renderStructuredText(item, options);

        if (options.checkable) {
            return `
                <li class="checklist-item ${itemClass}" data-checkable-item="true">
                    ${renderCheckToggle(options)}
                    <div class="flex-1 min-w-0 ${contentClass}">${contentHtml}</div>
                </li>
            `;
        }

        if (options.numbered) {
            return `
                <li class="${itemClass}">
                    <span class="${options.badgeClass || 'h-6 w-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 text-[11px] font-bold'}">${index + 1}</span>
                    <div class="flex-1 min-w-0 ${contentClass}">${contentHtml}</div>
                </li>
            `;
        }

        return `
            <li class="${itemClass}">
                <span class="${options.iconClass || 'material-symbols-outlined text-blue-600 text-[18px] mt-0.5'}">${options.icon || 'chevron_right'}</span>
                <div class="flex-1 min-w-0 ${contentClass}">${contentHtml}</div>
            </li>
        `;
    }).join('');
}

function renderEvidence(items) {
    const container = document.getElementById('modalEvidence');
    if (!container) {
        return;
    }

    if (!Array.isArray(items) || items.length === 0) {
        container.innerHTML = '<p class="text-sm text-slate-400">当前没有关键原文证据。</p>';
        return;
    }

    container.innerHTML = items.map(item => `
        <blockquote class="border-l-4 border-blue-100 pl-4 py-1 text-sm text-slate-600 italic bg-slate-50 rounded-r-lg">
            ${escapeHtml(item)}
        </blockquote>
    `).join('');
}

function renderClinicalSummary(summary) {
    const container = document.getElementById('modalClinicalSummary');
    if (!container) {
        return;
    }

    const normalized = String(summary || '')
        .replace(/\r\n/g, '\n')
        .trim();

    if (!normalized) {
        container.innerHTML = '<p class="text-sm text-slate-400">当前没有可展示的智能临床总结。</p>';
        return;
    }

    const lines = normalized
        .split('\n')
        .map(item => item.trim());

    const contentWithoutTitle = lines.length > 1 && /总结\s*$/.test(lines[0])
        ? lines.slice(1).join('\n').trim()
        : normalized;

    const paragraphs = contentWithoutTitle
        .split(/\n{2,}/)
        .map(item => item.trim())
        .filter(Boolean);

    container.innerHTML = paragraphs.map((item) => {
        const rendered = item
            .split('\n')
            .map((line, index) => {
                const trimmedLine = line.trim();
                const match = trimmedLine.match(/^([^：:]{1,12})[：:]\s*(.*)$/);
                if (!match) {
                    if (index === 0) {
                        return `
                            <p class="text-[14px] leading-6.5 text-slate-700">
                                <span class="font-bold text-slate-900">临床总结：</span>
                                <span>${escapeHtml(trimmedLine)}</span>
                            </p>
                        `;
                    }

                    return `<p class="whitespace-pre-line text-[13px] leading-6 text-slate-700">${escapeHtml(trimmedLine)}</p>`;
                }

                const label = match[1].trim();
                const content = match[2].trim();
                let labelClass = 'font-bold text-slate-900';
                let displayLabel = label;

                if (label === '\u4e34\u5e8a\u601d\u8003') {
                    labelClass = 'font-bold text-red-800';
                    displayLabel = '智能思考';
                } else if (label === '\u95e8\u8bca\u610f\u89c1') {
                    labelClass = 'font-bold text-slate-900';
                } else if (label === '\u5f85\u529e') {
                    labelClass = 'font-bold text-slate-900';
                    displayLabel = '待办事项';
                }

                return `
                    <p class="text-[13px] leading-6 text-slate-700">
                        <span class="${labelClass}">${escapeHtml(displayLabel)}：</span>
                        <span>${escapeHtml(content)}</span>
                    </p>
                `;
            })
            .join('');

        return `
            <div class="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
                ${rendered}
            </div>
        `;
    }).join('');
}

function populateRecordModal(record) {
    document.getElementById('modalAvatar').textContent = String(record.patientId || '--').slice(-2);
    document.getElementById('modalPatientName').textContent = record.patientId || '--';
    document.getElementById('modalPatientId').textContent = record.patientId || '--';
    document.getElementById('modalVisitType').textContent = record.visitType || '未标注';
    document.getElementById('modalSourceGroup').textContent = record.sourceGroup || '未知来源';
    document.getElementById('modalDoctor').textContent = record.doctorName || '未标注';
    document.getElementById('modalRecordedAt').textContent = record.recordedAt || '未标注';
    document.getElementById('modalCaseLabel').textContent = record.label || record.baseName || record.patientId || '--';
    document.getElementById('modalScene').textContent = record.scene || '暂无就诊场景说明。';
    document.getElementById('modalMdPath').textContent = record.mdPathRelative || '--';
    document.getElementById('modalWavPath').textContent = record.fileId || record.cosKey || record.wavPathRelative || '--';
    document.getElementById('modalAudioFile').textContent = record.wavFileName || '--';
    document.getElementById('modalAudioSize').textContent = formatAudioSize(record.wavSize);
    document.getElementById('modalAudioStatus').textContent = record.audioPlayable === false
        ? (record.audioIssueMessage || '当前录音不可播放。')
        : (record.audioSource === 'cos' ? '音频将从 COS 对象存储加载。' : '音频将从本地文件加载。');
    document.getElementById('modalAudioStatus').className = record.audioPlayable === false
        ? 'mt-4 text-sm text-red-600'
        : 'mt-4 text-sm text-slate-500';

    const audioPlayer = document.getElementById('modalAudio');
    prepareModalAudio(audioPlayer, record);
    renderClinicalSummary(record.clinicalSummary);

    renderSectionList('modalConclusion', record.conclusion, {
        emptyText: '当前 MD 未抽取到“医生判断/初步结论”。',
        icon: 'visibility',
        iconClass: 'material-symbols-outlined w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 text-[13px] mt-0.5',
        labelClass: 'detail-label text-blue-700'
    });

    renderSectionList('modalRisks', record.risks, {
        emptyText: '当前 MD 未抽取到“风险信号”。',
        icon: 'priority_high',
        iconClass: 'material-symbols-outlined w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0 text-[13px] mt-0.5',
        labelClass: 'detail-label text-red-700'
    });

    renderSectionList('modalChiefComplaint', record.chiefComplaint, {
        emptyText: '当前 MD 未抽取到“主诉与核心症状”。'
    });

    renderSectionList('modalHistory', record.history, {
        emptyText: '当前 MD 未抽取到“既往相关病史”。'
    });

    renderSectionList('modalFindings', record.findings, {
        emptyText: '当前 MD 未抽取到“当前关键检查/结果”。'
    });

    renderSectionList('modalTreatment', record.treatment, {
        emptyText: '当前 MD 未抽取到“当前药物与治疗”。'
    });

    renderSectionList('modalMissingInfo', record.missingInfo, {
        emptyText: '当前 MD 未抽取到缺失项。',
        emptyItemClass: 'pt-0'
    });

    renderSectionList('modalPlan', record.plan, {
        emptyText: '当前 MD 未抽取到“医嘱与下一步计划”。',
        checkable: true,
        checkClass: 'check-toggle check-toggle-indigo',
        labelClass: 'detail-label text-indigo-700'
    });

    renderSectionList('modalTodo', record.todo, {
        emptyText: '当前 MD 未抽取到“患者待办事项”。',
        checkable: true,
        checkClass: 'check-toggle check-toggle-orange',
        labelClass: 'detail-label text-orange-700'
    });

    renderEvidence(record.evidence);
}

function renderMissingModal(patientRef) {
    const modal = document.getElementById('patientModal');
    if (!modal) {
        return;
    }

    modal.innerHTML = `
        <div class="bg-white w-full max-w-xl rounded-2xl shadow-2xl p-8 animate-scale-in">
            <div class="flex items-center gap-3 mb-4">
                <span class="material-symbols-outlined text-red-500">error</span>
                <h2 class="text-xl font-bold text-slate-900">未找到对应 Mapping</h2>
            </div>
            <p class="text-sm text-slate-600 leading-relaxed">
                当前没有为患者 <span class="font-bold text-slate-900">${escapeHtml(patientRef)}</span> 生成对应的 md/wav Mapping。
            </p>
            <div class="mt-6 flex justify-end">
                <button onclick="closePatientModal()" class="px-6 py-2.5 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-all">关闭</button>
            </div>
        </div>
    `;
}

async function openPatientModal(patientRef) {
    const modal = document.getElementById('patientModal');
    if (!modal) {
        return;
    }

    const record = resolvePatientRecord(patientRef);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';

    if (!record) {
        renderMissingModal(patientRef);
        return;
    }

    modal.innerHTML = patientModalHTML;
    populateRecordModal(record);
}

function openPatientModalWithMedia(patientRef) {
    return openPatientModal(patientRef);
}

function closePatientModal() {
    const modal = document.getElementById('patientModal');
    if (!modal) {
        return;
    }

    const audioPlayer = document.getElementById('modalAudio');
    if (audioPlayer) {
        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
    }

    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.innerHTML = '';
    document.body.style.overflow = 'auto';
}

function getPatientProfileUrl(patientRef) {
    const patientId = encodeURIComponent(String(patientRef || '').trim());
    const isInPagesDir = window.location.pathname.includes('/pages/');
    const basePath = isInPagesDir ? './patient-profile.html' : './pages/patient-profile.html';
    return `${basePath}?patientId=${patientId}`;
}

function goToPatientProfile(patientRef) {
    window.location.href = getPatientProfileUrl(patientRef);
}

function getManagedPatientCount() {
    const recordingMap = window.patientRecordingMap;
    if (recordingMap) {
        if (Number.isFinite(recordingMap.totalPatients)) {
            return recordingMap.totalPatients;
        }

        if (Array.isArray(recordingMap.orderedIds)) {
            return recordingMap.orderedIds.length;
        }

        if (recordingMap.recordsById && typeof recordingMap.recordsById === 'object') {
            return Object.keys(recordingMap.recordsById).length;
        }
    }

    return null;
}

function syncManagedPatientCount() {
    const totalPatients = getManagedPatientCount();
    if (!Number.isFinite(totalPatients)) {
        return;
    }

    const managedPatientCount = document.getElementById('managedPatientCount');
    if (managedPatientCount) {
        managedPatientCount.textContent = totalPatients.toLocaleString('zh-CN');
    }

    const aiSummaryIntro = document.getElementById('aiSummaryIntro');
    if (aiSummaryIntro) {
        aiSummaryIntro.textContent = `基于上海市第六人民医院 ${totalPatients} 名在管前列腺癌患者数据，今日系统自动识别出 3 个重点趋势：`;
    }
}

document.addEventListener('click', function (event) {
    const modal = document.getElementById('patientModal');
    if (modal && event.target === modal) {
        closePatientModal();
    }
});

document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
        closePatientModal();
    }
});

document.addEventListener('click', function (event) {
    const toggle = event.target.closest('[data-check-toggle]');
    if (!toggle) {
        return;
    }

    const isChecked = toggle.getAttribute('aria-pressed') === 'true';
    const nextChecked = !isChecked;
    toggle.setAttribute('aria-pressed', String(nextChecked));

    const item = toggle.closest('.checklist-item');
    if (item) {
        item.classList.toggle('is-checked', nextChecked);
    }
});

document.addEventListener('DOMContentLoaded', function () {
    syncManagedPatientCount();

    const accordionButtons = document.querySelectorAll('.group button');
    accordionButtons.forEach(button => {
        button.addEventListener('click', function () {
            const group = this.closest('.group');
            if (group) {
                group.classList.toggle('active');
            }
        });
    });
});
