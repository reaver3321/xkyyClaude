const fs = require('fs');
const path = require('path');
const COS = require('cos-nodejs-sdk-v5');
const {
    buildCosPublicUrl,
    injectAudioMetaIntoMarkdown,
    inspectAudioFile,
    makeAudioFileId,
    normalizeRelativePath,
    parseAudioMetaFromMarkdown
} = require('./recording-audio-meta');

const ROOT_DIR = path.resolve(__dirname, '..');
const RECORDINGS_DIR = path.join(ROOT_DIR, 'recordings_20260323');

function readDirSorted(dirPath) {
    return fs.readdirSync(dirPath, { withFileTypes: true })
        .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
}

function parseArgs(argv) {
    const values = new Set(argv);
    return {
        dryRun: values.has('--dry-run'),
        force: values.has('--force'),
        continueOnError: values.has('--continue-on-error')
    };
}

function createCosClient(secretId, secretKey) {
    return new COS({
        SecretId: secretId,
        SecretKey: secretKey
    });
}

function toBucketList(data) {
    if (!data) {
        return [];
    }

    if (Array.isArray(data.Buckets)) {
        return data.Buckets;
    }

    if (data.Buckets && Array.isArray(data.Buckets.Bucket)) {
        return data.Buckets.Bucket;
    }

    if (Array.isArray(data.Bucket)) {
        return data.Bucket;
    }

    return [];
}

function discoverBucketRegion(cos, bucket) {
    return new Promise((resolve, reject) => {
        cos.getService((error, data) => {
            if (error) {
                reject(error);
                return;
            }

            const match = toBucketList(data).find(item => {
                const bucketName = item.Bucket || item.Name || item.bucket || '';
                return bucketName === bucket;
            });

            if (!match) {
                reject(new Error(`bucket not found in getService response: ${bucket}`));
                return;
            }

            resolve(match.Region || match.Location || match.region || match.location || '');
        });
    });
}

function getRequiredEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`missing required env var: ${name}`);
    }
    return value;
}

function collectPairs() {
    const pairs = [];

    for (const groupDirent of readDirSorted(RECORDINGS_DIR)) {
        if (!groupDirent.isDirectory()) {
            continue;
        }

        const groupDir = path.join(RECORDINGS_DIR, groupDirent.name);
        const fileMap = new Map();

        for (const fileDirent of readDirSorted(groupDir)) {
            if (!fileDirent.isFile()) {
                continue;
            }

            const extension = path.extname(fileDirent.name).toLowerCase();
            if (extension !== '.md' && extension !== '.wav') {
                continue;
            }

            const baseName = path.basename(fileDirent.name, extension);
            if (!fileMap.has(baseName)) {
                fileMap.set(baseName, {});
            }

            fileMap.get(baseName)[extension] = path.join(groupDir, fileDirent.name);
        }

        for (const [baseName, pair] of fileMap.entries()) {
            if (!pair['.md'] || !pair['.wav']) {
                throw new Error(`missing md/wav pair for ${groupDirent.name}/${baseName}`);
            }

            pairs.push({
                baseName,
                groupName: groupDirent.name,
                mdPath: pair['.md'],
                wavPath: pair['.wav'],
                cosKey: normalizeRelativePath(path.relative(ROOT_DIR, pair['.wav']))
            });
        }
    }

    return pairs;
}

function uploadObject(cos, options) {
    return new Promise((resolve, reject) => {
        cos.sliceUploadFile({
            Bucket: options.bucket,
            Region: options.region,
            Key: options.cosKey,
            FilePath: options.filePath,
            ACL: 'public-read',
            ContentType: 'audio/wav'
        }, (error, data) => {
            if (error) {
                reject(error);
                return;
            }

            resolve(data || {});
        });
    });
}

function buildAudioMeta(bucket, region, cosKey, etag, uploadedAt) {
    return {
        storage: 'cos',
        bucket,
        region,
        cosKey,
        fileId: makeAudioFileId(bucket, cosKey),
        etag: etag || '',
        uploadedAt
    };
}

