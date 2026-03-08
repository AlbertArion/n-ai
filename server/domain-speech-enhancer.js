import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';
import { log } from './utils.js';
import { getApiKey } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 通用领域语音增强器
 * 支持医疗、ERP等多个领域的语音识别优化
 */
class DomainSpeechEnhancer {
    constructor() {
        this.openai = new OpenAI({
            apiKey: getApiKey(),
            baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        });
        
        // 加载各领域术语库
        this.domainTerms = {
            medical: this.loadMedicalTerms(),
            erp: this.loadERPTerms()
        };
        
        this.projectMapping = this.loadProjectMapping();
        this.conversationHistory = [];
        this.currentContext = null;
    }

    /**
     * 加载医疗术语库
     */
    loadMedicalTerms() {
        const medicalTermsPath = path.join(__dirname, '..', 'data', 'medical-terms.json');
        try {
            if (fs.existsSync(medicalTermsPath)) {
                return JSON.parse(fs.readFileSync(medicalTermsPath, 'utf8'));
            }
        } catch (error) {
            log('warn', '医疗术语库加载失败，使用默认术语库');
        }

        // 默认医疗术语库
        return {
            "血管介入": ["血管介入", "介入治疗", "血管造影", "支架植入", "球囊扩张"],
            "超声诊断": ["超声", "彩超", "B超", "多普勒", "颈动脉", "斑块", "IMT"],
            "医疗管理": ["随访", "患者管理", "病历", "诊断", "治疗", "康复"],
            "AI医疗": ["AI诊断", "智能分析", "机器学习", "深度学习", "计算机视觉"],
            "医疗数据": ["数据管理", "统计分析", "质量控制", "多中心", "临床研究"],
            "医疗设备": ["设备管理", "维护", "校准", "质量控制", "设备档案"]
        };
    }

    /**
     * 加载ERP术语库
     */
    loadERPTerms() {
        const erpTermsPath = path.join(__dirname, '..', 'data', 'erp-terms.json');
        try {
            if (fs.existsSync(erpTermsPath)) {
                return JSON.parse(fs.readFileSync(erpTermsPath, 'utf8'));
            }
        } catch (error) {
            log('warn', 'ERP术语库加载失败，使用默认术语库');
        }

        // 默认ERP术语库
        return {
            "订单管理": ["订单", "销售订单", "采购订单", "生产订单", "订单管理"],
            "销售分销": ["销售", "分销", "销售订单", "销售合同", "客户管理"],
            "生产计划": ["生产计划", "生产排程", "APS", "MRP", "BOM"],
            "质量管理": ["质量管理", "质量检验", "质量分析", "不合格品"],
            "仓库管理": ["仓库管理", "库存管理", "入库", "出库", "盘点"],
            "成本控制": ["成本控制", "成本核算", "成本分析", "成本中心", "内部订单"]
        };
    }

    /**
     * 加载项目映射数据
     */
    loadProjectMapping() {
        const mappingPath = path.join(__dirname, '..', 'project-mapping.json');
        try {
            const mappingContent = fs.readFileSync(mappingPath, 'utf8');
            return JSON.parse(mappingContent);
        } catch (error) {
            log('error', '项目映射数据加载失败:', error);
            return { projects: [], mappingRules: {} };
        }
    }

    /**
     * 检测文本所属领域
     */
    detectDomain(text) {
        const normalizedText = text.toLowerCase();
        
        // 统计各领域关键词匹配数
        const domainScores = {
            medical: 0,
            erp: 0
        };

        // 检查医疗领域关键词
        for (const category in this.domainTerms.medical) {
            for (const term of this.domainTerms.medical[category]) {
                if (normalizedText.includes(term.toLowerCase())) {
                    domainScores.medical++;
                }
            }
        }

        // 检查ERP领域关键词
        for (const category in this.domainTerms.erp) {
            for (const term of this.domainTerms.erp[category]) {
                if (normalizedText.includes(term.toLowerCase())) {
                    domainScores.erp++;
                }
            }
        }

        // 返回匹配度最高的领域，无明确匹配时使用通用领域
        if (domainScores.erp > domainScores.medical) {
            return 'erp';
        } else if (domainScores.medical > domainScores.erp) {
            return 'medical';
        } else {
            return 'general';
        }
    }

