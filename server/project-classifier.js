import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ProjectClassifier {
    constructor() {
        this.mappingData = null;
        this.loadMappingData();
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
     * 根据需求内容匹配最合适的项目
     * @param {string} requirement - 需求内容
     * @returns {Object} 匹配结果
     */
    classifyRequirement(requirement) {
        if (!requirement || typeof requirement !== 'string') {
            return {
                matchedProject: null,
                confidence: 0,
                reason: '需求内容为空或格式错误'
            };
        }

        this.loadMappingData(); // 每次用最新 mapping，确保含 makerables 等新项目
        const normalizedRequirement = requirement.toLowerCase();

        // 语义解析：CNC/创客社区直接命中 makerables，避免老师找不到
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

        return {
            matchedProject: bestMatch.project,
            confidence: bestMatch.score,
            reason: bestMatch.reason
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