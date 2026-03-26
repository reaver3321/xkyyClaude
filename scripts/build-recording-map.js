const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const RECORDINGS_DIR = path.join(ROOT_DIR, 'recordings_20260323');
const OUTPUT_JSON = path.join(ROOT_DIR, 'data', 'patient-recording-map.json');
const OUTPUT_JS = path.join(ROOT_DIR, 'data', 'patient-recording-map.js');

function readDirSorted(dirPath) {
    return fs.readdirSync(dirPath, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function toWebUrl(absPath) {
    const relativePath = path.relative(ROOT_DIR, absPath);
    const encodedPath = relativePath
        .split(path.sep)
        .map(segment => encodeURIComponent(segment))
        .join('/');

    return `/${encodedPath}`;
}

function parsePatientId(baseName) {
    const match = baseName.match(/^(\d+)/);
    return match ? match[1] : baseName;
}

function stripMarkdown(text) {
    return text
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/`(.*?)`/g, '$1')
        .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeText(text) {
    return text.replace(/\r\n/g, '\n');
}

function parseSectionItems(sectionText) {
    const lines = sectionText.split('\n');
    const paragraphs = [];
    const items = [];
    let currentItem = null;

    for (const rawLine of lines) {
        const line = rawLine.replace(/\t/g, '    ').trimEnd();
        const trimmed = line.trim();

        if (!trimmed || /^\[[^\]]+\]$/.test(trimmed)) {
            continue;
        }

        const bulletMatch = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
            if (currentItem) {
                items.push(stripMarkdown(currentItem));
            }
            currentItem = bulletMatch[1].trim();
            continue;
        }

        if (currentItem) {
            currentItem += ` ${trimmed}`;
        } else {
            paragraphs.push(stripMarkdown(trimmed));
        }
    }

    if (currentItem) {
        items.push(stripMarkdown(currentItem));
    }

    return {
        paragraphs,
        items,
        text: [...paragraphs, ...items].join(' ')
    };
}