async function processPair(cos, options, pair) {
    const markdown = fs.readFileSync(pair.mdPath, 'utf8');
    const { audioMeta } = parseAudioMetaFromMarkdown(markdown);
    const normalizedAudioMeta = audioMeta ? {
        ...audioMeta,
        fileId: audioMeta.fileId || makeAudioFileId(audioMeta.bucket, audioMeta.cosKey)
    } : null;
    const isSameTarget = normalizedAudioMeta
        && normalizedAudioMeta.storage === 'cos'
        && normalizedAudioMeta.bucket === options.bucket
        && normalizedAudioMeta.region === options.region
        && normalizedAudioMeta.cosKey === pair.cosKey;

    if (isSameTarget && !options.force) {
        if (!options.dryRun && JSON.stringify(audioMeta) !== JSON.stringify(normalizedAudioMeta)) {
            const nextMarkdown = injectAudioMetaIntoMarkdown(markdown, normalizedAudioMeta);
            fs.writeFileSync(pair.mdPath, nextMarkdown, 'utf8');
        }

        return {
            ...pair,
            publicUrl: buildCosPublicUrl(normalizedAudioMeta),
            skipped: true
        };
    }

    const audioInspection = inspectAudioFile(pair.wavPath);
    if (!audioInspection.playable) {
        throw new Error(`${pair.cosKey}: ${audioInspection.issueMessage}`);
    }

    if (options.dryRun) {
        return {
            ...pair,
            publicUrl: buildCosPublicUrl({
                bucket: options.bucket,
                region: options.region,
                cosKey: pair.cosKey,
                fileId: makeAudioFileId(options.bucket, pair.cosKey)
            }),
            skipped: false,
            dryRun: true
        };
    }

    const uploadResult = await uploadObject(cos, {
        bucket: options.bucket,
        region: options.region,
        cosKey: pair.cosKey,
        filePath: pair.wavPath
    });

    const uploadedAt = new Date().toISOString();
    const nextAudioMeta = buildAudioMeta(
        options.bucket,
        options.region,
        pair.cosKey,
        uploadResult.ETag || uploadResult.etag || '',
        uploadedAt
    );
    const nextMarkdown = injectAudioMetaIntoMarkdown(markdown, nextAudioMeta);
    fs.writeFileSync(pair.mdPath, nextMarkdown, 'utf8');

    return {
        ...pair,
        publicUrl: buildCosPublicUrl(nextAudioMeta),
        skipped: false
    };
}

async function main() {
    if (!fs.existsSync(RECORDINGS_DIR)) {
        throw new Error(`recordings directory not found: ${RECORDINGS_DIR}`);
    }

    const args = parseArgs(process.argv.slice(2));
    const secretId = getRequiredEnv('COS_SECRET_ID');
    const secretKey = getRequiredEnv('COS_SECRET_KEY');
    const bucket = getRequiredEnv('COS_BUCKET');
    const cos = createCosClient(secretId, secretKey);
    const region = process.env.COS_REGION || await discoverBucketRegion(cos, bucket);

    if (!region) {
        throw new Error(`unable to resolve region for bucket: ${bucket}`);
    }

    const pairs = collectPairs();
    const totalBytes = pairs.reduce((sum, pair) => sum + fs.statSync(pair.wavPath).size, 0);
    const options = {
        bucket,
        region,
        dryRun: args.dryRun,
        force: args.force
    };

    console.log(`Bucket: ${bucket}`);
    console.log(`Region: ${region}`);
    console.log(`Pairs: ${pairs.length}`);
    console.log(`Total size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);

    let plannedCount = 0;
    let uploadedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const pair of pairs) {
        try {
            const result = await processPair(cos, options, pair);
            const marker = result.skipped ? 'SKIP ' : (args.dryRun ? 'DRY  ' : 'UPLD ');
            console.log(`${marker}${result.cosKey}`);

            if (result.skipped) {
                skippedCount += 1;
            } else if (args.dryRun) {
                plannedCount += 1;
            } else {
                uploadedCount += 1;
            }
        } catch (error) {
            failedCount += 1;
            console.log(`FAIL ${pair.cosKey}`);
            console.error(error.message || error);
            if (!args.continueOnError) {
                throw error;
            }
        }
    }

    if (args.dryRun) {
        console.log(`Planned: ${plannedCount}`);
    } else {
        console.log(`Uploaded: ${uploadedCount}`);
    }
    console.log(`Skipped: ${skippedCount}`);
    console.log(`Failed: ${failedCount}`);
    console.log(`Mode: ${args.dryRun ? 'dry-run' : 'live'}`);
}

main().catch(error => {
    console.error(error.message || error);
    process.exitCode = 1;
});
