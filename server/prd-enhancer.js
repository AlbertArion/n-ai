import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ProjectClassifier from './project-classifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class PRDEnhancer {
    constructor() {
        this.classifier = new ProjectClassifier();
        this.prdPath = path.join(__dirname, '..', 'new', 'prd.txt');
    }

    /**
     * 增强需求内容，在需求前插入项目信息
     * @param {string} requirement - 原始需求内容
     * @returns {Promise<Object>} 增强结果
     */
    async enhanceRequirement(requirement) {
        try {
            // 1. 分类需求（规则 + 大模型语义）
            const classification = await this.classifier.classifyRequirement(requirement);
            
            // 2. 生成增强内容
            const enhancedContent = this.generateEnhancedContent(requirement, classification);
            
            // 3. 保存到PRD文件
            const saveResult = this.saveToPRD(enhancedContent);
            
            return {
                success: true,
                originalRequirement: requirement,
                classification: classification,
                enhancedContent: enhancedContent,
                saveResult: saveResult
            };
        } catch (error) {
            console.error('增强需求失败:', error);
            return {
                success: false,
                error: error.message,
                originalRequirement: requirement
            };
        }
    }

    /**
     * 生成增强后的内容
     * @param {string} requirement - 原始需求
     * @param {Object} classification - 分类结果
     * @returns {string} 增强后的内容
     */
    generateEnhancedContent(requirement, classification) {
        const timestamp = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        let enhancedContent = `\n${'='.repeat(80)}\n`;
        enhancedContent += `📅 需求时间: ${timestamp}\n`;
        enhancedContent += `${'='.repeat(80)}\n\n`;

        // 项目信息
        if (classification.matchedProject) {
            enhancedContent += this.generateProjectInfo(classification.matchedProject, classification);
        } else {
            enhancedContent += this.generateNoMatchInfo(classification);
        }

        enhancedContent += '\n';

        // 原始需求
        enhancedContent += `📋 需求内容:\n`;
        enhancedContent += `${'-'.repeat(40)}\n`;
        enhancedContent += `${requirement}\n`;
        enhancedContent += `${'-'.repeat(40)}\n\n`;

        // 分类信息
        enhancedContent += this.generateClassificationInfo(classification);

        enhancedContent += `\n${'='.repeat(80)}\n\n`;

        return enhancedContent;
    }

    /**
     * 生成项目信息
     * @param {Object} project - 项目信息
     * @param {Object} classification - 分类结果
     * @returns {string} 项目信息文本
     */
    generateProjectInfo(project, classification) {
        let info = `🎯 匹配项目: ${project.displayName}\n`;
        info += `📁 项目名称: ${project.name}\n`;
        info += `📝 项目描述: ${project.description}\n`;
        info += `🎯 匹配度: ${(classification.confidence * 100).toFixed(1)}%\n`;
        info += `🔍 匹配原因: ${classification.reason}\n`;
        
        // 项目路径信息
        if (project.localPath) {
            info += `📂 本地路径: ${project.localPath}\n`;
        }
        
        // 预览地址
        if (project.preview) {
            info += `🔗 预览地址: ${project.preview}\n`;
        }
        
        if (project.port) {
            info += `🌐 前端端口: ${project.port}\n`;
        }
        if (project.apiPort) {
            info += `🔌 API端口: ${project.apiPort}\n`;
        }

        // 技术栈信息
        if (project.techStack && project.techStack.length > 0) {
            info += `🛠️ 技术栈: ${project.techStack.join(', ')}\n`;
        }

        // 主要功能
        if (project.features && project.features.length > 0) {
            info += `✨ 主要功能: ${project.features.join(', ')}\n`;
        }

        return info;
    }

    /**
     * 生成无匹配项目的信息
     * @param {Object} classification - 分类结果
     * @returns {string} 无匹配信息文本
     */
    generateNoMatchInfo(classification) {
        let info = `❓ 未找到匹配项目\n`;
        info += `🔍 匹配原因: ${classification.reason}\n`;
        info += `💡 建议: 请检查需求描述是否包含相关关键词，或联系开发团队确认项目归属\n`;
        
        // 直接从 project-mapping.json 读取，保证列表始终含最新项目（如 CNC 创客社区）
        const allProjects = this._loadProjectsFromMapping();
        if (allProjects.length > 0) {
            info += `📋 可用项目列表:\n`;
            allProjects.forEach(project => {
                info += `  - ${project.displayName} (${project.name})\n`;
            });
        }

        return info;
    }

    /** 从 project-mapping.json 直接读取项目列表，不依赖 classifier 缓存 */
    _loadProjectsFromMapping() {
        try {
            const mappingPath = path.join(__dirname, '..', 'project-mapping.json');
            const raw = fs.readFileSync(mappingPath, 'utf8');
            const data = JSON.parse(raw);
            return (data.projects || []).map(p => ({ name: p.name, displayName: p.displayName || p.name }));
        } catch (e) {
            console.error('读取 project-mapping.json 失败:', e);
            return this.classifier.getAllProjects();
        }
    }

    /**
     * 生成分类信息
     * @param {Object} classification - 分类结果
     * @returns {string} 分类信息文本
     */
    generateClassificationInfo(classification) {
        let info = `📊 分类详情:\n`;
        info += `${'-'.repeat(40)}\n`;
        info += `匹配度: ${(classification.confidence * 100).toFixed(1)}%\n`;
        info += `匹配原因: ${classification.reason}\n`;
        
        if (classification.matchedProject) {
            info += `推荐项目: ${classification.matchedProject.displayName}\n`;
        } else {
            info += `推荐项目: 无匹配项目\n`;
        }

        return info;
    }

    /**
     * 保存增强内容到PRD文件
     * @param {string} content - 要保存的内容
     * @returns {Object} 保存结果
     */
    saveToPRD(content) {
        try {
            // 确保目录存在
            const dir = path.dirname(this.prdPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            // 新需求插入到文件顶部（倒序：最新在最上方）
            const existing = fs.existsSync(this.prdPath)
                ? fs.readFileSync(this.prdPath, 'utf8')
                : '';
            const newContent = existing.trim()
                ? content.trimEnd() + '\n\n' + existing
                : content.trimEnd();
            fs.writeFileSync(this.prdPath, newContent, 'utf8');

            return {
                success: true,
                filePath: this.prdPath,
                message: '内容已成功添加到PRD文档顶部'
            };
        } catch (error) {
            console.error('保存PRD文件失败:', error);
            return {
                success: false,
                error: error.message,
                filePath: this.prdPath
            };
        }
    }

    /**
     * 获取PRD文档内容
     * @returns {Object} PRD内容
     */
    getPRDContent() {
        try {
            if (!fs.existsSync(this.prdPath)) {
                return {
                    success: true,
                    content: 'PRD文档为空',
                    path: this.prdPath
                };
            }

            const content = fs.readFileSync(this.prdPath, 'utf8');
            return {
                success: true,
                content: content,
                path: this.prdPath
            };
        } catch (error) {
            console.error('读取PRD文件失败:', error);
            return {
                success: false,
                error: error.message,
                path: this.prdPath
            };
        }
    }

    /**
     * 清空PRD文档
     * @returns {Object} 清空结果
     */
    clearPRD() {
        try {
            if (fs.existsSync(this.prdPath)) {
                fs.writeFileSync(this.prdPath, '', 'utf8');
            }
            return {
                success: true,
                message: 'PRD文档已清空',
                path: this.prdPath
            };
        } catch (error) {
            console.error('清空PRD文件失败:', error);
            return {
                success: false,
                error: error.message,
                path: this.prdPath
            };
        }
    }

    /**
     * 获取PRD文档统计信息
     * @returns {Object} 统计信息
     */
    getPRDStats() {
        try {
            if (!fs.existsSync(this.prdPath)) {
                return {
                    success: true,
                    stats: {
                        fileSize: 0,
                        lineCount: 0,
                        requirementCount: 0,
                        lastModified: null
                    }
                };
            }

            const stats = fs.statSync(this.prdPath);
            const content = fs.readFileSync(this.prdPath, 'utf8');
            const lines = content.split('\n');
            const requirementCount = (content.match(/📅 需求时间:/g) || []).length;

            return {
                success: true,
                stats: {
                    fileSize: stats.size,
                    lineCount: lines.length,
                    requirementCount: requirementCount,
                    lastModified: stats.mtime
                }
            };
        } catch (error) {
            console.error('获取PRD统计信息失败:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
}

export default PRDEnhancer; 