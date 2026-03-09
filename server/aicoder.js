import { spawn } from 'child_process';
import os from 'os';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { log } from './utils.js';
import { CONFIG } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AICoder {
    constructor() {
        this.isWindows = os.platform() === 'win32';
        this.isProcessing = false;
        this.currentProject = null;
        this.devServerProcess = null;
        this.devServerFixRetryCount = 0;
        this.isAutoFixing = false;
        this.tryRestoreCurrentProjectFromCache();
    }

    /**
     * 生成代码
     * @param {Object} taskResult - 任务结果
     * @param {Object} classification - 项目分类结果
     * @returns {Promise<Object>} 编码结果
     */
    async generateCode(taskResult, classification) {
        if (this.isProcessing) {
            throw new Error('AI编码器正在处理中，请稍后重试');
        }

        this.isProcessing = true;

        try {
            log('info', '开始AI代码生成...');

            // 设置当前项目
            this.currentProject = classification.matchedProject;

            if (!this.currentProject) {
                throw new Error('未找到匹配的项目');
            }

            log('info', `目标项目: ${this.currentProject.displayName}`);
            log('info', `项目路径: ${this.currentProject.localPath}`);

            // 1. 验证项目路径
            if (!this.validateProjectPath()) {
                throw new Error(`项目路径不存在: ${this.currentProject.localPath}`);
            }

            // 2. 分析任务类型
            const taskAnalysis = this.analyzeTasks(taskResult.tasks);

            // 3. 生成AI提示词
            const prompt = this.generatePrompt(taskResult, classification, taskAnalysis);

            // 4. 调用AI生成代码
            const codeResult = await this.callAI(prompt);

            // 5. 保存生成的代码
            const saveResult = await this.saveGeneratedCode(codeResult, taskAnalysis);

            // 6. 验证代码
            const validationResult = await this.validateCode(saveResult);

            const result = {
                success: true,
                project: this.currentProject.displayName,
                taskCount: taskResult.tasks.length,
                taskAnalysis,
                codeResult,
                saveResult,
                validationResult,
                timestamp: new Date().toISOString()
            };

            log('info', 'AI代码生成完成');
            return result;

        } catch (error) {
            log('error', `AI代码生成失败: ${error.message}`);
            throw error;
        } finally {
            this.isProcessing = false;
        }
    }

    /**
     * 验证项目路径
     */
    validateProjectPath() {
        if (!this.currentProject || !this.currentProject.localPath) {
            return false;
        }

        return fs.existsSync(this.currentProject.localPath);
    }

    /**
     * 分析任务类型
     */
    analyzeTasks(tasks) {
        const analysis = {
            totalTasks: tasks.length,
            highPriority: 0,
            mediumPriority: 0,
            lowPriority: 0,
            frontendTasks: 0,
            backendTasks: 0,
            databaseTasks: 0,
            apiTasks: 0,
            uiTasks: 0,
            taskTypes: []
        };

        tasks.forEach(task => {
            // 统计优先级
            switch (task.priority) {
                case 'high':
                    analysis.highPriority++;
                    break;
                case 'medium':
                    analysis.mediumPriority++;
                    break;
                case 'low':
                    analysis.lowPriority++;
                    break;
            }

            // 分析任务类型
            const title = task.title.toLowerCase();
            const description = task.description.toLowerCase();
            const details = task.details.toLowerCase();

            if (title.includes('frontend') || title.includes('ui') || title.includes('vue') || title.includes('react')) {
                analysis.frontendTasks++;
                analysis.taskTypes.push('frontend');
            } else if (title.includes('backend') || title.includes('api') || title.includes('server')) {
                analysis.backendTasks++;
                analysis.taskTypes.push('backend');
            } else if (title.includes('database') || title.includes('db') || title.includes('sql')) {
                analysis.databaseTasks++;
                analysis.taskTypes.push('database');
            } else if (title.includes('api') || title.includes('endpoint')) {
                analysis.apiTasks++;
                analysis.taskTypes.push('api');
            } else if (title.includes('ui') || title.includes('interface') || title.includes('component')) {
                analysis.uiTasks++;
                analysis.taskTypes.push('ui');
            }
        });

        // 去重任务类型
        analysis.taskTypes = [...new Set(analysis.taskTypes)];

        return analysis;
    }

    /**
     * 生成AI提示词
     */
    generatePrompt(taskResult, classification, taskAnalysis) {
        const project = this.currentProject;

        let prompt = `【重要】请全程使用中文回复：包括所有进度说明、计划摘要、总结和状态更新都必须用中文输出。代码注释和文档也请使用中文。

请为项目"${project.displayName}"生成代码。

项目信息：
- 项目名称: ${project.displayName}
- 项目描述: ${project.description}
- 技术栈: ${project.techStack.join(', ')}
- 项目路径: ${project.localPath}

任务分析：
- 总任务数: ${taskAnalysis.totalTasks}
- 高优先级: ${taskAnalysis.highPriority}
- 中优先级: ${taskAnalysis.mediumPriority}
- 低优先级: ${taskAnalysis.lowPriority}
- 任务类型: ${taskAnalysis.taskTypes.join(', ')}

请根据以下任务生成具体的代码实现：

`;

        // 添加任务详情
        taskResult.tasks.forEach((task, index) => {
            prompt += `任务 ${task.id}: ${task.title}
描述: ${task.description}
详细要求: ${task.details}
测试策略: ${task.testStrategy}
优先级: ${task.priority}
依赖任务: ${task.dependencies.join(', ') || '无'}

`;
        });

        prompt += `
要求：
1. 所有输出内容、注释、文档、commit信息均使用中文
2. 生成符合项目技术栈的代码
3. 代码要符合前端/后端开发规范
4. 包含必要的中文注释和文档
5. 确保代码可以正常运行
6. 按照任务优先级顺序生成
7. 考虑任务之间的依赖关系
8. 生成完整的文件结构

请使用中文回复和注释，直接在项目目录下生成代码文件，并确保代码质量。`;

        return prompt;
    }

    /**
     * 调用AI生成代码
     */
    async callAI(prompt) {
        return new Promise((resolve, reject) => {
            let command, args, spawnOptions;

            if (this.isWindows) {
                log('info', '使用PowerShell执行AI命令...');

                const powershellCommand = `
$env:http_proxy="http://127.0.0.1:62424";
$env:https_proxy="http://127.0.0.1:62424";
$env:GOOGLE_CLOUD_PROJECT="";
cd "${this.currentProject.localPath}";
qwen -m qwen3-coder-plus -y -p "${prompt.replace(/"/g, '\\"')}"`;

                command = 'powershell.exe';
                args = ['-NoLogo', '-NoProfile', '-Command', powershellCommand];
                spawnOptions = {
                    stdio: ['pipe', 'pipe', 'pipe'],
                    env: { ...process.env },
                    cwd: this.currentProject.localPath
                };
            } else {
                log('info', '使用Unix系统执行AI命令...');

                // 支持环境变量 AI_CODER_CMD 指定命令，如 "qwen" 或 "npx -y @qwen-code/qwen-code"
                const cmdEnv = process.env.AI_CODER_CMD;
                if (cmdEnv) {
                    const parts = cmdEnv.trim().split(/\s+/);
                    command = parts[0];
                    args = [...parts.slice(1), '-y', '-p', prompt];
                } else {
                    // 默认用 npx 运行，无需全局安装 qwen
                    command = 'npx';
                    args = ['-y', '@qwen-code/qwen-code', '-y', '-p', prompt];
                }
                spawnOptions = {
                    stdio: ['inherit', 'pipe', 'pipe'],
                    env: {
                        ...process.env,
                        OPENAI_API_KEY: process.env.OPENAI_API_KEY || process.env.TONGYI_API_KEY || "sk-c3ddf7d415bb492587f725ec3845a4ce",
                        OPENAI_BASE_URL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
                        OPENAI_MODEL: "qwen3-coder-plus"
                    },
                    cwd: this.currentProject.localPath
                };
            }

            log('info', `开始执行AI命令: ${command}`);
            log('info', `args: ${JSON.stringify(args)}`);
            log('info', `工作目录: ${this.currentProject.localPath}`);

            const child = spawn(command, args, spawnOptions);
            let output = '';
            let errorOutput = '';

            child.stdout.on('data', (data) => {
                const text = data.toString();
                process.stdout.write(data);
                output += text;
                if (this.onProgress) {
                    this.onProgress({ type: 'ai_output', text });
                }
            });

            child.stderr.on('data', (data) => {
                const text = data.toString();
                process.stderr.write(data);
                errorOutput += text;
                if (this.onProgress) {
                    this.onProgress({ type: 'ai_error', text });
                }
            });

            child.on('close', (code) => {
                log('info', `AI进程退出，退出码: ${code}`);

                if (code === 0) {
                    log('info', 'AI代码生成成功');
                    resolve({
                        success: true,
                        output: output,
                        errorOutput: errorOutput,
                        exitCode: code
                    });
                } else {
                    log('error', 'AI代码生成失败');
                    reject(new Error(`AI进程退出码: ${code}, 错误: ${errorOutput}`));
                }
            });

            child.on('error', (err) => {
                log('error', `启动AI进程失败: ${err.message}`);
                reject(err);
            });
        });
    }

    /**
     * 保存生成的代码
     */
    async saveGeneratedCode(codeResult, taskAnalysis) {
        try {
            // 创建代码生成记录
            const codeRecord = {
                project: this.currentProject.displayName,
                taskAnalysis,
                codeResult,
                generatedAt: new Date().toISOString(),
                status: 'generated'
            };

            // 保存到代码生成记录文件
            const recordPath = path.join(__dirname, '..', 'new', 'code-generation-record.json');
            fs.writeFileSync(recordPath, JSON.stringify(codeRecord, null, 2), 'utf8');

            log('info', `代码生成记录已保存: ${recordPath}`);

            return {
                success: true,
                recordPath,
                codeRecord
            };
        } catch (error) {
            log('error', `保存代码生成记录失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 验证生成的代码
     */
    async validateCode(saveResult) {
        try {
            const validation = {
                success: true,
                checks: [],
                errors: [],
                warnings: []
            };

            // 检查项目目录是否存在
            if (!fs.existsSync(this.currentProject.localPath)) {
                validation.errors.push('项目目录不存在');
                validation.success = false;
            } else {
                validation.checks.push('项目目录存在');
            }

            // 检查是否有新生成的文件
            const projectFiles = this.getProjectFiles();
            if (projectFiles.length > 0) {
                validation.checks.push(`发现 ${projectFiles.length} 个相关文件`);
            } else {
                validation.warnings.push('未发现新生成的文件');
            }

            // 检查代码语法（简单检查）
            const syntaxErrors = this.checkSyntax(projectFiles);
            if (syntaxErrors.length > 0) {
                validation.errors.push(...syntaxErrors);
                validation.success = false;
            } else {
                validation.checks.push('代码语法检查通过');
            }

            log('info', `代码验证完成，成功: ${validation.success}`);
            return validation;

        } catch (error) {
            log('error', `代码验证失败: ${error.message}`);
            return {
                success: false,
                error: error.message,
                checks: [],
                errors: [error.message],
                warnings: []
            };
        }
    }

    /**
     * 异步启动开发服务器
     */
    startDevServerAsync() {
        if (this.devServerProcess) {
            log('info', '开发服务器已在运行，跳过重复启动');
            return;
        }

        this.devServerFixRetryCount = 0;

        const projectRoot = this.currentProject.localPath;
        let devServerRoot = projectRoot;
        let packageJsonPath = path.join(projectRoot, 'package.json');
        if (!fs.existsSync(packageJsonPath) && fs.existsSync(projectRoot) && fs.statSync(projectRoot).isDirectory()) {
            const subdirs = fs.readdirSync(projectRoot, { withFileTypes: true })
                .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
                .map(d => d.name);
            for (const sub of subdirs) {
                const candidate = path.join(projectRoot, sub, 'package.json');
                if (fs.existsSync(candidate)) {
                    packageJsonPath = candidate;
                    devServerRoot = path.dirname(packageJsonPath);
                    log('info', `在子目录 ${sub}/ 中发现 package.json，将从此目录启动开发服务器`);
                    break;
                }
            }
        }
        if (!fs.existsSync(packageJsonPath)) {
            log('info', '项目根目录及子目录中均未找到 package.json，跳过开发服务器启动');
            return;
        }

        try {
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
            const hasDevScript = packageJson.scripts && packageJson.scripts.dev;
            
            if (!hasDevScript) {
                log('info', '项目中没有dev脚本，跳过开发服务器启动');
                return;
            }

            log('info', '检测到前端项目，异步启动开发服务器...');
            
            // 异步启动开发服务器（devServerRoot 可能为子目录）
            const rootToUse = devServerRoot;
            setTimeout(async () => {
                await this.runDevServer(rootToUse);
            }, 1000); // 延迟1秒启动，避免阻塞主流程

        } catch (error) {
            log('error', `检查package.json失败: ${error.message}`);
        }
    }

    /**
     * 从缓存恢复当前项目（刷新/重启后）
     */
    tryRestoreCurrentProjectFromCache() {
        try {
            const cachePath = path.join(__dirname, '..', 'new', 'current-project.json');
            if (!fs.existsSync(cachePath)) return false;
            const data = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
            if (data?.localPath && fs.existsSync(data.localPath)) {
                this.currentProject = data;
                log('info', `已从缓存恢复项目: ${data.displayName || data.name}`);
                return true;
            }
        } catch (e) {
            log('warn', `读取项目缓存失败: ${e.message}`);
        }
        return false;
    }

    /**
     * 运行开发服务器
     * @param {string} [projectRootOverride] 可选，覆盖项目路径（用于 package.json 在子目录的情况）
     */
    async runDevServer(projectRootOverride) {
        let projectPath = projectRootOverride ?? this.currentProject?.localPath;
        if (!projectPath && this.tryRestoreCurrentProjectFromCache()) {
            projectPath = this.currentProject?.localPath;
        }
        if (!projectPath) {
            log('error', '无法启动开发服务器: 未设置项目路径。请重新发送需求以恢复项目上下文');
            return;
        }

        log('info', `在项目目录启动开发服务器: ${projectPath}`);

        // 传入 --no-open 避免 Vite 等自动打开系统浏览器，预览应在应用内展示
        const child = spawn('npm', ['run', 'dev', '--', '--no-open'], {
            cwd: projectPath,
            stdio: ['pipe', 'pipe', 'pipe'],
            env: { ...process.env }
        });

        let errorOutput = '';
        let serverReady = false;

        child.stdout.on('data', (data) => {
            const text = data.toString();
            process.stdout.write(data);
            if (this.onProgress) {
                this.onProgress({ type: 'dev_server_output', text });
            }
            if (text.includes('Local:') || text.includes('localhost:') || text.includes('ready') || text.includes('started')) {
                serverReady = true;
                const wasFromAutoFix = this.devServerFixRetryCount > 0;
                this.devServerFixRetryCount = 0;
                log('info', `开发服务器就绪: ${text.trim()}`);
                const urlMatch = text.match(/https?:\/\/localhost:\d+/);
                if (urlMatch && this.onProgress) {
                    this.onProgress({ type: 'dev_server_ready', url: urlMatch[0] });
                    if (wasFromAutoFix) {
                        this.onProgress({ type: 'auto_fix_success', url: urlMatch[0] });
                    }
                }
            }
        });

        child.stderr.on('data', (data) => {
            const text = data.toString();
            errorOutput += text;
            process.stderr.write(data);
            if (this.onProgress) {
                this.onProgress({ type: 'dev_server_output', text });
            }
        });

        child.on('close', (code) => {
            log('info', `开发服务器进程退出，退出码: ${code}`);
            this.devServerProcess = null;
            if (this.onProgress) {
                this.onProgress({ type: 'dev_server_stopped' });
            }

            if (code !== 0 && !serverReady && errorOutput.trim()) {
                log('warn', `开发服务器启动失败(退出码:${code})，检测到错误日志`);
                this.autoFixDevServerError(errorOutput);
            }
        });

        child.on('error', (err) => {
            log('error', `启动开发服务器失败: ${err.message}`);
        });

        this.devServerProcess = child;
        log('info', '开发服务器已异步启动，不会阻塞主流程');
    }

    /**
     * 自动修复开发服务器启动错误
     * 捕获错误日志 → 调用AI修复 → 重新启动
     */
    async autoFixDevServerError(errorOutput) {
        if (this.isAutoFixing) {
            log('warn', '已有自动修复任务在执行，跳过');
            return;
        }

        this.isAutoFixing = true;
        this.devServerFixRetryCount++;

        log('info', `🔧 开始自动修复 (第${this.devServerFixRetryCount}次)...`);
        if (this.onProgress) {
            this.onProgress({
                type: 'auto_fix_start',
                retryCount: this.devServerFixRetryCount,
                maxRetries: null,
                errorOutput
            });
        }

        try {
            const fixPrompt = this.generateFixPrompt(errorOutput);

            log('info', '正在调用AI修复代码...');
            if (this.onProgress) {
                this.onProgress({ type: 'auto_fix_ai_running', retryCount: this.devServerFixRetryCount });
            }

            await this.callAI(fixPrompt);

            log('info', `✅ AI修复完成，2秒后重新启动开发服务器...`);
            if (this.onProgress) {
                this.onProgress({ type: 'auto_fix_complete', retryCount: this.devServerFixRetryCount });
            }

            setTimeout(() => {
                this.isAutoFixing = false;
                log('info', '重新启动开发服务器...');
            if (this.onProgress) {
                this.onProgress({ type: 'auto_fix_retry', retryCount: this.devServerFixRetryCount, maxRetries: null });
            }
                this.runDevServer();
            }, 2000);

        } catch (error) {
            log('error', `自动修复失败: ${error.message}`);
            this.isAutoFixing = false;
            if (this.onProgress) {
                this.onProgress({
                    type: 'auto_fix_failed',
                    retryCount: this.devServerFixRetryCount,
                    error: error.message
                });
            }
        }
    }

    /**
     * 根据错误日志生成修复提示词
     */
    generateFixPrompt(errorOutput) {
        const truncatedError = errorOutput.length > 3000
            ? errorOutput.slice(-3000)
            : errorOutput;

        return `【重要】请全程使用中文回复：包括所有进度说明、计划摘要和状态更新都必须用中文输出。

项目"${this.currentProject.displayName}"的开发服务器启动失败，请根据以下错误日志修复代码。

项目信息：
- 项目名称: ${this.currentProject.displayName}
- 项目路径: ${this.currentProject.localPath}
- 技术栈: ${this.currentProject.techStack.join(', ')}

错误日志：
\`\`\`
${truncatedError}
\`\`\`

要求：
1. 仔细分析错误原因
2. 直接修复相关文件（在项目目录中原地修改）
3. 确保修复后开发服务器可以正常启动
4. 只修复报错相关的文件，不要修改其他无关文件
5. 如果是ORM/Schema相关的错误（如Prisma），确保双向关系都已正确声明
6. 如果是依赖缺失，运行安装命令
7. 所有注释使用中文`;
    }

    /**
     * 停止开发服务器
     */
    stopDevServer() {
        if (this.devServerProcess) {
            log('info', '正在停止开发服务器...');
            this.devServerProcess.kill('SIGTERM');
            this.devServerProcess = null;
            log('info', '开发服务器已停止');
        }
    }

    /**
     * 获取项目文件列表
     */
    getProjectFiles() {
        try {
            const files = [];
            const scanDirectory = (dir, maxDepth = 3, currentDepth = 0) => {
                if (currentDepth >= maxDepth) return;

                const items = fs.readdirSync(dir);
                items.forEach(item => {
                    const fullPath = path.join(dir, item);
                    const stat = fs.statSync(fullPath);

                    if (stat.isDirectory() && !item.startsWith('.') && item !== 'node_modules') {
                        scanDirectory(fullPath, maxDepth, currentDepth + 1);
                    } else if (stat.isFile() && this.isCodeFile(item)) {
                        files.push(fullPath);
                    }
                });
            };

            scanDirectory(this.currentProject.localPath);
            return files;
        } catch (error) {
            log('error', `获取项目文件失败: ${error.message}`);
            return [];
        }
    }

    /**
     * 判断是否为代码文件
     */
    isCodeFile(filename) {
        const codeExtensions = ['.js', '.ts', '.vue', '.py', '.java', '.cpp', '.c', '.html', '.css', '.scss', '.json'];
        return codeExtensions.some(ext => filename.endsWith(ext));
    }

    /**
     * 检查代码语法
     */
    checkSyntax(files) {
        const errors = [];

        files.forEach(file => {
            try {
                const content = fs.readFileSync(file, 'utf8');

                // 简单的语法检查
                if (file.endsWith('.json')) {
                    JSON.parse(content); // 验证JSON格式
                } else if (file.endsWith('.js') || file.endsWith('.ts')) {
                    // 检查基本的JavaScript语法
                    if (content.includes('function') && !content.includes('{')) {
                        errors.push(`${file}: 函数定义可能不完整`);
                    }
                }
            } catch (error) {
                errors.push(`${file}: ${error.message}`);
            }
        });

        return errors;
    }

    /**
     * 获取生成状态
     */
    getStatus() {
        return {
            isProcessing: this.isProcessing,
            currentProject: this.currentProject?.displayName || null,
            devServerRunning: this.devServerProcess !== null,
            timestamp: new Date().toISOString()
        };
    }
} 