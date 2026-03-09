import { log, readJSON, writeJSON } from './utils.js';
import { callOpenAI } from './ai-server.js';
import { readKnowledgeBase, formatDependenciesWithStatus, validateAndFixDependencies } from './helpers.js';
import { CONFIG } from './config.js';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

/**
 * 解析 PRD 文件并生成任务
 * @param {string} prdPath - PRD 文件的路径
 * @param {string} tasksPath - tasks.json 文件的路径
 * @param {number} numTasks - 要生成的任务数量
 * @param {string} knowledgeBasePath - 业务知识文档的可选路径
 * @param {string} [prdContent] - 可选的 PRD 内容，若提供则优先使用（用于只解析最新需求块）
 */
/**
 * 清除旧的 tasks.json 及 task_001.txt 等拆分文件，避免遗留上一次结果
 * @param {string} tasksPath - tasks.json 路径
 * @param {string} outputDir - 任务文件输出目录
 */
function clearExistingTasks(tasksPath, outputDir) {
    try {
        if (fs.existsSync(tasksPath)) {
            fs.unlinkSync(tasksPath);
            log('info', '已清除旧 tasks.json');
        }
        if (fs.existsSync(outputDir)) {
            const files = fs.readdirSync(outputDir);
            const taskFiles = files.filter((f) => /^task_\d{3}\.txt$/.test(f));
            taskFiles.forEach((f) => {
                fs.unlinkSync(path.join(outputDir, f));
                log('info', `已清除旧任务文件: ${f}`);
            });
        }
    } catch (e) {
        log('warn', `清除旧任务文件时出错: ${e.message}`);
    }
}

export async function parsePRD(prdPath, tasksPath, numTasks, knowledgeBasePath = null, prdContent = null) {
    try {
        log('info', `Parsing PRD file: ${prdPath}`);

        const tasksDir = path.dirname(tasksPath);
        clearExistingTasks(tasksPath, tasksDir);

        // 优先使用传入的 prdContent，否则从文件读取
        const content = prdContent != null
            ? prdContent
            : fs.readFileSync(prdPath, 'utf8');

        // 如果提供了知识库文档，则处理它们
        let knowledgeBase = null;
        if (knowledgeBasePath && fs.existsSync(knowledgeBasePath)) {
            log('info', `Reading business knowledge from: ${knowledgeBasePath}`);
            knowledgeBase = readKnowledgeBase(knowledgeBasePath);
        }

        // 调用 通义千问 生成任务
        const tasksData = await callOpenAI(content, prdPath, numTasks, 0, knowledgeBase);

        if (!tasksData || !Array.isArray(tasksData.tasks)) {
            throw new Error('AI 未返回有效任务列表，请检查 API 密钥或重试');
        }

        // 如果提供了知识库路径，保存到元数据中
        if (knowledgeBasePath) {
            tasksData.metadata = tasksData.metadata || {};
            tasksData.metadata.knowledgeBasePath = knowledgeBasePath;
            log('info', `Saved knowledge base path to metadata: ${knowledgeBasePath}`);
        }

        // 如果目录不存在，创建目录
        if (!fs.existsSync(tasksDir)) {
            fs.mkdirSync(tasksDir, { recursive: true });
        }

        // 将任务写入文件
        writeJSON(tasksPath, tasksData);

        log('success', `Successfully generated ${tasksData.tasks.length} tasks from PRD`);
        if (knowledgeBase) {
            log('info', `Tasks were generated with business knowledge context from ${knowledgeBasePath}`);
        }

        // 生成单个任务文件
        generateTaskFiles(tasksPath, path.dirname(tasksPath));

        return tasksData;
    } catch (error) {
        log('error', `Failed to parse PRD: ${error.message}`);
        console.error(chalk.red(`Error: ${error.message}`));
        throw error;
    }
}

/**
 * 从 tasks.json 生成单个任务文件
 * @param {string} tasksPath - tasks.json 文件的路径
 * @param {string} outputDir - 任务文件的输出目录
 */
