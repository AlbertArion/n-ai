import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';
import { fileURLToPath } from 'url';
import { log, setLogListener, clearLogListener } from './utils.js';
import ProjectClassifier from './project-classifier.js';
import PRDEnhancer from './prd-enhancer.js';
import { AICoder } from './aicoder.js';
import { CONFIG } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class PRDMonitorService {
    constructor() {
        this.app = express();
        this.wss = null;
        this.monitoredFiles = new Map();
        this.clients = new Set();
        this.fileContentCache = new Map();
        this.projectClassifier = new ProjectClassifier();
        this.prdEnhancer = new PRDEnhancer();
        this.aiCoder = new AICoder();
        this.isProcessing = false;
        
        this.setupExpress();
        this.setupWebSocket();
        this.setupFileMonitoring();
    }

    setupExpress() {
        this.app.use(cors({ origin: true }));
        this.app.use(express.json());
        this.app.use(express.static(path.join(__dirname, '..')));

        // 健康检查
        this.app.get('/health', (req, res) => {
            res.json({ 
                status: 'healthy', 
                timestamp: new Date().toISOString(),
                monitoredFiles: Array.from(this.monitoredFiles.keys()),
                connectedClients: this.clients.size
            });
        });

        // 获取PRD内容
        this.app.get('/api/prd', (req, res) => {
            try {
                const prdResult = this.prdEnhancer.getPRDContent();
                res.json(prdResult);
            } catch (error) {
                log('error', `获取PRD内容失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 获取任务文件（tasks.json）- 供前端 PRD 与任务 tab 使用
        this.app.get('/api/tasks', (req, res) => {
            try {
                const tasksPath = path.join(__dirname, '..', 'new', 'tasks.json');
                if (!fs.existsSync(tasksPath)) {
                    return res.json({ success: true, tasks: [], metadata: null, path: tasksPath });
                }
                const content = fs.readFileSync(tasksPath, 'utf8');
                const data = JSON.parse(content);
                res.json({
                    success: true,
                    tasks: data.tasks || [],
                    metadata: data.metadata || null,
                    path: tasksPath
                });
            } catch (error) {
                log('error', `获取任务文件失败: ${error.message}`);
                res.status(500).json({ success: false, error: '获取任务文件失败' });
            }
        });

        // 手动触发处理
        this.app.post('/api/process-prd', async (req, res) => {
            try {
                if (this.isProcessing) {
                    return res.status(429).json({ 
                        success: false, 
                        error: '正在处理中，请稍后重试' 
                    });
                }

                const result = await this.processPRDUpdate();
                res.json(result);
            } catch (error) {
                log('error', `手动处理PRD失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 获取项目信息
        this.app.get('/api/projects', (req, res) => {
            try {
                const projects = this.projectClassifier.getAllProjects();
                res.json({ success: true, projects });
            } catch (error) {
                log('error', `获取项目信息失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 获取AI编码器状态
        this.app.get('/api/aicoder/status', (req, res) => {
            try {
                const status = this.aiCoder.getStatus();
                res.json({ success: true, status });
            } catch (error) {
                log('error', `获取AI编码器状态失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 停止开发服务器
        this.app.post('/api/aicoder/stop-dev-server', (req, res) => {
            try {
                this.aiCoder.stopDevServer();
                this.broadcastToClients({ type: 'dev_server_stopped' });
                res.json({ success: true, message: '开发服务器已停止' });
            } catch (error) {
                log('error', `停止开发服务器失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 启动开发服务器
        this.app.post('/api/aicoder/start-dev-server', async (req, res) => {
            try {
                if (this.aiCoder.devServerProcess) {
                    return res.status(409).json({ success: false, error: '开发服务器已在运行' });
                }
                this.setupDevServerProgress();
                this.broadcastProgress('dev_server', 'running', '正在启动开发服务器...');
                await this.aiCoder.runDevServer();
                res.json({ success: true, message: '开发服务器启动中' });
            } catch (error) {
                log('error', `启动开发服务器失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
        });

        // 获取开发服务器状态
        this.app.get('/api/aicoder/dev-server-status', (req, res) => {
            const running = !!this.aiCoder.devServerProcess;
            const port = this.aiCoder.currentProject?.port || 3000;
            const projectName = this.aiCoder.currentProject?.displayName || '';
            res.json({ success: true, running, port, projectName });
        });
    }

    setupWebSocket() {
        this.wss = new WebSocketServer({ port: 4001 });

        this.wss.on('connection', (ws) => {
            log('info', 'WebSocket客户端连接');
            this.clients.add(ws);

            ws.on('message', (message) => {
                this.handleWebSocketMessage(ws, message);
            });

            ws.on('close', () => {
                log('info', 'WebSocket客户端断开连接');
                this.clients.delete(ws);
            });

            ws.on('error', (error) => {
                log('error', `WebSocket错误: ${error.message}`);
                this.clients.delete(ws);
            });
        });

        log('info', 'WebSocket服务器启动在端口 4001');
    }

    setupFileMonitoring() {
        const prdPath = path.join(__dirname, '..', 'new', 'prd.txt');
        
        // 确保目录存在
        const prdDir = path.dirname(prdPath);
        if (!fs.existsSync(prdDir)) {
            fs.mkdirSync(prdDir, { recursive: true });
        }

        // 初始化文件内容缓存
        if (fs.existsSync(prdPath)) {
            try {
                const content = fs.readFileSync(prdPath, 'utf8');
                this.fileContentCache.set(prdPath, content);
            } catch (error) {
                log('error', `读取PRD文件失败: ${error.message}`);
                this.fileContentCache.set(prdPath, '');
            }
        }

        // 设置文件监控
        const watcher = chokidar.watch(prdPath, {
            persistent: true,
            ignoreInitial: false,
            awaitWriteFinish: {
                stabilityThreshold: 1000,
                pollInterval: 100
            }
        });

        watcher.on('change', (filePath) => {
            log('info', `PRD文件变化: ${filePath}`);
            this.handlePRDChange(filePath);
        });

        watcher.on('error', (error) => {
            log('error', `监控PRD文件错误: ${error.message}`);
        });

        this.monitoredFiles.set(prdPath, watcher);
        log('info', `开始监控PRD文件: ${prdPath}`);
    }

    /**
     * 从 PRD 全文提取最新一个需求块（文件顶部，倒序存放）
     * 块之间以双分隔线 ========...======== 分隔
     * @param {string} content - PRD 全文
     * @returns {string} 最新需求块内容
     */
    extractLatestRequirement(content) {
        if (!content || !content.trim()) return '';
        // 以块开始标记为边界：多个换行 + =行 + 📅 需求时间
        // prd-enhancer 写入时块间为 \n\n\n={80}\n，原正则 \n\n={60,}\n\n 与实际不符，导致 split 返回全文
        const blocks = content.split(/\n\n+={60,}\n📅 需求时间/);
        return (blocks[0] || '').trim();
    }

    async handlePRDChange(filePath) {
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            const previousContent = this.fileContentCache.get(filePath) || '';
            
            // 更新缓存
            this.fileContentCache.set(filePath, content);
            
            // 检查内容是否有实际变化
            if (content !== previousContent && content.trim().length > 0) {
                log('info', `PRD内容有更新，开始处理...`);
                
                // 广播给所有客户端
                this.broadcastToClients({
                    type: 'prd_update',
                    content: content,
                    hasUpdate: true,
                    timestamp: new Date().toISOString()
                });

                // 处理PRD更新
                await this.processPRDUpdate();
            }
        } catch (error) {
            log('error', `处理PRD文件变化失败: ${error.message}`);
            this.broadcastToClients({
                type: 'error',
                message: `处理PRD文件失败: ${error.message}`
            });
        }
    }

    async processPRDUpdate() {
        if (this.isProcessing) {
            log('warn', 'PRD正在处理中，跳过本次更新');
            return { success: false, error: '正在处理中' };
        }

        this.isProcessing = true;

        // 注册日志监听器，将后台日志实时转发给前端
        setLogListener((level, message) => {
            this.broadcastToClients({
                type: 'workflow_log',
                level,
                message,
                timestamp: new Date().toISOString()
            });
        });
        
        try {
            const prdPath = path.join(__dirname, '..', 'new', 'prd.txt');
            const content = fs.readFileSync(prdPath, 'utf8');
            
            if (!content.trim()) {
                log('info', 'PRD文件为空，跳过处理');
                return { success: true, message: 'PRD文件为空' };
            }

            // 只取最新一个需求块进行拆解和实现
            const latestContent = this.extractLatestRequirement(content);
            if (!latestContent.trim()) {
                log('info', '无法提取有效需求块，跳过处理');
                return { success: true, message: '无法提取有效需求块' };
            }
            log('info', '仅处理最新需求块（PRD顶部）');

            // --- 工作流进度广播 ---
            this.broadcastProgress('extract_requirement', 'completed', '已提取最新需求块');

            // 快速路径：开发服务器已运行 + 用户消息是修复/调整类 → 跳过任务拆解，直接 AI 修复
            if (this.aiCoder.currentProject && this.isFollowUpFixMessage(latestContent)) {
                log('info', '检测到追问修复类消息，走轻量级修复路径');
                this.broadcastProgress('analyze_prd', 'completed', '追问修复模式：跳过任务拆解');
                this.broadcastProgress('classify_project', 'completed',
                    `使用当前项目: ${this.aiCoder.currentProject.displayName}`);
                this.broadcastProgress('generate_tasks', 'completed', '追问修复模式：跳过任务生成');
                this.broadcastProgress('ai_coding', 'running', '正在调用AI修复...');

                this.setupDevServerProgress();
                try {
                    const fixResult = await this.aiCoder.fixWithUserMessage(latestContent);
                    this.broadcastProgress('ai_coding', 'completed', 'AI修复完成');
                    this.broadcastProgress('done', 'completed', '修复处理完成');
                    this.broadcastToClients({ type: 'processing_complete', result: fixResult });
                    return fixResult;
                } catch (error) {
                    log('error', `追问修复失败: ${error.message}`);
                    this.broadcastProgress('ai_coding', 'error', `修复失败: ${error.message}`);
                    throw error;
                }
            }

            log('info', '开始分析PRD内容...');
            this.broadcastProgress('analyze_prd', 'running', '正在分析需求内容...');

            // 1. 分析PRD内容，判断是新增模块还是迭代
            const analysis = await this.analyzePRDContent(latestContent);
            this.broadcastProgress('analyze_prd', 'completed', `分析完成: ${analysis.type === 'new_module' ? '新增模块' : analysis.type === 'iteration' ? '迭代优化' : '需求分析'}`);

            // 2. 项目分类：同一聊天锁定项目优先，否则规则 + 大模型语义
            this.broadcastProgress('classify_project', 'running', '正在匹配目标项目...');
            let classification;
            let usedLockedProject = false;
            const lockedPath = path.join(__dirname, '..', 'new', 'locked-project.json');
            if (fs.existsSync(lockedPath)) {
                try {
                    const locked = JSON.parse(fs.readFileSync(lockedPath, 'utf8'));
                    fs.unlinkSync(lockedPath);
                    classification = {
                        matchedProject: locked,
                        confidence: 1,
                        reason: '同一聊天锁定项目，直接命中'
                    };
                    usedLockedProject = true;
                    log('info', `使用锁定项目: ${locked.displayName || locked.name}`);
                    this.broadcastProgress('classify_project', 'completed', `命中锁定项目: ${classification.matchedProject.displayName || classification.matchedProject.name}`);
                } catch (e) {
                    log('warn', `读取 locked-project.json 失败: ${e.message}，回退到分类`);
                    classification = await this.projectClassifier.classifyRequirement(latestContent);
                }
            }
            if (!usedLockedProject) {
                classification = await this.projectClassifier.classifyRequirement(latestContent);
                const projectName = classification.matchedProject?.displayName || '未匹配';
                const confidence = (classification.confidence * 100).toFixed(1);
                this.broadcastProgress('classify_project', 'completed', `匹配项目: ${projectName} (${confidence}%)`);
            }

            // 未匹配到项目时，在配置的根目录下新建项目目录
            if (!classification.matchedProject) {
                log('info', '未找到匹配项目，将在根目录下创建新项目并继续流程');
                const basePath = CONFIG.NEW_PROJECT_BASE_PATH;
                const projectSlug = this.generateNewProjectSlug(latestContent);
                const projectDir = path.join(basePath, projectSlug);
                if (!fs.existsSync(projectDir)) {
                    fs.mkdirSync(projectDir, { recursive: true });
                    log('info', `已创建新项目目录: ${projectDir}`);
                }
                const displayName = this.extractProjectDisplayName(latestContent);
                classification = {
                    ...classification,
                    matchedProject: {
                        name: projectSlug,
                        displayName: displayName || projectSlug,
                        description: latestContent.slice(0, 200) + (latestContent.length > 200 ? '...' : ''),
                        techStack: ['Node.js', 'TypeScript', 'Vue3'],
                        localPath: projectDir,
                        port: 3010,
                        isNewProject: true
                    }
                };
                this.broadcastProgress('classify_project', 'completed', `已创建新项目: ${displayName || projectSlug} (${projectDir})`);
            }

            // 3. 生成任务（只基于最新需求）
            this.broadcastProgress('generate_tasks', 'running', '正在拆解需求为开发任务...');
            let taskResult = await this.generateTasks(latestContent, analysis, classification);
            // 新项目时补全任务元数据中的项目信息
            if (classification.matchedProject?.isNewProject && taskResult.metadata) {
                taskResult = {
                    ...taskResult,
                    metadata: {
                        ...taskResult.metadata,
                        projectName: classification.matchedProject.displayName
                    }
                };
                const tasksPath = path.join(__dirname, '..', 'new', 'tasks.json');
                fs.writeFileSync(tasksPath, JSON.stringify({ tasks: taskResult.tasks, metadata: taskResult.metadata }, null, 2), 'utf8');
            }
            this.broadcastProgress('generate_tasks', 'completed', `已生成 ${taskResult.tasks?.length || 0} 个任务`);
            this.broadcastToClients({
                type: 'workflow_tasks_ready',
                tasks: taskResult.tasks || [],
                timestamp: new Date().toISOString()
            });

            // 4. AI编码 - 设置进度回调
            this.broadcastProgress('ai_coding', 'running', '正在调用AI生成代码...');
            this.aiCoder.onProgress = (event) => {
                if (event.type === 'ai_output') {
                    this.broadcastToClients({
                        type: 'workflow_ai_output',
                        text: event.text,
                        timestamp: new Date().toISOString()
                    });
                }
            };
            const codingResult = await this.aiCoder.generateCode(taskResult, classification);
            this.aiCoder.onProgress = null;
            this.broadcastProgress('ai_coding', 'completed', 'AI代码生成完成');

            // 5. 持久化当前项目（刷新/重启后可从缓存恢复）
            const mp = classification.matchedProject;
            if (mp?.localPath) {
                const cachePath = path.join(__dirname, '..', 'new', 'current-project.json');
                const cacheDir = path.dirname(cachePath);
                if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
                fs.writeFileSync(cachePath, JSON.stringify({
                    name: mp.name,
                    displayName: mp.displayName,
                    localPath: mp.localPath,
                    port: mp.port || 3000
                }, null, 2), 'utf8');
            }

            // 6. 自动启动开发服务器
            const port = classification.matchedProject?.port || 3000;
            this.broadcastProgress('dev_server', 'running', '正在启动开发服务器...');
            this.setupDevServerProgress();
            this.aiCoder.startDevServerAsync();
            this.broadcastToClients({
                type: 'dev_server_starting',
                port,
                projectName: classification.matchedProject?.displayName || '',
                projectPath: classification.matchedProject?.localPath || '',
                timestamp: new Date().toISOString()
            });

            const result = {
                success: true,
                analysis,
                classification,
                taskResult,
                codingResult,
                timestamp: new Date().toISOString()
            };

            this.broadcastProgress('done', 'completed', '全部处理完成');

            // 广播结果给客户端
            this.broadcastToClients({
                type: 'processing_complete',
                result
            });

            log('info', 'PRD处理完成');
            return result;

        } catch (error) {
            log('error', `处理PRD更新失败: ${error.message}`);
            
            this.broadcastProgress('error', 'error', error.message);
            this.broadcastToClients({
                type: 'error',
                message: `处理PRD失败: ${error.message}`
            });
            
            return { success: false, error: error.message };
        } finally {
            clearLogListener();
            this.isProcessing = false;
        }
    }

    /**
     * 判断用户消息是否为追问修复/微调类（而非全新需求）
     * 特征：已有项目上下文 + 消息内容为修复、调整、bug 等
     */
    isFollowUpFixMessage(content) {
        if (!this.aiCoder.currentProject) return false;

        const text = (content || '').trim();
        // 消息较短（一般修复描述不会太长）且包含修复相关关键词
        const fixKeywords = [
            '修复', '修改', '改一下', '改下', '调整', '调一下',
            'bug', 'fix', '报错', '错误', '出错', '问题',
            '不对', '不行', '不生效', '不显示', '不正确', '不工作',
            '缺少', '缺失', '缺了', '少了', '找不到', '不存在',
            '样式', '颜色', '大小', '位置', '布局', '对齐',
            '加上', '去掉', '删掉', '换成', '改为', '替换',
            '点击没反应', '页面白屏', '加载失败', '图片',
        ];
        const hasFixKeyword = fixKeywords.some(kw => text.includes(kw));
        // 短消息（< 200 字）+ 关键词命中 → 视为追问修复
        if (text.length < 200 && hasFixKeyword) return true;

        return false;
    }

    async analyzePRDContent(content) {
        // 简单的分析逻辑，可以根据需要扩展
        const lines = content.split('\n');
        const hasNewFeatures = lines.some(line => 
            line.includes('新增') || line.includes('添加') || line.includes('新功能')
        );
        const hasImprovements = lines.some(line => 
            line.includes('优化') || line.includes('改进') || line.includes('迭代')
        );

        return {
            type: hasNewFeatures ? 'new_module' : hasImprovements ? 'iteration' : 'unknown',
            hasNewFeatures,
            hasImprovements,
            lineCount: lines.length,
            contentLength: content.length
        };
    }

    /** 从未匹配的需求中生成新项目目录名（英文 slug，避免中文路径） */
    generateNewProjectSlug(requirement) {
        const timestamp = Date.now();
        // 使用 new-project-时间戳，确保跨平台兼容
        return `new-project-${timestamp}`;
    }

    /** 从需求中提取项目显示名称 */
    extractProjectDisplayName(requirement) {
        const s = (requirement || '').trim().slice(0, 30);
        if (!s) return '新项目';
        return s.replace(/\s+/g, ' ').trim() || '新项目';
    }

    async generateTasks(latestContent, analysis, classification) {
        try {
            // 使用现有的task-manager生成任务，仅传入最新需求内容
            const { parsePRD } = await import('./task-manager.js');
            const tasksPath = path.join(__dirname, '..', 'new', 'tasks.json');
            const prdPath = path.join(__dirname, '..', 'new', 'prd.txt');

            await parsePRD(
                prdPath,
                tasksPath,
                null, // 让AI决定任务数量
                null, // 不使用知识库
                latestContent // 只解析最新需求块，不读PRD全文
            );

            // 读取生成的任务
            const tasksData = JSON.parse(fs.readFileSync(tasksPath, 'utf8'));
            
            return {
                success: true,
                tasks: tasksData.tasks,
                metadata: tasksData.metadata,
                analysis
            };
        } catch (error) {
            log('error', `生成任务失败: ${error.message}`);
            throw error;
        }
    }

    handleWebSocketMessage(ws, message) {
        try {
            const data = JSON.parse(message);
            
            switch (data.type) {
                case 'get_prd':
                    const content = this.fileContentCache.get(path.join(__dirname, '..', 'new', 'prd.txt')) || '';
                    ws.send(JSON.stringify({
                        type: 'prd_content',
                        content: content,
                        hasUpdate: content.trim().length > 0
                    }));
                    break;
                    
                case 'clear_prd':
                    this.clearPRDFile();
                    break;
                    
                case 'process_prd':
                    this.processPRDUpdate();
                    break;
                    
                default:
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: '未知的消息类型'
                    }));
            }
        } catch (error) {
            log('error', `处理WebSocket消息失败: ${error.message}`);
            ws.send(JSON.stringify({
                type: 'error',
                message: '消息格式错误'
            }));
        }
    }

    clearPRDFile() {
        try {
            const prdPath = path.join(__dirname, '..', 'new', 'prd.txt');
            fs.writeFileSync(prdPath, '', 'utf8');
            this.fileContentCache.set(prdPath, '');
            
            log('info', 'PRD文件已清空');
            
            this.broadcastToClients({
                type: 'prd_cleared',
                message: 'PRD文件已清空'
            });
        } catch (error) {
            log('error', `清空PRD文件失败: ${error.message}`);
        }
    }

    setupDevServerProgress() {
        this.aiCoder.onProgress = (event) => {
            const timestamp = new Date().toISOString();

            switch (event.type) {
                case 'dev_server_output':
                    this.broadcastToClients({ type: 'dev_server_output', text: event.text, timestamp });
                    break;

                case 'dev_server_ready':
                    this.broadcastProgress('dev_server', 'completed', `开发服务器已就绪: ${event.url}`);
                    this.broadcastToClients({
                        type: 'dev_server_ready',
                        url: event.url,
                        port: this.aiCoder.currentProject?.port || 3000,
                        projectName: this.aiCoder.currentProject?.displayName || '',
                        timestamp
                    });
                    break;

                case 'auto_fix_success':
                    this.broadcastProgress('auto_fix', 'completed', `自动修复成功，开发服务器已就绪: ${event.url}`);
                    this.broadcastToClients({
                        type: 'auto_fix_success',
                        url: event.url,
                        timestamp
                    });
                    break;

                case 'dev_server_stopped':
                    this.broadcastToClients({ type: 'dev_server_stopped', timestamp });
                    break;

                case 'auto_fix_start':
                    const fixProgressMsg = event.maxRetries != null
                        ? `开发服务器启动失败，正在自动修复 (${event.retryCount}/${event.maxRetries})...`
                        : `开发服务器启动失败，正在自动修复 (第${event.retryCount}次)...`;
                    this.broadcastProgress('auto_fix', 'running', fixProgressMsg);
                    this.broadcastToClients({
                        type: 'auto_fix_start',
                        retryCount: event.retryCount,
                        maxRetries: event.maxRetries,
                        errorOutput: event.errorOutput,
                        timestamp
                    });
                    break;

                case 'auto_fix_ai_running':
                    this.broadcastProgress('auto_fix', 'running',
                        `AI正在分析并修复错误 (第${event.retryCount}次尝试)...`);
                    break;

                case 'auto_fix_complete':
                    this.broadcastProgress('auto_fix', 'running',
                        `第${event.retryCount}次修复完成，准备重新启动...`);
                    break;

                case 'auto_fix_retry':
                    this.broadcastProgress('dev_server', 'running',
                        `修复后重新启动开发服务器 (第${event.retryCount}次)...`);
                    break;

                case 'auto_fix_failed':
                    this.broadcastProgress('auto_fix', 'error',
                        `第${event.retryCount}次自动修复失败: ${event.error}`);
                    this.broadcastToClients({
                        type: 'auto_fix_failed',
                        retryCount: event.retryCount,
                        error: event.error,
                        timestamp
                    });
                    break;

                case 'auto_fix_exhausted':
                    this.broadcastProgress('auto_fix', 'error',
                        `已达最大修复次数(${event.maxRetries})，请手动检查错误`);
                    this.broadcastToClients({
                        type: 'auto_fix_exhausted',
                        retryCount: event.retryCount,
                        maxRetries: event.maxRetries,
                        errorOutput: event.errorOutput,
                        timestamp
                    });
                    break;
            }
        };
    }

    broadcastToClients(message) {
        const messageStr = JSON.stringify(message);
        this.clients.forEach((client) => {
            if (client.readyState === 1) { // WebSocket.OPEN
                client.send(messageStr);
            }
        });
    }

    /**
     * 广播工作流步骤进度
     * @param {string} step - 步骤标识
     * @param {string} status - running | completed | error
     * @param {string} message - 进度描述
     */
    broadcastProgress(step, status, message) {
        this.broadcastToClients({
            type: 'workflow_progress',
            step,
            status,
            message,
            timestamp: new Date().toISOString()
        });
    }

    start() {
        const PORT = 3002;
        this.app.listen(PORT, () => {
            log('info', `PRD监控服务启动在端口 ${PORT}`);
            log('info', `WebSocket服务启动在端口 4001`);
            log('info', `健康检查: http://localhost:${PORT}/health`);
        });
    }

    stop() {
        // 停止所有文件监控
        this.monitoredFiles.forEach((watcher) => {
            watcher.close();
        });
        
        // 关闭WebSocket服务器
        if (this.wss) {
            this.wss.close();
        }
        
        log('info', 'PRD监控服务已停止');
    }
}

export default PRDMonitorService; 