const http = require('http');
const fs = require('fs');
const path = require('path');
const { parseAudioMetaFromMarkdown } = require('./recording-audio-meta');

const HOST = process.env.AI_PROXY_HOST || '127.0.0.1';
const PORT = Number(process.env.AI_PROXY_PORT || 8787);
const ROOT_DIR = path.resolve(__dirname, '..');
const RECORDINGS_DIR = path.join(ROOT_DIR, 'recordings_20260323');
const MAP_PATH = path.join(ROOT_DIR, 'data', 'patient-recording-map.json');
const DEFAULT_BASE_URL = process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const DEFAULT_MODEL = process.env.DASHSCOPE_MODEL || 'qwen3.5-plus';
const MAX_EVIDENCE = 8;
const MODEL_TIMEOUT_MS = Number(process.env.AI_PROXY_TIMEOUT_MS || 180000);

const patientMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'));
const corpus = buildCorpus(patientMap);

function readDirSorted(dirPath) {
    return fs.readdirSync(dirPath, { withFileTypes: true })
        .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
}

function stripMarkdown(text) {
    return String(text || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
        .replace(/[>#*_~-]/g, ' ')
        .replace(/\r\n/g, '\n')
        .replace(/\n+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeText(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/[^\p{L}\p{N}\u4e00-\u9fff]/gu, '');
}

function buildCharacterNgrams(text, size = 2) {
    const normalized = normalizeText(text);
    const grams = [];
    for (let index = 0; index <= normalized.length - size; index += 1) {
        grams.push(normalized.slice(index, index + size));
    }
    return grams;
}

function isExactPatientIdQuery(text) {
    return /^\d{4,}$/.test(String(text || '').trim());
}

function splitMarkdownSections(markdown) {
    const normalized = String(markdown || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    const sections = [];
    let currentTitle = '概览';
    let buffer = [];

    function flushSection() {
        const rawText = stripMarkdown(buffer.join('\n'));
        if (rawText) {
            sections.push({ title: currentTitle, rawText });
        }
        buffer = [];
    }

    for (const line of lines) {
        const headingMatch = line.match(/^(#{1,2})\s+(.+)$/);
        if (headingMatch) {
            flushSection();
            currentTitle = stripMarkdown(headingMatch[2]) || '未命名章节';
            continue;
        }
        buffer.push(line);
    }

    flushSection();
    return sections;
}

function getRawMarkdownFiles() {
    if (!fs.existsSync(RECORDINGS_DIR)) {
        return [];
    }

    const files = [];
    for (const groupEntry of readDirSorted(RECORDINGS_DIR)) {
        if (!groupEntry.isDirectory()) {
            continue;
        }

        const groupDir = path.join(RECORDINGS_DIR, groupEntry.name);
        for (const fileEntry of readDirSorted(groupDir)) {
            if (fileEntry.isFile() && path.extname(fileEntry.name).toLowerCase() === '.md') {
                files.push(path.join(groupDir, fileEntry.name));
            }
        }
    }

    return files;
}

function makePatientOverviewDoc(record) {
    const sections = [
        record.summary,
        record.scene,
        ...(record.chiefComplaint || []),
        ...(record.history || []),
        ...(record.findings || []),
        ...(record.treatment || []),
        ...(record.conclusion || []),
        ...(record.plan || []),
        ...(record.risks || []),
        ...(record.todo || []),
        ...(record.evidence || []),
        ...(record.missingInfo || [])
    ].filter(Boolean);

    return {
        id: `patient:${record.patientId}:overview`,
        kind: 'patient_overview',
        patientId: record.patientId,
        label: record.label || record.patientId,
        doctorName: record.doctorName || '',
        visitType: record.visitType || '',
        sourceGroup: record.sourceGroup || '',
        filePath: record.mdPathRelative || '',
        sectionTitle: '患者概览',
        rawText: sections.join(' '),
        searchableText: [record.patientId, record.label, record.doctorName, record.visitType, record.sourceGroup, sections.join(' ')].join(' ')
    };
}

function makeStructuredSectionDocs(record) {
    const sections = [
        { title: '摘要', values: [record.summary] },
        { title: '就诊场景', values: [record.scene] },
        { title: '主诉与核心症状', values: record.chiefComplaint || [] },
        { title: '既往相关病史', values: record.history || [] },
        { title: '关键检查结果', values: record.findings || [] },
        { title: '当前药物与治疗', values: record.treatment || [] },
        { title: '医生判断', values: record.conclusion || [] },
        { title: '医嘱与下一步计划', values: record.plan || [] },
        { title: '患者待办', values: record.todo || [] },
        { title: '风险信号', values: record.risks || [] },
        { title: '关键原文证据', values: record.evidence || [] },
        { title: '缺失信息', values: record.missingInfo || [] }
    ];

    return sections.map((section, index) => {
        const rawText = stripMarkdown(section.values.filter(Boolean).join(' '));
        if (!rawText) {
            return null;
        }

        return {
            id: `patient:${record.patientId}:structured:${index + 1}`,
            kind: 'structured_section',
            patientId: record.patientId,
            label: record.label || record.patientId,
            doctorName: record.doctorName || '',
            visitType: record.visitType || '',
            sourceGroup: record.sourceGroup || '',
            filePath: record.mdPathRelative || '',
            sectionTitle: section.title,
            rawText,
            searchableText: [record.patientId, record.label, record.doctorName, record.visitType, record.sourceGroup, section.title, rawText].join(' ')
        };
    }).filter(Boolean);
}

function makeMarkdownSectionDocs(record, markdown) {
    const parsed = parseAudioMetaFromMarkdown(markdown);
    return splitMarkdownSections(parsed.markdown).map((section, index) => ({
        id: `patient:${record.patientId}:section:${index + 1}`,
        kind: 'markdown_section',
        patientId: record.patientId,
        label: record.label || record.patientId,
        doctorName: record.doctorName || '',
        visitType: record.visitType || '',
        sourceGroup: record.sourceGroup || '',
        filePath: record.mdPathRelative || '',
        sectionTitle: section.title,
        rawText: section.rawText,
        searchableText: [record.patientId, record.label, record.doctorName, record.visitType, record.sourceGroup, section.title, section.rawText].join(' ')
    }));
}

function buildCorpus(map) {
    const docs = [];
    const byPatientId = map.recordsById || {};
    const markdownFiles = getRawMarkdownFiles();

    if (markdownFiles.length) {
        markdownFiles.forEach((mdPath) => {
            const match = path.basename(mdPath, '.md').match(/^(\d+)/);
            const patientId = match ? match[1] : '';
            const record = byPatientId[patientId];
            if (!record) {
                return;
            }

            const markdown = fs.readFileSync(mdPath, 'utf8');
            docs.push(makePatientOverviewDoc(record), ...makeMarkdownSectionDocs(record, markdown));
        });
    } else {
        Object.values(byPatientId).forEach((record) => {
            docs.push(makePatientOverviewDoc(record), ...makeStructuredSectionDocs(record));
        });
    }

    return docs.map((doc) => ({
        ...doc,
        normalizedText: normalizeText(doc.searchableText),
        bigrams: buildCharacterNgrams(doc.searchableText)
    }));
}

function extractTerms(text) {
    const source = String(text || '').trim();
    if (!source) {
        return [];
    }

    const terms = new Set();
    const chinese = source.match(/[\u4e00-\u9fff]{2,}/g) || [];
    const latin = source.match(/[A-Za-z][A-Za-z0-9._-]+/g) || [];
    const numbers = source.match(/\d{3,}/g) || [];

    chinese.forEach((term) => terms.add(term));
    latin.forEach((term) => terms.add(term));
    numbers.forEach((term) => terms.add(term));

    return Array.from(terms).sort((left, right) => right.length - left.length);
}

function scoreDocument(doc, query) {
    const normalizedQuery = normalizeText(query);
    if (!normalizedQuery) {
        return 0;
    }

    if (isExactPatientIdQuery(query)) {
        return doc.patientId === String(query).trim() ? 1000 : 0;
    }

    let score = 0;
    if (doc.normalizedText.includes(normalizedQuery)) {
        score += 120;
    }

    [doc.patientId, doc.label, doc.doctorName, doc.sectionTitle, doc.visitType, doc.sourceGroup]
        .filter(Boolean)
        .forEach((signal) => {
            if (normalizedQuery.includes(normalizeText(signal))) {
                score += 40;
            }
        });

    const docBigrams = new Set(doc.bigrams);
    buildCharacterNgrams(query).forEach((gram) => {
        if (docBigrams.has(gram)) {
            score += 2;
        }
    });

    if (doc.kind === 'patient_overview') {
        score += 5;
    }

    return score;
}

function searchDocuments(query, limit = MAX_EVIDENCE) {
    return corpus
        .map((doc) => ({ ...doc, score: scoreDocument(doc, query) }))
        .filter((doc) => doc.score > 0)
        .sort((left, right) => {
            if (right.score !== left.score) {
                return right.score - left.score;
            }
            return left.id.localeCompare(right.id, 'zh-CN');
        })
        .slice(0, limit);
}

function buildRelevantExcerpt(rawText, query, maxLength = 220) {
    const text = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) {
        return '';
    }

    const lowerText = text.toLowerCase();
    const term = extractTerms(query).find((item) => lowerText.includes(String(item).toLowerCase()));
    if (!term) {
        return text.slice(0, maxLength);
    }

    const index = lowerText.indexOf(String(term).toLowerCase());
    const radius = Math.max(50, Math.floor((maxLength - term.length) / 2));
    const start = Math.max(0, index - radius);
    const end = Math.min(text.length, index + term.length + radius);
    return `${start > 0 ? '...' : ''}${text.slice(start, end)}${end < text.length ? '...' : ''}`;
}

function toCitation(doc, index, query) {
    return {
        id: doc.id,
        snippetId: `S${index + 1}`,
        patientId: doc.patientId,
        label: doc.label,
        sectionTitle: doc.sectionTitle,
        filePath: doc.filePath,
        sourceGroup: doc.sourceGroup,
        score: doc.score,
        excerpt: buildRelevantExcerpt(doc.rawText, query)
    };
}

function buildMatchedPatients(citations) {
    const merged = new Map();
    citations.forEach((citation) => {
        if (!merged.has(citation.patientId)) {
            merged.set(citation.patientId, {
                patientId: citation.patientId,
                label: citation.label,
                sourceGroup: citation.sourceGroup,
                citations: 0
            });
        }
        merged.get(citation.patientId).citations += 1;
    });

    return Array.from(merged.values()).sort((left, right) => right.citations - left.citations);
}

function searchPatients(query) {
    const normalizedQuery = normalizeText(query);
    const records = Object.values(patientMap.recordsById || {});

    if (isExactPatientIdQuery(query)) {
        return records
            .filter((record) => String(record.patientId || '') === String(query).trim())
            .map((record) => ({ ...record, score: 1000 }))
            .slice(0, MAX_EVIDENCE);
    }

    return records
        .map((record) => {
            const haystack = normalizeText([record.patientId, record.label, record.doctorName, record.visitType, record.sourceGroup, record.summary].filter(Boolean).join(' '));
            let score = 0;
            if (haystack.includes(normalizedQuery)) {
                score += 120;
            }

            [record.patientId, record.label, record.doctorName, record.sourceGroup]
                .filter(Boolean)
                .forEach((signal) => {
                    if (normalizeText(signal).includes(normalizedQuery) || normalizedQuery.includes(normalizeText(signal))) {
                        score += 40;
                    }
                });

            return {
                ...record,
                score
            };
        })
        .filter((record) => record.score > 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, MAX_EVIDENCE);
}

function getPatientDocs(patientId) {
    return corpus.filter((doc) => doc.patientId === patientId);
}

function createSystemPrompt() {
    return [
        '你是一个严格的本地患者资料总结助手。',
        '你只能依据用户提供的当前患者结构化资料和相关证据回答，不得引入外部知识。',
        '当前任务只针对单个已锁定患者，不允许扩展到多患者比较、排序、筛查或风险分层。',
        '如果依据不足，必须明确说明“未在当前患者资料中找到足够依据”。',
        '每条结论都必须引用至少一个 snippetId。',
        '输出必须是 JSON，不要包裹 Markdown 代码块。'
    ].join('\n');
}

function createSummaryUserPrompt(payload) {
    const patient = payload.patient || {};
    const patientSummary = {
        patientId: patient.patientId,
        label: patient.label,
        doctorName: patient.doctorName,
        visitType: patient.visitType,
        sourceGroup: patient.sourceGroup,
        summary: patient.summary,
        scene: patient.scene,
        chiefComplaint: patient.chiefComplaint || [],
        history: patient.history || [],
        findings: patient.findings || [],
        treatment: patient.treatment || [],
        conclusion: patient.conclusion || [],
        plan: patient.plan || [],
        risks: patient.risks || [],
        todo: patient.todo || [],
        missingInfo: patient.missingInfo || []
    };

    const evidenceText = payload.citations.map((citation) => [
        citation.snippetId,
        `section=${citation.sectionTitle}`,
        `file=${citation.filePath}`,
        `excerpt=${citation.excerpt}`
    ].join('\n')).join('\n\n');

    return [
        `问题：${payload.question}`,
        '',
        '当前患者结构化资料：',
        JSON.stringify(patientSummary, null, 2),
        '',
        '当前患者相关证据：',
        evidenceText,
        '',
        '注意：当前只允许总结这一位患者，不要输出多患者比较、排序、筛查或跨患者结论。',
        '',
        '请仅基于上述资料输出 JSON，格式如下：',
        JSON.stringify({
            answer: 'string',
            claims: [
                {
                    text: 'string',
                    citationIds: ['S1']
                }
            ],
            insufficientEvidence: []
        }, null, 2)
    ].join('\n');
}

function stripCodeFence(text) {
    return String(text || '')
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
}

function safeJsonParse(text) {
    try {
        return JSON.parse(stripCodeFence(text));
    } catch (error) {
        return null;
    }
}

async function callOpenAICompatibleChat(modelConfig, messages) {
    const baseUrl = String(modelConfig.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
    const endpoint = `${baseUrl}/chat/completions`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);

    let response;
    try {
        response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${modelConfig.apiKey}`
            },
            signal: controller.signal,
            body: JSON.stringify({
                model: modelConfig.model || DEFAULT_MODEL,
                temperature: 0.1,
                max_tokens: 512,
                messages
            })
        });
    } catch (error) {
        if (error && error.name === 'AbortError') {
            throw new Error(`模型请求超时（>${Math.round(MODEL_TIMEOUT_MS / 1000)} 秒）`);
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`模型请求失败 (${response.status})：${errorText.slice(0, 240)}`);
    }

    const payload = await response.json();
    const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
    if (!content) {
        throw new Error('模型响应缺少内容');
    }

    return safeJsonParse(content);
}

async function validateModelConfig(modelConfig) {
    const baseUrl = String(modelConfig.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
    const endpoint = `${baseUrl}/models`;
    const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${modelConfig.apiKey}`
        }
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`配置验证失败 (${response.status})：${errorText.slice(0, 240)}`);
    }

    return response.json();
}

function validateModelOutput(modelResult, citations) {
    if (!modelResult || typeof modelResult !== 'object') {
        return { ok: false, reason: '模型输出不是合法 JSON' };
    }

    const validSnippetIds = new Set(citations.map((citation) => citation.snippetId));
    const claims = Array.isArray(modelResult.claims) ? modelResult.claims : [];
    for (const claim of claims) {
        const citationIds = Array.isArray(claim.citationIds) ? claim.citationIds : [];
        if (!claim.text || !citationIds.length) {
            return { ok: false, reason: 'claim 缺少 text 或 citationIds' };
        }
        if (citationIds.some((id) => !validSnippetIds.has(id))) {
            return { ok: false, reason: 'claim 引用了未知证据' };
        }
    }

    return { ok: true };
}

function buildFallbackClaims(citations) {
    return citations.slice(0, 3).map((citation) => ({
        text: `${citation.patientId} 的“${citation.sectionTitle}”显示：${citation.excerpt}`,
        citationIds: [citation.snippetId]
    }));
}

function buildFallbackAnswer(patientId, reasonLabel) {
    return `已锁定当前患者 ${patientId}，但${reasonLabel}，当前改为基于本地证据直接抽取回答。`;
}

function buildFallbackInsufficientEvidence(reasonLabel, errorMessage) {
    const details = String(errorMessage || '').trim();
    return details
        ? [`已锁定单个患者，但${reasonLabel}，已切换为本地抽取回答。原因：${details}`]
        : [`已锁定单个患者，但${reasonLabel}，已切换为本地抽取回答。`];
}

function sanitizeSinglePatientText(value) {
    return String(value || '')
        .replace(/未在当前患者资料中找到足够依据进行多患者间的风险信号排序[，,、。；;]?/g, '未在当前患者资料中找到足够依据。')
        .replace(/多患者(间)?的?(比较|排序|筛查|风险信号排序)/g, '当前患者总结');
}

function sanitizeSinglePatientInsufficiency(items) {
    return (Array.isArray(items) ? items : [])
        .map((item) => sanitizeSinglePatientText(item))
        .filter((item) => item && !/多患者|排序/.test(item));
}

function runRetrieve(body) {
    const mode = body.mode === 'patient' ? 'patient' : 'question';
    const query = String(body.query || '').trim();
    if (!query) {
        return { status: 400, body: { error: 'query is required' } };
    }

    let citations = [];
    if (mode === 'patient') {
        const matchedRecords = searchPatients(query);
        const docs = matchedRecords.flatMap((record) => getPatientDocs(record.patientId).slice(0, 2));
        citations = docs.slice(0, MAX_EVIDENCE).map((doc, index) => toCitation(doc, index, query));
    } else {
        citations = searchDocuments(query, MAX_EVIDENCE).map((doc, index) => toCitation(doc, index, query));
    }

    const matchedPatients = buildMatchedPatients(citations);
    return {
        status: 200,
        body: {
            matchedPatients,
            citations,
            retrievalSummary: {
                mode,
                queryText: query,
                totalHits: citations.length,
                totalPatients: matchedPatients.length
            }
        }
    };
}

async function runSummarize(body) {
    const patientId = String(body.patientId || '').trim();
    const question = String(body.question || '').trim();
    const modelConfig = body.modelConfig || {};

    if (!patientId) {
        return { status: 400, body: { error: 'patientId is required' } };
    }
    if (!question) {
        return { status: 400, body: { error: 'question is required' } };
    }
    if (!modelConfig.apiKey) {
        return { status: 400, body: { error: 'modelConfig.apiKey is required' } };
    }

    const patient = patientMap.recordsById[patientId];
    if (!patient) {
        return { status: 404, body: { error: 'patient not found' } };
    }

    const relevantDocs = searchDocuments(`${patientId} ${question}`, MAX_EVIDENCE).filter((doc) => doc.patientId === patientId);
    const citations = relevantDocs.map((doc, index) => toCitation(doc, index, question));
    if (!citations.length) {
        return {
            status: 200,
            body: {
                answer: '未在当前患者资料中找到足够依据。',
                claims: [],
                citations: [],
                patientContextSummary: {
                    patientId,
                    evidenceCount: 0
                },
                insufficientEvidence: ['当前患者缺少与该问题直接相关的本地证据。']
            }
        };
    }

    let modelResult;
    try {
        modelResult = await callOpenAICompatibleChat(modelConfig, [
            { role: 'system', content: createSystemPrompt() },
            { role: 'user', content: createSummaryUserPrompt({ patient, question, citations }) }
        ]);
    } catch (error) {
        return {
            status: 200,
            body: {
                answer: buildFallbackAnswer(patientId, '模型调用失败'),
                claims: buildFallbackClaims(citations),
                citations,
                patientContextSummary: {
                    patientId,
                    evidenceCount: citations.length
                },
                insufficientEvidence: buildFallbackInsufficientEvidence('模型调用失败', error.message)
            }
        };
    }

    const validation = validateModelOutput(modelResult, citations);
    if (!validation.ok) {
        return {
            status: 200,
            body: {
                answer: buildFallbackAnswer(patientId, '模型输出未通过引用校验'),
                claims: buildFallbackClaims(citations),
                citations,
                patientContextSummary: {
                    patientId,
                    evidenceCount: citations.length
                },
                insufficientEvidence: buildFallbackInsufficientEvidence('模型输出未通过引用校验', validation.reason)
            }
        };
    }

    return {
        status: 200,
        body: {
            answer: sanitizeSinglePatientText(modelResult.answer || ''),
            claims: Array.isArray(modelResult.claims) ? modelResult.claims : [],
            citations,
            patientContextSummary: {
                patientId,
                evidenceCount: citations.length
            },
            insufficientEvidence: sanitizeSinglePatientInsufficiency(modelResult.insufficientEvidence)
        }
    };
}

async function runLegacyQuery(body) {
    const retrieveResult = runRetrieve({ mode: 'question', query: body.question });
    if (retrieveResult.status !== 200) {
        return retrieveResult;
    }

    const matchedPatients = retrieveResult.body.matchedPatients || [];
    if (!matchedPatients.length) {
        return {
            status: 200,
            body: {
                answer: '未在现有患者资料中找到足够依据。',
                claims: [],
                citations: [],
                matchedPatients: [],
                insufficientEvidence: ['未命中本地患者资料。'],
                debug: {
                    retrievalSummary: retrieveResult.body.retrievalSummary
                }
            }
        };
    }

    const summarizeResult = await runSummarize({
        patientId: matchedPatients[0].patientId,
        question: body.question,
        modelConfig: body.modelConfig || {}
    });

    return {
        status: summarizeResult.status,
        body: {
            ...summarizeResult.body,
            matchedPatients,
            debug: {
                retrievalSummary: retrieveResult.body.retrievalSummary
            }
        }
    };
}

function getPatientContext(patientId) {
    const patient = patientMap.recordsById[patientId];
    if (!patient) {
        return { status: 404, body: { error: 'patient not found' } };
    }

    return {
        status: 200,
        body: {
            patient,
            documents: getPatientDocs(patientId).map((doc) => ({
                id: doc.id,
                sectionTitle: doc.sectionTitle,
                filePath: doc.filePath,
                rawText: doc.rawText
            }))
        }
    };
}

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    response.end(JSON.stringify(payload));
}

function collectBody(request) {
    return new Promise((resolve, reject) => {
        let body = '';
        request.on('data', (chunk) => {
            body += chunk.toString('utf8');
        });
        request.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (error) {
                reject(new Error('invalid JSON body'));
            }
        });
        request.on('error', reject);
    });
}

const server = http.createServer(async (request, response) => {
    if (request.method === 'OPTIONS') {
        sendJson(response, 204, {});
        return;
    }

    try {
        const requestUrl = new URL(request.url, `http://${request.headers.host}`);

        if (request.method === 'POST' && requestUrl.pathname === '/api/ai/settings/validate') {
            const result = await validateModelConfig((await collectBody(request)).modelConfig || {}).then((_) => ({
                status: 200,
                body: { ok: true }
            })).catch((error) => ({
                status: 400,
                body: { ok: false, error: error.message }
            }));
            sendJson(response, result.status, result.body);
            return;
        }

        if (request.method === 'POST' && requestUrl.pathname === '/api/ai/retrieve') {
            const result = runRetrieve(await collectBody(request));
            sendJson(response, result.status, result.body);
            return;
        }

        if (request.method === 'POST' && requestUrl.pathname === '/api/ai/summarize') {
            const result = await runSummarize(await collectBody(request));
            sendJson(response, result.status, result.body);
            return;
        }

        if (request.method === 'POST' && requestUrl.pathname === '/api/ai/query') {
            const result = await runLegacyQuery(await collectBody(request));
            sendJson(response, result.status, result.body);
            return;
        }

        if (request.method === 'GET' && requestUrl.pathname.startsWith('/api/ai/context/')) {
            const patientId = decodeURIComponent(requestUrl.pathname.replace('/api/ai/context/', ''));
            const result = getPatientContext(patientId);
            sendJson(response, result.status, result.body);
            return;
        }

        sendJson(response, 404, { error: 'not found' });
    } catch (error) {
        sendJson(response, 500, { error: error.message || 'internal error' });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`AI proxy listening on http://${HOST}:${PORT}`);
    console.log(`Loaded ${corpus.length} local evidence documents for ${patientMap.totalPatients} patients.`);
});