    /**
     * 增强语音识别结果
     * @param {Object} params - 增强参数
     * @returns {Object} 增强结果
     */
    async enhanceSpeechRecognition(params) {
        const { rawText, audioContext, userContext, domain: specifiedDomain } = params;
        
        // 如果未指定领域，自动检测
        const domain = specifiedDomain || this.detectDomain(rawText);
        
        try {
            log('info', `开始增强语音识别结果 [领域: ${domain}]: ${rawText.substring(0, 50)}...`);

            // 阶段1: 基础纠错和优化
            const basicEnhanced = await this.basicEnhancement(rawText, domain);
            
            // 阶段2: 领域术语优化
            const domainEnhanced = await this.domainTermEnhancement(basicEnhanced, domain);
            
            // 阶段3: 上下文优化
            const contextEnhanced = await this.contextEnhancement(domainEnhanced, userContext, domain);
            
            // 阶段4: 语义验证
            const validated = await this.semanticValidation(contextEnhanced, domain);
            
            // 阶段5: 智能项目分类
            const classification = await this.intelligentClassification(contextEnhanced);

            const result = {
                success: true,
                originalText: rawText,
                enhancedText: contextEnhanced,
                confidence: validated.confidence,
                domain: domain,
                domainTerms: validated.domainTerms,
                classification: classification,
                processingStages: [
                    { stage: 'basic', text: basicEnhanced },
                    { stage: 'domain', text: domainEnhanced },
                    { stage: 'context', text: contextEnhanced },
                    { stage: 'validated', text: validated.text }
                ]
            };

            // 更新对话历史
            this.updateConversationHistory(rawText, result);

            log('info', `语音识别增强完成 [领域: ${domain}], 置信度: ${validated.confidence}`);
            return result;

        } catch (error) {
            log('error', `语音识别增强失败: ${error.message}`);
            return {
                success: false,
                error: error.message,
                originalText: rawText,
                enhancedText: rawText,
                confidence: 0.5,
                domain: domain
            };
        }
    }

    /**
     * 基础纠错和优化
     */
    async basicEnhancement(rawText, domain) {
        const domainHint = domain === 'erp' ? 'ERP企业资源规划' : (domain === 'medical' ? '医疗' : '');
        const domainLine = domainHint ? `5. 如果是${domainHint}相关内容，请特别注意专业术语的准确性\n        ` : '5. 保持用词准确，不做领域特定转换\n        ';
        const prompt = `
        请对以下语音识别结果进行基础纠错和优化：

        原始文本：${rawText}

        优化要求：
        1. 纠正明显的识别错误（如同音字、错别字）
        2. 补充缺失的标点符号
        3. 优化语句结构，使其更通顺
        4. 保持原始语义不变
        ${domainLine}
        请直接返回优化后的文本，不要添加任何解释。
        `;

        try {
            const response = await this.openai.chat.completions.create({
                model: 'qwen-turbo',
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 500,
                temperature: 0.1
            });

            return response.choices[0].message.content.trim();
        } catch (error) {
            log('warn', '基础优化失败，返回原始文本');
            return rawText;
        }
    }

    /**
     * 领域术语优化
     */
    async domainTermEnhancement(text, domain) {
        if (domain === 'general') {
            return text;
        }
        const domainName = domain === 'erp' ? 'ERP企业资源规划' : '医疗';
        const domainTerms = this.domainTerms[domain] || {};
        
        // 构建领域分类列表
        const categories = Object.keys(domainTerms).map(cat => `- ${cat}`).join('\n');

        const prompt = `
        请对以下文本进行${domainName}领域术语优化，重点关注${domainName}领域的专业术语准确性：

        文本：${text}

        ${domainName}术语优化要求：
        1. 识别并纠正${domainName}术语的拼写错误
        2. 将口语化表达转换为标准${domainName}术语
        3. 确保${domainName}相关术语的准确性
        4. 保持专业性和可读性的平衡
        5. 参考以下${domainName}领域分类：
        ${categories}

        请直接返回优化后的文本。
        `;

        try {
            const response = await this.openai.chat.completions.create({
                model: 'qwen-turbo',
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 500,
                temperature: 0.1
            });

            return response.choices[0].message.content.trim();
        } catch (error) {
            log('warn', '领域术语优化失败，返回原文本');
            return text;
        }
    }

    /**
     * 上下文优化
     */
    async contextEnhancement(text, userContext, domain) {
        const domainHint = domain === 'erp' ? 'ERP' : (domain === 'medical' ? '医疗' : '');
        const domainLine = domainHint ? `3. 确保文本在${domainHint}领域的专业性和准确性\n        4. 保持语言的自然流畅` : '3. 保持语言的自然流畅\n        4. 不做领域特定转换，保持原文用词';
        const contextPrompt = `
        基于以下上下文信息优化文本：

        当前文本：${text}
        用户上下文：${userContext || '无'}
        对话历史：${this.conversationHistory.slice(-3).map(h => h.text).join('; ')}

        优化要求：
        1. 根据对话历史理解用户意图
        2. 结合用户上下文进行语义补充
        ${domainLine}
        5. 如果是项目需求描述，请确保表达清晰明确，保持原文用词不变

        请直接返回优化后的文本。
        `;

        try {
            const response = await this.openai.chat.completions.create({
                model: 'qwen-turbo',
                messages: [{ role: 'user', content: contextPrompt }],
                max_tokens: 500,
                temperature: 0.2
            });

            return response.choices[0].message.content.trim();
        } catch (error) {
            log('warn', '上下文优化失败，返回原文本');
            return text;
        }
    }

