const path = require('path');
const fs = require('fs');

const AUDIO_META_PATTERN = /^\s*<!--\s*AUDIO_META\s+({.*})\s*-->\s*\r?\n?/;

function normalizeRelativePath(relativePath) {
    return String(relativePath || '').split(path.sep).join('/');
}

function encodeCosKeyForUrl(cosKey) {
    return String(cosKey || '')
        .split('/')
        .filter(Boolean)
        .map(segment => encodeURIComponent(segment))
        .join('/');
}

function buildCosPublicUrl(meta) {
    if (!meta) {
        return '';
    }

    let bucket = meta.bucket || '';
    let cosKey = meta.cosKey || '';

    if ((!bucket || !cosKey) && meta.fileId) {
        const parsedFileId = parseAudioFileId(meta.fileId);
        bucket = bucket || parsedFileId.bucket;
        cosKey = cosKey || parsedFileId.cosKey;
    }

    if (!bucket || !meta.region || !cosKey) {
        return '';
    }

    return `https://${bucket}.cos.${meta.region}.myqcloud.com/${encodeCosKeyForUrl(cosKey)}`;
}

function makeAudioFileId(bucket, cosKey) {
    if (!bucket || !cosKey) {
        return '';
    }

    return `cos://${bucket}/${encodeCosKeyForUrl(cosKey)}`;
}

function parseAudioFileId(fileId) {
    const match = String(fileId || '').match(/^cos:\/\/([^/]+)\/(.+)$/);
    if (!match) {
        return {
            bucket: '',
            cosKey: ''
        };
    }

    const cosKey = match[2]
        .split('/')
        .filter(Boolean)
        .map(segment => decodeURIComponent(segment))
        .join('/');

    return {
        bucket: match[1],
        cosKey
    };
}

function inspectAudioFile(filePath) {
    if (!filePath || !fs.existsSync(filePath)) {
        return {
            playable: false,
            issueCode: 'missing-file',
            issueMessage: '音频源文件不存在，无法校验当前 COS 资源状态。'
        };
    }

    const sample = fs.readFileSync(filePath);
    const headerText = sample.subarray(0, Math.min(sample.length, 128)).toString('utf8');

    if (headerText.startsWith('version https://git-lfs.github.com/spec/v1')) {
        return {
            playable: false,
            issueCode: 'invalid-audio-source',
            issueMessage: '当前 COS 对应的源文件不是有效音频，需要用真实录音重新上传覆盖。'
        };
    }

    if (sample.length < 12) {
        return {
            playable: false,
            issueCode: 'invalid-wav-header',
            issueMessage: '音频文件头长度不足，无法识别为有效 WAV。'
        };
    }

    const riff = sample.subarray(0, 4).toString('ascii');
    const wave = sample.subarray(8, 12).toString('ascii');
    if (riff !== 'RIFF' || wave !== 'WAVE') {
        return {
            playable: false,
            issueCode: 'invalid-wav-header',
            issueMessage: '音频文件头不是有效的 RIFF/WAVE，当前 COS 对象不可播放。'
        };
    }

    return {
        playable: true,
        issueCode: '',
        issueMessage: ''
    };
}

function parseAudioMetaFromMarkdown(markdown) {
    const normalized = String(markdown || '').replace(/^\uFEFF/, '');
    const match = normalized.match(AUDIO_META_PATTERN);

    if (!match) {
        return {
            audioMeta: null,
            markdown: normalized
        };
    }

    try {
        return {
            audioMeta: JSON.parse(match[1]),
            markdown: normalized.slice(match[0].length)
        };
    } catch (error) {
        return {
            audioMeta: null,
            markdown: normalized
        };
    }
}

function serializeAudioMetaComment(audioMeta) {
    return `<!-- AUDIO_META ${JSON.stringify(audioMeta)} -->`;
}

function injectAudioMetaIntoMarkdown(markdown, audioMeta) {
    const normalized = String(markdown || '').replace(/^\uFEFF/, '');
    const serializedComment = `${serializeAudioMetaComment(audioMeta)}\n`;

    if (AUDIO_META_PATTERN.test(normalized)) {
        return normalized.replace(AUDIO_META_PATTERN, serializedComment);
    }

    return `${serializedComment}${normalized}`;
}

module.exports = {
    buildCosPublicUrl,
    encodeCosKeyForUrl,
    injectAudioMetaIntoMarkdown,
    inspectAudioFile,
    makeAudioFileId,
    normalizeRelativePath,
    parseAudioFileId,
    parseAudioMetaFromMarkdown
};
