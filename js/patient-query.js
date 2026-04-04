const SHOW_ALL_PATIENTS = true;
const SAMPLE_PATIENT_IDS = ['29426', '29427', '29428', '29431', '29461', '29464'];

function queryEscapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function truncateText(text, maxLength = 72) {
    const normalized = String(text || '').replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxLength) {
        return normalized;
    }

    return `${normalized.slice(0, maxLength - 3)}...`;
}

function getPatientHint(record) {
    const parts = [];
    if (record.sourceGroup) {
        parts.push(record.sourceGroup);
    }
    if (record.label && record.label !== record.patientId) {
        parts.push(record.label);
    }

    return parts.join(' / ');
}

function getPatientReason(record) {
    const clinicalSummary = String(record.clinicalSummary || '')
        .replace(/\r\n/g, '\n')
        .trim();

    if (!clinicalSummary) {
        return '暂无临床总结';
    }

    const lines = clinicalSummary
        .split('\n')
        .map(item => item.trim())
        .filter(Boolean);

    const contentWithoutTitle = lines.length > 1 && /总结\s*$/.test(lines[0])
        ? lines.slice(1)
        : lines;

    for (const line of contentWithoutTitle) {
        const labelMatch = line.match(/^([^：:]{1,12})[：:]\s*(.*)$/);
        if (labelMatch) {
            const label = labelMatch[1].trim();
            const content = labelMatch[2].trim();
            if (label === '临床总结' && content) {
                return truncateText(content, 96);
            }
            continue;
        }

        if (line) {
            return truncateText(line, 96);
        }
    }

    return '暂无临床总结';
}

function getPatientDisplayTime(record) {
    return record.recordedAt || record.mdUpdatedAt || '--';
}

function renderPatientRow(record) {
    const hint = getPatientHint(record);
    const reason = getPatientReason(record);

    return `
        <tr class="hover:bg-blue-50/20 transition-colors group">
            <td class="px-6 py-5">
                <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">
                        ${queryEscapeHtml(record.patientId.slice(-2))}
                    </div>
                    <div class="flex flex-col">
                        <span class="font-bold text-slate-900 group-hover:text-primary transition-colors">${queryEscapeHtml(record.patientId)}</span>
                        <div class="flex items-center gap-1.5 mt-0.5">
                            <span class="material-symbols-outlined text-blue-600 text-[14px]" title="有录音">mic</span>
                            <span class="material-symbols-outlined text-green-600 text-[14px]" title="有分析文档">description</span>
                        </div>
                        <span class="text-[11px] text-slate-400 mt-1">${queryEscapeHtml(hint || '来源待补充')}</span>
                    </div>
                </div>
            </td>
            <td class="px-6 py-5 text-sm text-slate-600">${queryEscapeHtml(record.patientId)}</td>
            <td class="px-6 py-5 text-sm text-slate-600">待补充</td>
            <td class="px-6 py-5 text-sm text-slate-600">${queryEscapeHtml(getPatientDisplayTime(record))}</td>
            <td class="px-6 py-5">
                <p class="text-xs text-slate-500 max-w-xs leading-relaxed">${queryEscapeHtml(reason)}</p>
            </td>
            <td class="px-6 py-5 text-right">
                <div class="flex items-center justify-end gap-2">
                    <button class="text-primary hover:underline font-bold text-sm px-3 py-1.5 hover:bg-blue-50 rounded-lg transition-colors" onclick="event.stopPropagation(); openPatientModal('${queryEscapeHtml(record.patientId)}')">前次摘要</button>
                    <button class="text-slate-400 font-bold text-sm px-3 py-1.5 bg-slate-50 rounded-lg cursor-not-allowed" disabled>完整档案待接入</button>
                </div>
            </td>
        </tr>
    `;
}

function renderEmptyState(message) {
    const tableBody = document.getElementById('patientTableBody');
    if (!tableBody) {
        return;
    }

    tableBody.style.display = '';
    tableBody.innerHTML = `
        <tr>
            <td colspan="6" class="px-6 py-10 text-center text-sm text-slate-400">
                ${queryEscapeHtml(message)}
            </td>
        </tr>
    `;
}

function getTargetRecords(map) {
    if (!map || !Array.isArray(map.orderedIds)) {
        return [];
    }

    if (SHOW_ALL_PATIENTS) {
        return map.orderedIds.map(id => map.recordsById[id]).filter(Boolean);
    }

    const preferred = SAMPLE_PATIENT_IDS.map(id => map.recordsById[id]).filter(Boolean);
    if (preferred.length > 0) {
        return preferred;
    }

    return map.orderedIds.slice(0, 6).map(id => map.recordsById[id]).filter(Boolean);
}

function renderPatientRecords() {
    const map = window.patientRecordingMap;
    const tableBody = document.getElementById('patientTableBody');
    const countBadge = document.getElementById('patientCountBadge');
    const paginationSummary = document.getElementById('patientPaginationSummary');
    const sampleNotice = document.getElementById('patientSampleNotice');

    if (!map || !map.recordsById) {
        renderEmptyState('未加载 patient-recording-map，当前无法渲染患者数据。');
        return;
    }

    if (!tableBody || !countBadge || !paginationSummary || !sampleNotice) {
        return;
    }

    const records = getTargetRecords(map);
    if (records.length === 0) {
        renderEmptyState('Mapping 已加载，但当前没有可展示的患者记录。');
        return;
    }

    tableBody.style.display = '';
    tableBody.innerHTML = records.map(renderPatientRow).join('');
    countBadge.textContent = String(records.length);

    if (SHOW_ALL_PATIENTS) {
        paginationSummary.textContent = `当前展示全部 ${records.length} 位患者。`;
        sampleNotice.textContent = '当前为全量展示模式。';
        return;
    }

    paginationSummary.textContent = `当前展示第 1 到 ${records.length} 位样本患者，用于 Mapping 与弹窗联调。`;
    sampleNotice.textContent = `当前测试样本：${records.map(record => record.patientId).join('、')}。`;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderPatientRecords);
} else {
    renderPatientRecords();
}