    /**
     * 语义验证
     */
    async semanticValidation(text, domain) {
        const domainHint = domain === 'erp' ? 'ERP' : (domain === 'medical' ? '医疗' : '通用');
        const validationPrompt = `
        请对以下${domainHint}领域文本进行语义验证：

        文本：${text}

        验证要求：
        1. 评估文本的语义完整性和逻辑性
        2. 识别文本中的关键术语（如有）
        3. 检查概念表达的准确性
        4. 评估文本的专业性和可读性
        5. 给出置信度评分（0-1）

        请以JSON格式返回结果：
        {
            "text": "验证后的文本",
            "confidence": 0.95,
            "domainTerms": ["术语1", "术语2"],
            "issues": ["问题1", "问题2"],
            "suggestions": ["建议1", "建议2"]
        }
        `;

        try {
            const response = await this.openai.chat.completions.create({
                model: 'qwen-turbo',
                messages: [{ role: 'user', content: validationPrompt }],
                max_tokens: 300,
                temperature: 0.1
            });

            const result = JSON.parse(response.choices[0].message.content);
            return {
                text: result.text || text,
                confidence: result.confidence || 0.8,
                domainTerms: result.domainTerms || [],
                issues: result.issues || [],
                suggestions: result.suggestions || []
            };
        } catch (error) {
            log('warn', '语义验证失败，使用默认值');
            return {
                text: text,
                confidence: 0.8,
                domainTerms: [],
                issues: [],
                suggestions: []
            };
        }
    }

    /**
     * 智能项目分类
     */
    async intelligentClassification(text) {
        const classificationPrompt = `
        请根据以下文本内容，从给定的项目列表中选择最匹配的项目：

        文本内容：${text}

        可选项目：
        ${this.projectMapping.projects.map(project => 
            `- ${project.displayName}: ${project.description}`
        ).join('\n')}

        分类要求：
        1. 分析文本中的关键词和语义
        2. 匹配最相关的项目
        3. 根据项目描述和功能特性进行匹配
        4. 给出匹配度评分和匹配原因

        请以JSON格式返回结果：
        {
            "matchedProject": "项目名称",
            "confidence": 0.9,
            "reason": "匹配原因",
            "keywords": ["关键词1", "关键词2"]
        }
        `;

        try {
            const response = await this.openai.chat.completions.create({
                model: 'qwen-turbo',
                messages: [{ role: 'user', content: classificationPrompt }],
                max_tokens: 300,
                temperature: 0.1
            });

            const result = JSON.parse(response.choices[0].message.content);
            
            // 找到对应的项目对象
            const matchedProject = this.projectMapping.projects.find(
                p => p.displayName === result.matchedProject || p.name === result.matchedProject
            );

            return {
                matchedProject: matchedProject || null,
                confidence: result.confidence || 0.5,
                reason: result.reason || '基于语义分析匹配',
                keywords: result.keywords || []
            };
        } catch (error) {
            log('warn', '智能分类失败，使用关键词匹配');
            return this.fallbackClassification(text);
        }
    }

    /**
     * 备用分类方法（关键词匹配）
     */
    fallbackClassification(text) {
        const normalizedText = text.toLowerCase();
        let bestMatch = { project: null, score: 0, reason: '' };

        for (const project of this.projectMapping.projects) {
            let score = 0;
            const reasons = [];

            // 关键词匹配
            for (const keyword of project.keywords) {
                if (normalizedText.includes(keyword.toLowerCase())) {
                    score += 0.1;
                    reasons.push(`关键词匹配: ${keyword}`);
                }
            }

            // 功能特性匹配
            for (const feature of project.features) {
                if (normalizedText.includes(feature.toLowerCase())) {
                    score += 0.15;
                    reasons.push(`功能匹配: ${feature}`);
                }
            }

            if (score > bestMatch.score) {
                bestMatch = {
                    project: project,
                    score: Math.min(score, 1.0),
                    reason: reasons.join('; ')
                };
            }
        }

        return {
            matchedProject: bestMatch.project,
            confidence: bestMatch.score,
            reason: bestMatch.reason || '未找到匹配项目',
            keywords: []
        };
    }

    /**
     * 更新对话历史
     */
    updateConversationHistory(originalText, result) {
        this.conversationHistory.push({
            timestamp: new Date(),
            originalText: originalText,
            enhancedText: result.enhancedText,
            confidence: result.confidence,
            domain: result.domain,
            classification: result.classification
        });

        // 保持最近10条记录
        if (this.conversationHistory.length > 10) {
            this.conversationHistory = this.conversationHistory.slice(-10);
        }
    }

    /**
     * 获取领域术语统计
     */
    getDomainTermsStats(domain) {
        const terms = this.domainTerms[domain] || {};
        const stats = {};
        for (const category in terms) {
            stats[category] = terms[category].length;
        }
        return stats;
    }

    /**
     * 获取所有领域术语统计
     */
    getAllDomainTermsStats() {
        return {
            medical: this.getDomainTermsStats('medical'),
            erp: this.getDomainTermsStats('erp')
        };
    }

    /**
     * 设置当前上下文
     */
    setCurrentContext(context) {
        this.currentContext = context;
    }

    /**
     * 获取处理历史
     */
    getProcessingHistory() {
        return this.conversationHistory;
    }
}

export default DomainSpeechEnhancer;
