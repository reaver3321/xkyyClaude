# 患者资料管理系统 - 使用指南

## 📋 目录结构

```
data/patients/
├── README.md                    # 本使用指南
├── PX001/                       # 患者资料目录（按患者ID命名）
│   ├── analysis.md              # 患者分析文档（Markdown格式）
│   ├── recording.wav            # 医患对话录音
│   └── README.md                # 该患者的说明文件
├── PX002/
│   ├── recording.wav
│   └── analysis.md
└── ...
```

## 🎯 功能特性

### 1. 患者查询页面
- 在患者列表中，有录音的患者会显示 🎤 图标
- 有分析文档的患者会显示 📄 图标
- 点击"前次摘要"按钮可以查看患者详细信息，包括：
  - 音频播放器（支持播放医患对话录音）
  - Markdown渲染的分析报告

### 2. 患者摘要弹窗
- 自动加载患者的录音文件（如果存在）
- 自动渲染Markdown格式的分析文档
- 显示录音的元数据（日期、时长、类型）

## 📝 如何添加新患者资料

### 步骤1：创建患者目录
```bash
# 在 data/patients/ 目录下创建新的患者文件夹
mkdir data/patients/PX002
```

### 步骤2：准备分析文档（analysis.md）
在患者目录下创建 `analysis.md` 文件，格式如下：

```markdown
# 患者分析报告 - 患者姓名

## 基本信息概览

- **患者ID**: PX002
- **姓名**: 患者姓名
- **性别**: 男/女
- **年龄**: XX岁
- **诊断**: 疾病名称

## 病情分析

### 当前状态
患者目前的状态描述...

### 近期风险预警
1. 风险点1
2. 风险点2

### 治疗建议
- 短期措施
- 长期规划

## 预后评估
- 评估内容...

---
*报告生成时间: YYYY-MM-DD*
*主治医生: XXX团队*
```

### 步骤3：添加录音文件
将患者的 `.wav` 录音文件放到患者目录，并命名为 `recording.wav`

**注意事项：**
- 建议文件大小控制在 10MB 以内
- 确保文件格式为 `.wav`
- 如果文件较大，考虑压缩为 `.mp3` 格式

### 步骤4：更新数据元数据
在 `data/mock-data.js` 中添加或更新患者信息：

```javascript
{
    id: "PX002",
    name: "患者姓名",
    age: XX,
    gender: "男/女",
    disease: "疾病名称",
    stage: "疾病阶段",
    riskLevel: "high/medium/low",
    riskText: "高/中/低风险",
    lastUpdate: "YYYY-MM-DD HH:MM",
    matchReason: "匹配原因描述",
    doctor: "主治医生团队",
    treatment: "治疗方案",
    summary: "患者摘要",
    // 录音和分析文档字段
    hasRecording: true,
    recordingPath: "data/patients/PX002/recording.wav",
    recordingDate: "YYYY-MM-DD",
    recordingDuration: "X分X秒",
    recordingType: "医患对话",
    hasAnalysis: true,
    analysisPath: "data/patients/PX002/analysis.md",
    analysisDate: "YYYY-MM-DD",
    keyProblems: [...],
    psaData: [...]
}
```

### 步骤5：在页面中显示患者
在相应的页面（如 `patient-query.html`）中添加患者行：

```html
<tr class="hover:bg-blue-50/20 transition-colors group">
    <td class="px-6 py-5">
        <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">姓</div>
            <div class="flex flex-col">
                <span class="font-bold text-slate-900 group-hover:text-primary transition-colors">患者姓名</span>
                <!-- 录音和文档图标 -->
                <div class="flex items-center gap-1.5 mt-0.5">
                    <span class="material-symbols-outlined text-blue-600 text-[14px]" title="有录音">mic</span>
                    <span class="material-symbols-outlined text-green-600 text-[14px]" title="有分析文档">description</span>
                </div>
            </div>
        </div>
    </td>
    <!-- 其他列... -->
    <td class="px-6 py-5 text-right">
        <div class="flex items-center justify-end gap-2">
            <button class="text-primary hover:underline font-bold text-sm px-3 py-1.5 hover:bg-blue-50 rounded-lg transition-colors"
                onclick="event.stopPropagation(); openPatientModalWithMedia('患者姓名', {
                    id: 'PX002',
                    name: '患者姓名',
                    hasRecording: true,
                    recordingPath: 'data/patients/PX002/recording.wav',
                    recordingDate: 'YYYY-MM-DD',
                    recordingDuration: 'X分X秒',
                    recordingType: '医患对话',
                    hasAnalysis: true,
                    analysisPath: 'data/patients/PX002/analysis.md'
                })">
                前次摘要
            </button>
            <button class="text-primary hover:underline font-bold text-sm px-3 py-1.5 hover:bg-blue-50 rounded-lg transition-colors"
                onclick="event.stopPropagation(); goToPatientProfile('患者姓名')">
                完整档案
            </button>
        </div>
    </td>
</tr>
```

## 🔧 自动化工具

### 批量生成患者元数据
使用 `scripts/generate-patient-data.js` 脚本可以自动扫描患者目录并生成元数据：

```javascript
// 在浏览器控制台或Node.js环境中运行
generatePatientMetadata()
```

该脚本会：
1. 扫描 `data/patients/` 目录
2. 读取每个患者的 `analysis.md` 文件
3. 自动提取患者基本信息
4. 生成 `data/patients-metadata.json` 文件

## 💡 最佳实践

### 1. 文件命名规范
- 患者目录：`PX001`, `PX002`, `PX003` ...（按顺序编号）
- 分析文档：统一命名为 `analysis.md`
- 录音文件：统一命名为 `recording.wav`

### 2. Markdown格式建议
- 使用标准的Markdown语法
- 添加适当的标题层级（#, ##, ###）
- 使用列表、表格等结构化内容
- 避免过多复杂格式，确保渲染效果

### 3. 录音文件建议
- 控制文件大小（建议 < 10MB）
- 如果录音较长，考虑分段存储
- 确保音质清晰，便于回放

### 4. 数据一致性
- 患者ID在所有地方保持一致
- 文件路径使用相对路径
- 定期备份患者资料目录

## 🐛 常见问题

### Q: 录音无法播放？
A: 检查以下几点：
1. 文件路径是否正确
2. 文件格式是否为 .wav
3. 浏览器是否支持该音频格式
4. 文件大小是否过大

### Q: Markdown显示不正确？
A: 确保：
1. 使用标准Markdown语法
2. 文件编码为 UTF-8
3. 没有特殊字符或格式错误

### Q: 如何批量导入65个患者？
A: 可以：
1. 使用提供的脚本自动生成元数据
2. 编写简单的脚本批量创建目录结构
3. 使用文件批量重命名工具

## 📞 技术支持

如有问题，请查看：
- 项目README.md
- 代码注释
- 或联系开发团队

---
*最后更新：2024-03-25*
