// 模拟患者数据
const mockPatients = [
    {
        id: "1029384756",
        name: "张晓华",
        age: 68,
        gender: "男",
        disease: "前列腺癌",
        stage: "mCRPC (转移性去势抵抗)",
        riskLevel: "high",
        riskText: "高风险",
        lastUpdate: "2023-10-24 14:30",
        matchReason: "mCRPC阶段，上月处方包含Enzalutamide，PSA水平近期波动（+15%）。",
        doctor: "陈建国教授团队",
        treatment: "恩扎卢胺 160mg/d + 地舒单抗 120mg Q4W",
        summary: "患者目前处于 mCRPC 稳定治疗期，但近期 PSA 出现异常波动（上升35%），可能存在二线耐药风险。",
        keyProblems: [
            { name: "生化进展 (PSA上升)", level: "中等", impact: "提示一线治疗药物可能出现耐药萌芽" },
            { name: "骨转移灶进展 (L3椎体)", level: "高风险", impact: "骨折风险、脊髓压迫风险、疼痛加剧" },
            { name: "代谢综合征风险", level: "低风险", impact: "ADT治疗相关心血管风险监测" }
        ],
        psaData: [
            { date: "05-24", value: 1.2 },
            { date: "06-24", value: 1.0 },
            { date: "07-24", value: 0.8 },
            { date: "08-24", value: 1.1 },
            { date: "09-24", value: 1.8 },
            { date: "10-24", value: 2.6 }
        ]
    },
    {
        id: "1029384789",
        name: "王志国",
        age: 72,
        gender: "男",
        disease: "前列腺癌",
        stage: "IV期",
        riskLevel: "medium",
        riskText: "中风险",
        lastUpdate: "2023-10-23 09:15",
        matchReason: "上月开始使用恩扎卢胺替代内分泌治疗，影像学提示骨盆多发病变。",
        doctor: "陈建国教授团队",
        treatment: "恩扎卢胺 160mg/d",
        summary: "患者主诉骨痛加剧（VAS 7分），影像学检查提示骨盆多发病变。",
        keyProblems: [
            { name: "骨痛加剧", level: "中等", impact: "影响生活质量，需镇痛干预" }
        ]
    },
    {
        id: "1029384990",
        name: "李大明",
        age: 65,
        gender: "男",
        disease: "前列腺癌",
        stage: "CRPC",
        riskLevel: "high",
        riskText: "高风险",
        lastUpdate: "2023-10-22 16:45",
        matchReason: "骨扫描异常且恩扎卢胺服药依从性下降，检测到危急值报警。",
        doctor: "陈建国教授团队",
        treatment: "恩扎卢胺 160mg/d",
        summary: "骨扫描异常且恩扎卢胺服药依从性下降，检测到危急值报警。",
        keyProblems: [
            { name: "依从性下降", level: "高风险", impact: "影响治疗效果，可能导致耐药" }
        ]
    },
    {
        id: "1029384112",
        name: "赵立新",
        age: 70,
        gender: "男",
        disease: "前列腺癌",
        stage: "术后",
        riskLevel: "low",
        riskText: "低风险",
        lastUpdate: "2023-10-21 11:20",
        matchReason: "前列腺癌术后复发，正在评估恩扎卢胺治疗耐受性。",
        doctor: "陈建国教授团队",
        treatment: "恩扎卢胺 160mg/d",
        summary: "前列腺癌术后复发，正在评估恩扎卢胺治疗耐受性。",
        keyProblems: []
    }
];

// 风险任务数据
const mockRiskTasks = [
    {
        id: 1,
        patientName: "张*华",
        title: "PSA复查任务",
        description: "下达 PSA 复查任务",
        riskLevel: "高危风险",
        source: "系统识别",
        status: "待确认",
        createTime: "09:15",
        patientId: "1029384756"
    },
    {
        id: 2,
        patientName: "赵*强",
        title: "用药提醒",
        description: "恩扎卢胺早晨服药提醒",
        riskLevel: "低风险",
        source: "规则触发",
        status: "已发送",
        createTime: "08:45",
        patientId: "1029384112"
    },
    {
        id: 3,
        patientName: "王*平",
        title: "纠正治疗方案建议",
        description: "基于最新血钙数值调整补钙剂量建议",
        riskLevel: "中风险",
        source: "医生口述",
        status: "待审核",
        createTime: "昨天",
        patientId: "1029384789"
    }
];

// 规则调整记录
const mockRuleChanges = [
    {
        id: 1,
        title: "张主任更新了"恩扎卢胺耐药性判定"阈值",
        time: "15分钟前",
        source: "临床路径库"
    },
    {
        id: 2,
        title: "同步 CSCO 2024 前列腺癌诊疗指南 (V2)",
        time: "3小时前",
        source: "系统自动同步"
    }
];

// 质控动作日志
const mockQualityLogs = [
    {
        id: 1,
        title: "已完成 240 份出院病历自动质控核查",
        time: "20分钟前",
        accuracy: "准确率 98.5%"
    },
    {
        id: 2,
        title: "拦截一项不合规处方（地舒单抗用量异常）",
        time: "1小时前",
        source: "实时质控模块"
    }
];

// 智能体摘要
const mockAISummary = {
    totalPatients: 1240,
    trends: [
        {
            type: "耐药集群",
            description: "发现 4 名 Metastatic CRPC 患者出现相似的 PSA 动力学异常，建议批量审核治疗规则。"
        },
        {
            type: "随访效率",
            description: "本周线上随访反馈率提升 12%，恩扎卢胺组合规性表现最优。"
        }
    ]
};

// 导出数据（供其他文件使用）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        mockPatients,
        mockRiskTasks,
        mockRuleChanges,
        mockQualityLogs,
        mockAISummary
    };
}
