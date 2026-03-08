import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';
import { log } from './utils.js';
import { getApiKey } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ProjectClassifier {
    constructor() {
        this.mappingData = null;
        this.loadMappingData();
        this.openai = new OpenAI({
            apiKey: getApiKey(),
            baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        });
    }

    loadMappingData() {
        try {
            const mappingPath = path.join(__dirname, '..', 'project-mapping.json');
            const mappingContent = fs.readFileSync(mappingPath, 'utf8');
            this.mappingData = JSON.parse(mappingContent);
        } catch (error) {
            console.error('加载项目映射数据失败:', error);
            this.mappingData = { projects: [], mappingRules: {} };
        }
    }

    /**
     * 根据需求内容匹配最合适的项目（规则 + 大模型语义理解）
     * @param {string} requirement - 需求内容
     * @returns {Promise<Object>} 匹配结果
     */
    async classifyRequirement(requirement) {
        if (!requirement || typeof requirement !== 'string') {
            return {
                matchedProject: null,
                confidence: 0,
                reason: '需求内容为空或格式错误'
            };
        }

        this.loadMappingData(); // 每次用最新 mapping，确保含 makerables 等新项目
        const normalizedRequirement = requirement.toLowerCase();

        // 0. 新建项目意图预检（优先于规则匹配，避免「新建宠物社区」误中 CNC 等）
        const newProjectPhrases = [
            '新建一个项目', '新建项目', '创建一个新项目', '创建一个项目',
            '新建一个', '做一个新的', '从零开始做', '从零开始建', '新开一个项目'
        ];
        if (newProjectPhrases.some(phrase => normalizedRequirement.includes(phrase))) {
            return {
                matchedProject: null,
                confidence: 0.95,
                reason: '需求明确表示新建项目，不匹配已有项目'
            };
        }

        // 1. 规则匹配：CNC/创客社区直接命中
        const cncTriggerPhrases = ['cnc', 'cnc社区', '创客社区', 'makerables', 'makerable', 'makera'];
        const isCNCRequirement = cncTriggerPhrases.some(phrase => normalizedRequirement.includes(phrase));
        if (isCNCRequirement) {
            const makerablesProject = this.mappingData.projects.find(p => p.name === 'makerables');
            if (makerablesProject) {
                return {
                    matchedProject: makerablesProject,
                    confidence: 0.95,
                    reason: '需求包含CNC/创客社区相关表述，已直接匹配到 CNC创客社区Web端'
                };
            }
        }

        // 2. 规则匹配：关键词/功能/技术栈
        let bestMatch = {
            project: null,
            score: 0,
            reason: '未找到匹配项目'
        };

        for (const project of this.mappingData.projects) {
            const score = this.calculateMatchScore(project, normalizedRequirement);
            if (score > bestMatch.score) {
                bestMatch = {
                    project: project,
                    score: score,
                    reason: this.generateMatchReason(project, normalizedRequirement)
                };
            }
        }

        const ruleThreshold = 0.5;
        if (bestMatch.score >= ruleThreshold) {
            return {
                matchedProject: bestMatch.project,
                confidence: bestMatch.score,
                reason: bestMatch.reason
            };
        }

        // 3. 规则置信度不足时，使用大模型语义理解（与语音增强同模型 qwen-turbo）
        try {
            const llmResult = await this.classifyWithLLM(requirement);
            if (llmResult) return llmResult;
        } catch (err) {
            log('warn', `大模型项目分类失败，使用规则结果: ${err.message}`);
        }

        return {
            matchedProject: bestMatch.project,
            confidence: bestMatch.score,
            reason: bestMatch.reason
        };
    }

    /**
     * 使用大模型进行语义理解的项目分类
     * @param {string} requirement - 需求内容
     * @returns {Promise<Object|null>} 匹配结果，失败返回 null
     */
    async classifyWithLLM(requirement) {
        const projects = this.mappingData.projects.map(p => ({
            name: p.name,
            displayName: p.displayName,
            description: p.description
        }));

        const prompt = `你是一个需求与项目匹配助手。根据用户的需求描述，判断其属于以下哪个已有项目，还是「新建项目」类需求。

可用项目列表：
${projects.map(p => `- ${p.name}（${p.displayName}）：${p.description}`).join('\n')}

用户需求：「${requirement}」

请用 JSON 格式回答，且仅返回 JSON，不要其他内容：
{
  "projectName": "项目 name 字段，若为新建项目/不匹配任何已有项目则填 null",
  "confidence": 0.0-1.0 的置信度,
  "reason": "匹配原因，若为新建项目请说明"
}

规则：
1. 若需求明确表示「新建项目」「创建一个新项目」「新建一个项目」等，projectName 必须为 null
2. 若需求描述的是对某个已有项目的功能需求（如「在CNC社区添加竞赛」「给ERP加订单管理」），则选择对应项目
3. 口语化、模糊表述需结合语义理解`;

        const response = await this.openai.chat.completions.create({
            model: 'qwen-turbo',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 300,
            temperature: 0.1
        });

        const text = response.choices[0]?.message?.content?.trim();
        if (!text) return null;

        const jsonMatch = text.replace(/```json?\s*|\s*```/g, '').match(/\{[\s\S]*\}/);
        if (!jsonMatch) return null;

        let parsed;
        try {
            parsed = JSON.parse(jsonMatch[0]);
        } catch (_) {
            return null;
        }
        const projectName = parsed.projectName === null || parsed.projectName === 'null' ? null : parsed.projectName;
        const confidence = Math.min(1, Math.max(0, parseFloat(parsed.confidence) || 0));
        const reason = String(parsed.reason || '').trim() || '大模型语义匹配';

        const project = projectName
            ? this.mappingData.projects.find(p => p.name === projectName)
            : null;

        return {
            matchedProject: project || null,
            confidence,
            reason: reason || (project ? `语义匹配到 ${project.displayName}` : '需求为新建项目或与已有项目无关')
        };
    }

    /**
     * 计算项目与需求的匹配分数
     * @param {Object} project - 项目信息
     * @param {string} normalizedRequirement - 标准化后的需求内容
     * @returns {number} 匹配分数 (0-1)
     */
    calculateMatchScore(project, normalizedRequirement) {
        let totalScore = 0;
        let maxPossibleScore = 0;

        // 1. 精确匹配项目名称
        if (normalizedRequirement.includes(project.name.toLowerCase())) {
            totalScore += this.mappingData.mappingRules.thresholds.exactMatch;
        }
        maxPossibleScore += this.mappingData.mappingRules.thresholds.exactMatch;

        // 2. 关键词匹配
        const keywordScore = this.calculateKeywordScore(project.keywords, normalizedRequirement);
        totalScore += keywordScore * this.mappingData.mappingRules.thresholds.keywordMatch;
        maxPossibleScore += this.mappingData.mappingRules.thresholds.keywordMatch;

        // 3. 功能特性匹配
        const featureScore = this.calculateFeatureScore(project.features, normalizedRequirement);
        totalScore += featureScore * this.mappingData.mappingRules.thresholds.featureMatch;
        maxPossibleScore += this.mappingData.mappingRules.thresholds.featureMatch;

        // 4. 技术栈匹配
        const techScore = this.calculateTechStackScore(project.techStack, normalizedRequirement);
        totalScore += techScore * this.mappingData.mappingRules.thresholds.techStackMatch;
        maxPossibleScore += this.mappingData.mappingRules.thresholds.techStackMatch;

        return maxPossibleScore > 0 ? totalScore / maxPossibleScore : 0;
    }

    /**
     * 计算关键词匹配分数
     * @param {Array} keywords - 项目关键词
     * @param {string} requirement - 需求内容
     * @returns {number} 匹配分数 (0-1)
     */
    calculateKeywordScore(keywords, requirement) {
        if (!keywords || keywords.length === 0) return 0;

        let matchedKeywords = 0;
        for (const keyword of keywords) {
            if (requirement.includes(keyword.toLowerCase())) {
                matchedKeywords++;
            }
        }

        return matchedKeywords / keywords.length;
    }

    /**
     * 计算功能特性匹配分数
     * @param {Array} features - 项目功能特性
     * @param {string} requirement - 需求内容
     * @returns {number} 匹配分数 (0-1)
     */
    calculateFeatureScore(features, requirement) {
        if (!features || features.length === 0) return 0;

        let matchedFeatures = 0;
        for (const feature of features) {
            if (requirement.includes(feature.toLowerCase())) {
                matchedFeatures++;
            }
        }

        return matchedFeatures / features.length;
    }

    /**
     * 计算技术栈匹配分数
     * @param {Array} techStack - 项目技术栈
     * @param {string} requirement - 需求内容
     * @returns {number} 匹配分数 (0-1)
     */
    calculateTechStackScore(techStack, requirement) {
        if (!techStack || techStack.length === 0) return 0;

        let matchedTechs = 0;
        for (const tech of techStack) {
            if (requirement.includes(tech.toLowerCase())) {
                matchedTechs++;
            }
        }

        return matchedTechs / techStack.length;
    }

    /**
     * 生成匹配原因说明
     * @param {Object} project - 项目信息
     * @param {string} requirement - 需求内容
     * @returns {string} 匹配原因
     */
    generateMatchReason(project, requirement) {
        const reasons = [];

        // 检查项目名称匹配
        if (requirement.includes(project.name.toLowerCase())) {
            reasons.push(`项目名称匹配: ${project.name}`);
        }

        // 检查关键词匹配
        const matchedKeywords = project.keywords.filter(keyword => 
            requirement.includes(keyword.toLowerCase())
        );
        if (matchedKeywords.length > 0) {
            reasons.push(`关键词匹配: ${matchedKeywords.slice(0, 3).join(', ')}`);
        }

        // 检查功能特性匹配
        const matchedFeatures = project.features.filter(feature => 
            requirement.includes(feature.toLowerCase())
        );
        if (matchedFeatures.length > 0) {
            reasons.push(`功能匹配: ${matchedFeatures.slice(0, 2).join(', ')}`);
        }

        // 检查技术栈匹配
        const matchedTechs = project.techStack.filter(tech => 
            requirement.includes(tech.toLowerCase())
        );
        if (matchedTechs.length > 0) {
            reasons.push(`技术栈匹配: ${matchedTechs.slice(0, 2).join(', ')}`);
        }

        return reasons.length > 0 ? reasons.join('; ') : '基于项目描述和功能特性匹配';
    }

    /**
     * 获取所有项目信息（每次从磁盘重新加载，保证包含最新项目如 makerables）
     * @returns {Array} 项目列表
     */
    getAllProjects() {
        this.loadMappingData();
        return this.mappingData.projects.map(project => ({
            name: project.name,
            displayName: project.displayName,
            description: project.description,
            port: project.port,
            apiPort: project.apiPort,
            localPath: project.localPath,
            preview: project.preview,
            techStack: project.techStack,
            features: project.features
        }));
    }

    /**
     * 根据项目名称获取项目信息
     * @param {string} projectName - 项目名称
     * @returns {Object|null} 项目信息
     */
    getProjectByName(projectName) {
        return this.mappingData.projects.find(project => 
            project.name === projectName
        ) || null;
    }

    /**
     * 重新加载映射数据
     */
    reloadMappingData() {
        this.loadMappingData();
    }
}

export default ProjectClassifier; 