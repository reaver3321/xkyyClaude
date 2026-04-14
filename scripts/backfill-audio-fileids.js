const fs = require('fs');
const path = require('path');
const {
    injectAudioMetaIntoMarkdown,
    makeAudioFileId,
    parseAudioMetaFromMarkdown
} = require('./recording-audio-meta');

const ROOT_DIR = path.resolve(__dirname, '..');
const RECORDINGS_DIR = path.join(ROOT_DIR, 'recordings_20260323');

function readDirSorted(dirPath) {
    return fs.readdirSync(dirPath, { withFileTypes: true })
        .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
}

function collectMarkdownFiles() {
    const markdownFiles = [];

    for (const groupDirent of readDirSorted(RECORDINGS_DIR)) {
        if (!groupDirent.isDirectory()) {
            continue;
        }

        const groupDir = path.join(RECORDINGS_DIR, groupDirent.name);
        for (const fileDirent of readDirSorted(groupDir)) {
            if (!fileDirent.isFile() || path.extname(fileDirent.name).toLowerCase() !== '.md') {
                continue;
            }

            markdownFiles.push(path.join(groupDir, fileDirent.name));
        }
    }

    return markdownFiles;
}

function backfillFileId(mdPath) {
    const originalMarkdown = fs.readFileSync(mdPath, 'utf8');
    const { audioMeta, markdown } = parseAudioMetaFromMarkdown(originalMarkdown);

    if (!audioMeta || audioMeta.storage !== 'cos' || !audioMeta.bucket || !audioMeta.cosKey) {
        return {
            mdPath,
            updated: false,
            reason: 'missing-cos-meta'
        };
    }

    const nextAudioMeta = {
        ...audioMeta,
        fileId: audioMeta.fileId || makeAudioFileId(audioMeta.bucket, audioMeta.cosKey)
    };

    if (!nextAudioMeta.fileId || nextAudioMeta.fileId === audioMeta.fileId) {
        return {
            mdPath,
            updated: false,
            reason: 'already-has-fileid'
        };
    }

    const nextMarkdown = injectAudioMetaIntoMarkdown(markdown, nextAudioMeta);
    fs.writeFileSync(mdPath, nextMarkdown, 'utf8');

    return {
        mdPath,
        updated: true,
        fileId: nextAudioMeta.fileId
    };
}

function main() {
    if (!fs.existsSync(RECORDINGS_DIR)) {
        throw new Error(`recordings directory not found: ${RECORDINGS_DIR}`);
    }

    const markdownFiles = collectMarkdownFiles();
    let updatedCount = 0;
    let skippedCount = 0;

    for (const mdPath of markdownFiles) {
        const result = backfillFileId(mdPath);
        if (result.updated) {
            updatedCount += 1;
            console.log(`UPDT ${path.relative(ROOT_DIR, mdPath)}`);
        } else {
            skippedCount += 1;
            console.log(`SKIP ${path.relative(ROOT_DIR, mdPath)} (${result.reason})`);
        }
    }

    console.log(`Updated: ${updatedCount}`);
    console.log(`Skipped: ${skippedCount}`);
}

main();