function generateTaskFiles(tasksPath, outputDir) {
    try {
        log('info', `Reading tasks from ${tasksPath}...`);
        const data = readJSON(tasksPath);
        if (!data || !data.tasks) {
            throw new Error(`No valid tasks found in ${tasksPath}`);
        }

        // 如果输出目录不存在，创建它
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        log('info', `Found ${data.tasks.length} tasks to generate files for.`);

        // 在生成文件之前验证和修复依赖关系
        log('info', `Validating and fixing dependencies before generating files...`);
        validateAndFixDependencies(data, tasksPath);

        // 生成任务文件
        log('info', `Generating individual task files... (taskLength: ${data.tasks.length})`);
        data.tasks.forEach(task => {
            const taskPath = path.join(outputDir, `task_${task.id.toString().padStart(3, '0')}.txt`);

            // 格式化内容
            let content = `# Task ID: ${task.id}\n`;
            content += `# Title: ${task.title}\n`;

            // 如果启用且可用，添加标题的中文翻译
            if (CONFIG.useChinese && task.titleTrans) {
                content += `# TitleTrans: ${task.titleTrans}\n`;
            }

            content += `# Status: ${task.status || 'pending'}\n`;

            // 格式化依赖项及其状态
            if (task.dependencies && task.dependencies.length > 0) {
                content += `# Dependencies: ${formatDependenciesWithStatus(task.dependencies, data.tasks, false)}\n`;
            } else {
                content += '# Dependencies: None\n';
            }

            content += `# Priority: ${task.priority || 'medium'}\n`;
            content += `# Description: ${task.description || ''}\n`;

            // 如果启用且可用，添加描述的中文翻译
            if (CONFIG.useChinese && task.descriptionTrans) {
                content += `# DescriptionTrans: ${task.descriptionTrans}\n`;
            }

            // 添加更详细的部分
            content += '# Details:\n';
            content += (task.details || '')
                .split('\n')
                .map(line => line)
                .join('\n');
            content += '\n\n';

            // 如果启用且可用，添加详细信息的中文翻译
            if (CONFIG.useChinese && task.detailsTrans) {
                content += '# DetailsTrans:\n';
                content += (task.detailsTrans || '')
                    .split('\n')
                    .map(line => line)
                    .join('\n');
                content += '\n\n';
            }

            content += '# Test Strategy:\n';
            content += (task.testStrategy || '')
                .split('\n')
                .map(line => line)
                .join('\n');
            content += '\n';

            // 如果启用且可用，添加测试策略的中文翻译
            if (CONFIG.useChinese && task.testStrategyTrans) {
                content += '# Test Strategy Trans:\n';
                content += (task.testStrategyTrans || '')
                    .split('\n')
                    .map(line => line)
                    .join('\n');
                content += '\n';
            }

            // 如果存在子任务，添加子任务
            if (task.subtasks && task.subtasks.length > 0) {
                content += '\n# Subtasks:\n';

                task.subtasks.forEach(subtask => {
                    // 使用统一格式: 父任务ID.子任务ID
                    const subTaskId = `${task.id}.${subtask.id}`;

                    // 新的格式化方式，明确显示ID和Title字段
                    content += `## Sub Task ID: ${subTaskId}\n`;
                    content += `## Title: ${subtask.title}\n`;

                    // 如果启用且可用，添加子任务标题的中文翻译
                    if (CONFIG.useChinese && subtask.titleTrans) {
                        content += `## TitleTrans: ${subtask.titleTrans}\n`;
                    }

                    content += `## Status: ${subtask.status || 'pending'}\n`;

                    if (subtask.dependencies && subtask.dependencies.length > 0) {
                        // 格式化子任务依赖项
                        let subtaskDeps = subtask.dependencies
                            .map(depId => {
                                if (typeof depId === 'number') {
                                    // 处理对其他子任务的数字依赖
                                    const foundSubtask = task.subtasks.find(st => st.id === depId);
                                    if (foundSubtask) {
                                        // 只返回纯 ID 格式，不使用任何颜色格式
                                        return `${task.id}.${depId}`;
                                    }
                                }
                                return depId.toString();
                            })
                            .join(', ');

                        content += `### Dependencies: ${subtaskDeps}\n`;
                    } else {
                        content += '### Dependencies: None\n';
                    }

                    content += `### Description: ${subtask.description || ''}\n`;

                    // 如果启用且可用，添加子任务描述的中文翻译
                    if (CONFIG.useChinese && subtask.descriptionTrans) {
                        content += `### DescriptionTrans: ${subtask.descriptionTrans}\n`;
                    }

                    content += '### Details:\n';
                    content += (subtask.details || '')
                        .split('\n')
                        .map(line => line)
                        .join('\n');
                    content += '\n\n';

                    // 如果启用且可用，添加子任务详细信息的中文翻译
                    if (CONFIG.useChinese && subtask.detailsTrans) {
                        content += '### DetailsTrans:\n';
                        content += (subtask.detailsTrans || '')
                            .split('\n')
                            .map(line => line)
                            .join('\n');
                        content += '\n\n';
                    }

                    // 如果可用，添加子任务的测试策略
                    if (subtask.testStrategy) {
                        content += '### Test Strategy:\n';
                        content += (subtask.testStrategy || '')
                            .split('\n')
                            .map(line => line)
                            .join('\n');
                        content += '\n\n';

                        // 如果启用且可用，添加测试策略的中文翻译
                        if (CONFIG.useChinese && subtask.testStrategyTrans) {
                            content += '### Test Strategy Trans:\n';
                            content += (subtask.testStrategyTrans || '')
                                .split('\n')
                                .map(line => line)
                                .join('\n');
                            content += '\n\n';
                        }
                    }
                });
            }

            // 写入文件
            fs.writeFileSync(taskPath, content);
            log('info', `Generated: task_${task.id.toString().padStart(3, '0')}.txt`);
        });

        log('info', `All ${data.tasks.length} tasks have been generated into '${outputDir}'.`);
    } catch (error) {
        log('error', `Error generating task files: ${error.message}`);
        console.error(chalk.red(`Error generating task files: ${error.message}`));

        if (CONFIG.debug) {
            console.error(error);
        }

        process.exit(1);
    }
}
