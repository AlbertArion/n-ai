import fs from 'fs';
import path from 'path';
import { log } from './utils.js';
import { CONFIG } from './config.js';

/**
 * 读取业务知识库文档
 * @param {string} knowledgeBasePath - 知识库文档的路径
 * @returns {string} 知识库内容
 */
export function readKnowledgeBase(knowledgeBasePath) {
    try {
        if (!knowledgeBasePath) {
            log('warn', 'No knowledge base path provided');
            return null;
        }

        // 检查文件是否存在
        if (!fs.existsSync(knowledgeBasePath)) {
            log('warn', `Knowledge base file not found: ${knowledgeBasePath}`);
            return null;
        }

        // 读取文件内容
        const content = fs.readFileSync(knowledgeBasePath, 'utf8');
        log('info', `Successfully read knowledge base from: ${knowledgeBasePath}`);
        
        return `Business Knowledge Base:\n${content}`;
    } catch (error) {
        log('error', `Error reading knowledge base: ${error.message}`);
        return null;
    }
}

/**
 * 格式化依赖项及其状态
 * @param {Array} dependencies - 依赖项数组
 * @param {Array} allTasks - 所有任务数组
 * @param {boolean} forConsole - 是否为控制台输出格式
 * @returns {string} 格式化后的依赖项字符串
 */
export function formatDependenciesWithStatus(dependencies, allTasks, forConsole = false) {
    if (!dependencies || dependencies.length === 0) {
        return 'None';
    }

    return dependencies.map(depId => {
        const depTask = allTasks.find(t => t.id === depId);
        if (!depTask) {
            return forConsole ? `${depId} (unknown)` : `${depId}`;
        }

        const status = depTask.status || 'pending';
        if (forConsole) {
            // 为控制台输出添加颜色
            const statusColors = {
                'completed': '✅',
                'in_progress': '🔄',
                'pending': '⏳',
                'blocked': '🚫'
            };
            const icon = statusColors[status] || '⏳';
            return `${depId} ${icon}`;
        } else {
            return `${depId} (${status})`;
        }
    }).join(', ');
}

/**
 * 验证和修复依赖关系
 * @param {Object} tasksData - 任务数据
 * @param {string} tasksPath - 任务文件路径
 * @returns {boolean} 是否修复成功
 */
export function validateAndFixDependencies(tasksData, tasksPath = null) {
    if (!tasksData || !tasksData.tasks || !Array.isArray(tasksData.tasks)) {
        log('error', 'Invalid tasks data provided');
        return false;
    }

    let hasChanges = false;
    const taskIds = new Set(tasksData.tasks.map(t => t.id));

    // 验证每个任务的依赖关系
    for (const task of tasksData.tasks) {
        if (!task.dependencies) {
            task.dependencies = [];
            continue;
        }

        // 移除无效的依赖关系
        const validDependencies = task.dependencies.filter(depId => {
            if (!taskIds.has(depId)) {
                log('warn', `Task ${task.id} has invalid dependency: ${depId}`);
                hasChanges = true;
                return false;
            }
            
            // 防止自引用
            if (depId === task.id) {
                log('warn', `Task ${task.id} has self-dependency, removing`);
                hasChanges = true;
                return false;
            }

            return true;
        });

        if (validDependencies.length !== task.dependencies.length) {
            task.dependencies = validDependencies;
            hasChanges = true;
        }
    }

    // 如果有更改且提供了文件路径，保存文件
    if (hasChanges && tasksPath) {
        try {
            fs.writeFileSync(tasksPath, JSON.stringify(tasksData, null, 2));
            log('info', `Dependencies validated and fixed, saved to: ${tasksPath}`);
        } catch (error) {
            log('error', `Failed to save fixed dependencies: ${error.message}`);
            return false;
        }
    }

    return true;
} 