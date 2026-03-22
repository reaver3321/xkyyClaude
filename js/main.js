// 主JavaScript文件 - 处理页面交互和弹窗功能

// 患者摘要弹窗HTML模板
const patientModalHTML = `
<div class="bg-white w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scale-in">
    <!-- Modal Header -->
    <header class="px-8 py-5 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
        <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-blue-600">assignment_ind</span>
            <h2 class="text-xl font-bold text-slate-900 headline-font">患者快速摘要页</h2>
        </div>
        <button onclick="closePatientModal()" class="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all">
            <span class="material-symbols-outlined">close</span>
        </button>
    </header>

    <!-- Scrollable Content -->
    <div class="flex-1 overflow-y-auto bg-slate-50/50">
        <div class="p-8 space-y-8">
            <!-- 1. 全景摘要区 -->
            <section class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div class="flex items-center gap-6">
                        <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-blue-800 flex items-center justify-center text-white text-3xl font-bold shadow-lg">
                            张
                        </div>
                        <div>
                            <div class="flex items-center gap-3 mb-2">
                                <h1 class="text-3xl font-bold text-slate-900 headline-font">张晓华</h1>
                                <span class="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold ring-1 ring-red-200">高风险</span>
                            </div>
                            <div class="flex flex-wrap items-center gap-y-2 gap-x-4 text-sm text-slate-500">
                                <span class="flex items-center gap-1"><span class="font-medium text-slate-700">ID:</span> 1029384756</span>
                                <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span>男 68岁</span>
                                <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span class="px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-medium">转移性去势抵抗性前列腺癌 (mCRPC)</span>
                                <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span class="text-slate-700 font-medium">当前阶段：IV期维持治疗</span>
                            </div>
                        </div>
                    </div>
                    <div class="flex gap-4 border-l border-slate-100 pl-6 hidden lg:flex">
                        <div class="text-right">
                            <p class="text-[10px] text-slate-400 font-bold uppercase mb-1">主治医师</p>
                            <p class="text-sm font-bold text-slate-800">陈建国 教授</p>
                        </div>
                        <div class="text-right">
                            <p class="text-[10px] text-slate-400 font-bold uppercase mb-1">最后更新</p>
                            <p class="text-sm font-bold text-slate-800">2023-10-24</p>
                        </div>
                    </div>
                </div>
            </section>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <!-- Left Column: Clinical Info -->
                <div class="lg:col-span-2 space-y-8">
                    <!-- 2. 本次摘要 -->
                    <section>
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-blue-600 text-xl">subject</span>
                            本次就诊摘要
                        </h3>
                        <div class="bg-blue-50/40 border border-blue-100 rounded-xl p-5">
                            <p class="text-[15px] text-slate-700 leading-relaxed">
                                患者今日诉腰骶部偶有钝痛，活动后稍有加重。PSA指标自4.2ng/mL升至5.1ng/mL，虽处于低位但增长趋势明显（Doubling Time缩短）。影像学提示L3椎体可疑新发转移灶。目前患者对恩扎卢胺耐受良好，未见明显乏力或胃肠道反应。
                            </p>
                        </div>
                    </section>

                    <!-- 3. 关键问题与风险 -->
                    <section>
                        <h3 class="flex items-center gap-2 text-slate-800 font-bold mb-4">
                            <span class="material-symbols-outlined text-red-500 text-xl">report_problem</span>
                            关键问题与风险
                        </h3>
                        <div class="overflow-hidden border border-slate-200 rounded-xl bg-white">
                            <table class="w-full text-left text-sm">
                                <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                                    <tr>
                                        <th class="px-5 py-3">问题名称</th>
                                        <th class="px-5 py-3">风险等级</th>
                                        <th class="px-5 py-3">潜在影响</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-slate-100">
                                    <tr>
                                        <td class="px-5 py-4 font-medium text-slate-800">生化进展 (PSA上升)</td>
                                        <td class="px-5 py-4"><span class="text-orange-600 font-bold">中等</span></td>
                                        <td class="px-5 py-4 text-slate-600">提示一线治疗药物可能出现耐药萌芽</td>
                                    </tr>
                                    <tr>
                                        <td class="px-5 py-4 font-medium text-slate-800">骨转移灶进展 (L3椎体)</td>
                                        <td class="px-5 py-4"><span class="text-red-600 font-bold">高风险</span></td>
                                        <td class="px-5 py-4 text-slate-600">骨折风险、脊髓压迫风险、疼痛加剧</td>
                                    </tr>
                                    <tr>
                                        <td class="px-5 py-4 font-medium text-slate-800">代谢综合征风险</td>
                                        <td class="px-5 py-4"><span class="text-slate-500 font-bold">低风险</span></td>
                                        <td class="px-5 py-4 text-slate-600">ADT治疗相关心血管风险监测</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <!-- 6. 关键数据 (PSA 趋势) -->
                    <section>
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="flex items-center gap-2 text-slate-800 font-bold">
                                <span class="material-symbols-outlined text-blue-600 text-xl">insights</span>
                                关键临床指标趋势 (PSA)
                            </h3>
                            <span class="text-xs text-slate-400">最近6个月数据</span>
                        </div>
                        <div class="bg-white border border-slate-200 rounded-xl p-6 h-48 flex items-end justify-between gap-4">
                            <!-- Mock Chart Visualization -->
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-100 rounded-t-lg transition-all hover:bg-blue-200" style="height: 30%"></div>
                                <span class="text-[10px] text-slate-400">05-24</span>
                            </div>
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-100 rounded-t-lg" style="height: 25%"></div>
                                <span class="text-[10px] text-slate-400">06-24</span>
                            </div>
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-100 rounded-t-lg" style="height: 20%"></div>
                                <span class="text-[10px] text-slate-400">07-24</span>
                            </div>
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-200 rounded-t-lg" style="height: 28%"></div>
                                <span class="text-[10px] text-slate-400">08-24</span>
                            </div>
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-400 rounded-t-lg" style="height: 45%"></div>
                                <span class="text-[10px] text-slate-400">09-24</span>
                            </div>
                            <div class="flex-1 flex flex-col items-center gap-2">
                                <div class="w-full bg-blue-600 rounded-t-lg shadow-sm" style="height: 65%"></div>
                                <span class="text-[10px] text-slate-800 font-bold">10-24</span>
                            </div>
                        </div>
                        <div class="mt-4 grid grid-cols-2 gap-4">
                            <div class="p-3 bg-white border border-slate-100 rounded-lg flex justify-between items-center">
                                <span class="text-sm text-slate-500">ALP (碱性磷酸酶)</span>
                                <span class="text-sm font-bold text-red-600">145 U/L ↑</span>
                            </div>
                            <div class="p-3 bg-white border border-slate-100 rounded-lg flex justify-between items-center">
                                <span class="text-sm text-slate-500">血钙</span>
                                <span class="text-sm font-bold text-slate-800">2.35 mmol/L</span>
                            </div>
                        </div>
                    </section>
                </div>

                <!-- Right Column: Actions & To-dos -->
                <div class="space-y-8">
                    <!-- 4. 本次处置 / 医生待办 -->
                    <section class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div class="bg-slate-900 text-white px-5 py-3 flex items-center gap-2">
                            <span class="material-symbols-outlined text-blue-400 text-sm">checklist_rtl</span>
                            <h3 class="text-xs font-bold uppercase tracking-widest">本次处置 / 医生待办</h3>
                        </div>
                        <div class="p-5 space-y-4">
                            <div class="space-y-2">
                                <p class="text-[10px] font-bold text-slate-400 uppercase">药物调整</p>
                                <ul class="space-y-2">
                                    <li class="flex items-start gap-3 text-sm">
                                        <span class="material-symbols-outlined text-blue-600 text-[18px]">vaccines</span>
                                        <span>继续 <span class="font-bold">恩扎卢胺</span> 160mg qd</span>
                                    </li>
                                    <li class="flex items-start gap-3 text-sm">
                                        <span class="material-symbols-outlined text-blue-600 text-[18px]">add_circle</span>
                                        <span>新增 <span class="font-bold">地舒单抗</span> 120mg sc q4w</span>
                                    </li>
                                </ul>
                            </div>
                            <div class="pt-4 border-t border-slate-100 space-y-2">
                                <p class="text-[10px] font-bold text-slate-400 uppercase">检查安排</p>
                                <div class="bg-slate-50 p-3 rounded-lg text-sm text-slate-700 font-medium">
                                    预约下周一 全身骨显像 (ECT)
                                </div>
                            </div>
                            <div class="pt-4 border-t border-slate-100 space-y-2">
                                <p class="text-[10px] font-bold text-slate-400 uppercase">今日动作</p>
                                <button class="w-full bg-primary text-white py-3 rounded-lg font-bold text-sm hover:bg-blue-800 transition-colors shadow-lg shadow-blue-100">
                                    发起 MDT 多学科会诊
                                </button>
                            </div>
                        </div>
                    </section>

                    <!-- 5. 患者配合事项 -->
                    <section class="bg-blue-600 text-white rounded-xl p-5 shadow-lg relative overflow-hidden">
                        <span class="material-symbols-outlined absolute -right-4 -bottom-4 text-8xl opacity-10">volunteer_activism</span>
                        <h3 class="font-bold mb-4 flex items-center gap-2">
                            <span class="material-symbols-outlined text-sm">handshake</span>
                            患者配合事项
                        </h3>
                        <ul class="space-y-3 relative z-10">
                            <li class="flex gap-3 text-sm leading-snug">
                                <span class="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-[10px] font-bold">1</span>
                                <span>严格每日 10:00 准时服用恩扎卢胺，不可空腹。</span>
                            </li>
                            <li class="flex gap-3 text-sm leading-snug">
                                <span class="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-[10px] font-bold">2</span>
                                <span>记录每日疼痛分值(0-10)，如有突发下肢无力立即就医。</span>
                            </li>
                            <li class="flex gap-3 text-sm leading-snug">
                                <span class="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-[10px] font-bold">3</span>
                                <span>每日补充 600mg 钙剂及维生素 D。</span>
                            </li>
                        </ul>
                    </section>
                </div>
            </div>

            <!-- 7. 证据与溯源 (折叠展示) -->
            <section class="border-t border-slate-200 pt-8">
                <details class="group bg-white rounded-xl border border-slate-200 overflow-hidden" open="">
                    <summary class="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 transition-colors">
                        <div class="flex items-center gap-2 font-bold text-slate-800">
                            <span class="material-symbols-outlined text-slate-400">history_edu</span>
                            证据与溯源 (Clinical Evidence)
                        </div>
                        <span class="material-symbols-outlined text-slate-400 group-open:rotate-180 transition-transform">expand_more</span>
                    </summary>
                    <div class="p-6 bg-slate-50/50 border-t border-slate-100 space-y-4">
                        <div class="flex gap-4 items-start">
                            <div class="bg-white p-3 rounded-lg border border-slate-200 flex-1">
                                <p class="text-[10px] text-slate-400 font-bold mb-2 flex items-center gap-1">
                                    <span class="material-symbols-outlined text-[14px]">mic</span> 录音转译片段 (2023-10-24 14:20)
                                </p>
                                <p class="text-sm text-slate-600 italic">
                                    "...最近两个礼拜腰这块儿有点疼，尤其是晚上翻身的时候。平时吃药都挺准时的，就是觉得劲儿没以前大了..."
                                </p>
                            </div>
                            <div class="bg-white p-3 rounded-lg border border-slate-200 flex-1">
                                <p class="text-[10px] text-slate-400 font-bold mb-2 flex items-center gap-1">
                                    <span class="material-symbols-outlined text-[14px]">description</span> 检查报告依据
                                </p>
                                <p class="text-sm text-slate-600">
                                    PACS号: 202309241102; 结论：L3椎体局限性骨密度增高影，转移不除外。
                                </p>
                            </div>
                        </div>
                    </div>
                </details>
            </section>
        </div>
    </div>

    <!-- Modal Footer -->
    <footer class="p-6 border-t border-slate-100 bg-white flex justify-end gap-3">
        <button onclick="closePatientModal()" class="px-6 py-2.5 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-all">关闭</button>
        <button class="px-8 py-2.5 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-all shadow-lg">查看完整档案</button>
    </footer>
</div>
`;

// 打开患者摘要弹窗
function openPatientModal(patientName) {
    const modal = document.getElementById('patientModal');
    if (modal) {
        modal.innerHTML = patientModalHTML;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.body.style.overflow = 'hidden';
    }
}

// 关闭患者摘要弹窗
function closePatientModal() {
    const modal = document.getElementById('patientModal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        document.body.style.overflow = 'auto';
    }
}

// 点击弹窗背景关闭
document.addEventListener('click', function(e) {
    const modal = document.getElementById('patientModal');
    if (modal && e.target === modal) {
        closePatientModal();
    }
});

// ESC键关闭弹窗
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closePatientModal();
    }
});

// 智能工作台可折叠菜单功能
document.addEventListener('DOMContentLoaded', function() {
    const accordionButtons = document.querySelectorAll('.group button');

    accordionButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            const group = this.closest('.group');
            if (group) {
                // 切换 active 类
                group.classList.toggle('active');
            }
        });
    });
});
