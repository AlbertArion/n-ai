import express from 'express';
import { WebSocketServer } from 'ws';
import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';
import { fileURLToPath } from 'url';
import { log } from './utils.js';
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
                res.json({ success: true, message: '开发服务器已停止' });
            } catch (error) {
                log('error', `停止开发服务器失败: ${error.message}`);
                res.status(500).json({ success: false, error: error.message });
            }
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
        
        try {
            const prdPath = path.join(__dirname, '..', 'new', 'prd.txt');
            const content = fs.readFileSync(prdPath, 'utf8');
            
            if (!content.trim()) {
                log('info', 'PRD文件为空，跳过处理');
                return { success: true, message: 'PRD文件为空' };
            }

            log('info', '开始分析PRD内容...');

            // 1. 分析PRD内容，判断是新增模块还是迭代
            const analysis = await this.analyzePRDContent(content);
            
            // 2. 项目分类
            const classification = this.projectClassifier.classifyRequirement(content);
            
            // 3. 生成任务
            const taskResult = await this.generateTasks(content, analysis, classification);
            
            // 4. AI编码
            const codingResult = await this.aiCoder.generateCode(taskResult, classification);

            const result = {
                success: true,
                analysis,
                classification,
                taskResult,
                codingResult,
                timestamp: new Date().toISOString()
            };

            // 广播结果给客户端
            this.broadcastToClients({
                type: 'processing_complete',
                result
            });

            log('info', 'PRD处理完成');
            return result;

        } catch (error) {
            log('error', `处理PRD更新失败: ${error.message}`);
            
            this.broadcastToClients({
                type: 'error',
                message: `处理PRD失败: ${error.message}`
            });
            
            return { success: false, error: error.message };
        } finally {
            this.isProcessing = false;
        }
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

    async generateTasks(content, analysis, classification) {
        try {
            // 使用现有的task-manager生成任务
            const { parsePRD } = await import('./task-manager.js');
            const tasksPath = path.join(__dirname, '..', 'new', 'tasks.json');
            
            await parsePRD(
                path.join(__dirname, '..', 'new', 'prd.txt'),
                tasksPath,
                null, // 让AI决定任务数量
                null  // 不使用知识库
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

    broadcastToClients(message) {
        const messageStr = JSON.stringify(message);
        this.clients.forEach((client) => {
            if (client.readyState === 1) { // WebSocket.OPEN
                client.send(messageStr);
            }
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