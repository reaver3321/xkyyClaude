/**
 * 患者数据批量生成工具
 *
 * 使用说明：
 * 1. 将患者录音文件和分析文档按照以下目录结构放置：
 *    data/patients/PX001/recording.wav
 *    data/patients/PX001/analysis.md
 *    data/patients/PX002/recording.wav
 *    data/patients/PX002/analysis.md
 *    ...
 *
 * 2. 在浏览器控制台运行此脚本，或者在Node.js环境中运行
 *
 * 3. 脚本会自动扫描 data/patients 目录，生成患者数据元数据
 */

// 在浏览器环境中运行
function generatePatientMetadata() {
    const fs = require('fs');
    const path = require('path');

    const patientsDir = './data/patients';
    const outputFile = './data/patients-metadata.json';

    // 读取患者目录
    const patientFolders = fs.readdirSync(patientsDir)
        .filter(item => {
            const itemPath = path.join(patientsDir, item);
            return fs.statSync(itemPath).isDirectory() && item.startsWith('PX');
        })
        .sort();

    const patientsData = patientFolders.map(folder => {
        const patientPath = path.join(patientsDir, folder);
        const files = fs.readdirSync(patientPath);

        // 检查是否有录音和分析文档
        const hasRecording = files.includes('recording.wav');
        const hasAnalysis = files.includes('analysis.md');

        // 读取分析文档获取基本信息
        let patientInfo = {
            id: folder,
            name: '未知',
            age: 0,
            gender: '未知',
            disease: '未知',
            stage: '未知'
        };

        if (hasAnalysis) {
            const analysisPath = path.join(patientPath, 'analysis.md');
            const analysisContent = fs.readFileSync(analysisPath, 'utf-8');

            // 简单解析Markdown文件提取信息（你可以根据实际格式调整）
            const nameMatch = analysisContent.match(/姓名[：:]\s*([^\n]+)/);
            const ageMatch = analysisContent.match(/年龄[：:]\s*(\d+)/);
            const genderMatch = analysisContent.match(/性别[：:]\s*([^\n]+)/);
            const diseaseMatch = analysisContent.match(/诊断[：:]\s*([^\n]+)/);

            if (nameMatch) patientInfo.name = nameMatch[1].trim();
            if (ageMatch) patientInfo.age = parseInt(ageMatch[1]);
            if (genderMatch) patientInfo.gender = genderMatch[1].trim();
            if (diseaseMatch) patientInfo.disease = diseaseMatch[1].trim();
        }

        return {
            ...patientInfo,
            hasRecording: hasRecording,
            recordingPath: hasRecording ? `data/patients/${folder}/recording.wav` : null,
            hasAnalysis: hasAnalysis,
            analysisPath: hasAnalysis ? `data/patients/${folder}/analysis.md` : null,
            folder: folder
        };
    });

    // 保存到JSON文件
    fs.writeFileSync(outputFile, JSON.stringify(patientsData, null, 2), 'utf-8');
    console.log(`✅ 已生成 ${patientsData.length} 个患者的元数据`);
    console.log(`📁 输出文件: ${outputFile}`);
    console.log(`\n统计信息:`);
    console.log(`  - 有录音: ${patientsData.filter(p => p.hasRecording).length} 个`);
    console.log(`  - 有分析: ${patientsData.filter(p => p.hasAnalysis).length} 个`);

    return patientsData;
}

// 如果在Node.js环境中运行
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { generatePatientMetadata };
}

// 浏览器控制台使用示例
console.log(`
📋 患者数据批量生成工具

使用方法：
1. 将患者资料按照目录结构放置在 data/patients/ 目录下
2. 在浏览器控制台运行：generatePatientMetadata()
3. 生成的元数据会保存到 data/patients-metadata.json

目录结构示例：
data/patients/
├── PX001/
│   ├── recording.wav
│   └── analysis.md
├── PX002/
│   ├── recording.wav
│   └── analysis.md
└── ...
`);