function parseMarkdownSections(markdown) {
    const normalized = normalizeText(markdown);
    const lines = normalized.split('\n');
    const titleLine = lines.find(line => line.trim().startsWith('# ')) || '';
    const title = titleLine.replace(/^#\s+/, '').trim();
    const headingMatches = [...normalized.matchAll(/^##\s+(.+)$/gm)];
    const prefaceStart = titleLine ? normalized.indexOf(titleLine) + titleLine.length : 0;
    const firstHeadingIndex = headingMatches.length > 0 ? headingMatches[0].index : normalized.length;
    const preface = normalized.slice(prefaceStart, firstHeadingIndex).trim();
    const sections = {};

    for (let index = 0; index < headingMatches.length; index += 1) {
        const current = headingMatches[index];
        const next = headingMatches[index + 1];
        const heading = current[1].trim();
        const start = current.index + current[0].length;
        const end = next ? next.index : normalized.length;
        const content = normalized.slice(start, end).trim();
        sections[heading] = parseSectionItems(content);
    }

    return {
        title,
        preface: parseSectionItems(preface),
        sections
    };
}

function pickSection(sections, prefix) {
    const key = Object.keys(sections).find(name => name.startsWith(prefix));
    return key ? sections[key] : { paragraphs: [], items: [], text: '' };
}

function isSummaryCandidate(text) {
    if (!text) {
        return false;
    }

    return !/^未(?:提及|明确提及)/.test(text.trim());
}

function cleanSummaryText(text) {
    return text.trim().replace(/[；。]+$/g, '');
}

function buildSummary(chiefComplaint, treatment, conclusion, plan) {
    const summaryParts = [];

    for (const section of [chiefComplaint, treatment, conclusion, plan]) {
        if (!section) {
            continue;
        }

        const candidates = section.items.length > 0 ? section.items : section.paragraphs;
        for (const candidate of candidates) {
            if (isSummaryCandidate(candidate) && summaryParts.length < 3) {
                summaryParts.push(cleanSummaryText(candidate));
            }
        }
    }

    return summaryParts.length > 0 ? `${summaryParts.join('；')}。` : '暂无结构化摘要。';
}

function inferDoctorName(groupName, parsedTitle) {
    const titleParts = parsedTitle.split('|').map(part => part.trim()).filter(Boolean);
    if (titleParts.length > 0) {
        return titleParts[0];
    }

    const match = groupName.match(/^(.*?)(?:的|$)/);
    return match ? match[1] : groupName;
}

function inferVisitType(groupName, parsedTitle, preface) {
    const titleParts = parsedTitle.split('|').map(part => part.trim()).filter(Boolean);
    if (titleParts.length > 1) {
        return titleParts[1];
    }

    const prefaceText = preface.text || '';
    if (prefaceText.includes('查房')) {
        return '查房';
    }
    if (prefaceText.includes('门诊')) {
        return '门诊';
    }
    if (groupName.includes('查房')) {
        return '查房';
    }
    if (groupName.includes('门诊')) {
        return '门诊';
    }

    return '未标注';
}

function parseRecord(groupName, mdPath, wavPath) {
    const markdown = fs.readFileSync(mdPath, 'utf8');
    const parsed = parseMarkdownSections(markdown);
    const baseName = path.basename(mdPath, '.md');
    const patientId = parsePatientId(baseName);
    const label = baseName.slice(patientId.length).replace(/^_+/, '') || patientId;
    const titleParts = parsed.title.split('|').map(part => part.trim()).filter(Boolean);
    const chiefComplaint = pickSection(parsed.sections, '2.');
    const history = pickSection(parsed.sections, '3.');
    const findings = pickSection(parsed.sections, '4.');
    const treatment = pickSection(parsed.sections, '5.');
    const conclusion = pickSection(parsed.sections, '6.');
    const plan = pickSection(parsed.sections, '7.');
    const todo = pickSection(parsed.sections, '8.');
    const risks = pickSection(parsed.sections, '9.');
    const missingInfo = pickSection(parsed.sections, '10.');
    const evidence = Object.keys(parsed.sections)
        .find(name => name.includes('关键原文证据'));
    const evidenceSection = evidence ? parsed.sections[evidence] : { items: [], paragraphs: [], text: '' };
    const mdStats = fs.statSync(mdPath);
    const wavStats = fs.statSync(wavPath);

    return {
        patientId,
        caseKey: `${groupName}/${baseName}`,
        baseName,
        label,
        sourceGroup: groupName,
        doctorName: inferDoctorName(groupName, parsed.title),
        visitType: inferVisitType(groupName, parsed.title, parsed.preface),
        recordedAt: titleParts[2] || '',
        summary: buildSummary(chiefComplaint, treatment, conclusion, plan),
        scene: parsed.preface.text,
        chiefComplaint: chiefComplaint.items,
        history: history.items,
        findings: findings.items,
        treatment: treatment.items,
        conclusion: conclusion.items,
        plan: plan.items,
        todo: todo.items,
        risks: risks.items,
        missingInfo: missingInfo.items,
        evidence: evidenceSection.items,
        mdUrl: toWebUrl(mdPath),
        wavUrl: toWebUrl(wavPath),
        mdPathRelative: path.relative(ROOT_DIR, mdPath).split(path.sep).join('/'),
        wavPathRelative: path.relative(ROOT_DIR, wavPath).split(path.sep).join('/'),
        mdFileName: path.basename(mdPath),
        wavFileName: path.basename(wavPath),
        mdUpdatedAt: mdStats.mtime.toISOString(),
        wavSize: wavStats.size
    };
}

function buildRecordMap() {
    const recordsById = {};
    const orderedIds = [];

    for (const dirent of readDirSorted(RECORDINGS_DIR)) {
        if (!dirent.isDirectory()) {
            continue;
        }

        const groupName = dirent.name;
        const groupDir = path.join(RECORDINGS_DIR, groupName);
        const fileMap = new Map();

        for (const file of readDirSorted(groupDir)) {
            if (!file.isFile()) {
                continue;
            }

            const ext = path.extname(file.name).toLowerCase();
            if (ext !== '.md' && ext !== '.wav') {
                continue;
            }

            const baseName = path.basename(file.name, ext);
            if (!fileMap.has(baseName)) {
                fileMap.set(baseName, {});
            }

            fileMap.get(baseName)[ext] = path.join(groupDir, file.name);
        }

        for (const [baseName, pair] of fileMap.entries()) {
            if (!pair['.md'] || !pair['.wav']) {
                continue;
            }

            const record = parseRecord(groupName, pair['.md'], pair['.wav']);
            recordsById[record.patientId] = record;
            orderedIds.push(record.patientId);
        }
    }

    orderedIds.sort((left, right) => Number(left) - Number(right));

    return {
        generatedAt: new Date().toISOString(),
        sourceRoot: 'recordings_20260323',
        totalPatients: orderedIds.length,
        orderedIds,
        recordsById
    };
}

function writeOutputs(recordMap) {
    fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
    fs.writeFileSync(OUTPUT_JSON, JSON.stringify(recordMap, null, 2), 'utf8');

    const jsPayload = `window.patientRecordingMap = ${JSON.stringify(recordMap, null, 2)};\n`;
    fs.writeFileSync(OUTPUT_JS, jsPayload, 'utf8');
}

function main() {
    if (!fs.existsSync(RECORDINGS_DIR)) {
        throw new Error(`recordings directory not found: ${RECORDINGS_DIR}`);
    }

    const recordMap = buildRecordMap();
    writeOutputs(recordMap);

    console.log(`Generated mapping for ${recordMap.totalPatients} patients.`);
    console.log(`JSON: ${OUTPUT_JSON}`);
    console.log(`JS:   ${OUTPUT_JS}`);
}

main();
