import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { log } from './utils.js';
import cors from 'cors';
import ProjectClassifier from './project-classifier.js';
import PRDEnhancer from './prd-enhancer.js';
import processDemoRoutes from './processDemoRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// 初始化项目分类器和PRD增强器
const projectClassifier = new ProjectClassifier();
const prdEnhancer = new PRDEnhancer();

// 中间件 - 允许所有本地网络访问（开发环境）
app.use(cors({
    origin: function (origin, callback) {
        // 允许没有origin的请求（比如同源请求）
        if (!origin) return callback(null, true);
        
        // 允许的域名列表
        const allowedOrigins = [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://192.168.1.23:3000',
            'http://192.168.1.23:3001'
        ];
        
        // 允许所有192.168.x.x的本地网络访问
        if (origin.match(/^http:\/\/192\.168\.\d+\.\d+:\d+$/)) {
            return callback(null, true);
        }
        
        // 检查是否在允许列表中
        if (allowedOrigins.indexOf(origin) !== -1) {
            return callback(null, true);
        }
        
        callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));
app.use(express.json());

// 日志中间件
app.use((req, res, next) => {
    log('info', `${req.method} ${req.path} - ${new Date().toISOString()}`);
    next();
});

// 静态文件服务
app.use(express.static(path.join(__dirname, '..')));
app.use('/process-demo', express.static(path.join(__dirname, '..', 'src', 'process-demo')));

// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'voice-input.html'));
});

// Process Demo模块路由
app.get('/process-demo', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'src', 'process-demo', 'index.html'));
});
app.use('/process-demo/api', processDemoRoutes);

// 语音转文字API - 增强版（支持项目分类）
app.post('/api/voice-to-prd', async (req, res) => {
    try {
        const { text } = req.body;
        
        if (!text || typeof text !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的文本内容'
            });
        }

        log('info', `收到语音转文字内容: ${text.substring(0, 100)}...`);

        // 使用PRD增强器处理需求
        const enhancementResult = prdEnhancer.enhanceRequirement(text);

        if (!enhancementResult.success) {
            return res.status(500).json({
                success: false,
                error: enhancementResult.error || '处理需求失败'
            });
        }

        log('info', `需求已成功分类并添加到PRD文件`);
        log('info', `匹配项目: ${enhancementResult.classification.matchedProject?.displayName || '无匹配'}`);
        log('info', `匹配度: ${(enhancementResult.classification.confidence * 100).toFixed(1)}%`);

        res.json({
            success: true,
            message: '语音内容已成功分类并添加到PRD文档',
            classification: {
                matchedProject: enhancementResult.classification.matchedProject?.displayName || '无匹配项目',
                projectDescription: enhancementResult.classification.matchedProject?.description || '暂无项目简介',
                preview: enhancementResult.classification.matchedProject?.preview || null,
                localPath: enhancementResult.classification.matchedProject?.localPath || null,
                confidence: enhancementResult.classification.confidence,
                reason: enhancementResult.classification.reason
            },
            prdPath: enhancementResult.saveResult.filePath,
            timestamp: new Date().toLocaleString('zh-CN')
        });

    } catch (error) {
        log('error', `处理语音转文字请求时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '服务器内部错误，请稍后重试'
        });
    }
});

// 获取PRD内容API
app.get('/api/prd', (req, res) => {
    try {
        const prdResult = prdEnhancer.getPRDContent();
        
        if (!prdResult.success) {
            return res.status(500).json({
                success: false,
                error: prdResult.error || '获取PRD内容失败'
            });
        }

        res.json({
            success: true,
            content: prdResult.content,
            path: prdResult.path
        });

    } catch (error) {
        log('error', `获取PRD内容时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取PRD内容失败'
        });
    }
});

// 项目分类API
app.post('/api/classify-requirement', (req, res) => {
    try {
        const { requirement } = req.body;
        
        if (!requirement || typeof requirement !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的需求内容'
            });
        }

        const classification = projectClassifier.classifyRequirement(requirement);
        
        res.json({
            success: true,
            classification: classification
        });

    } catch (error) {
        log('error', `项目分类时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '项目分类失败'
        });
    }
});

// 获取所有项目信息API
app.get('/api/projects', (req, res) => {
    try {
        const projects = projectClassifier.getAllProjects();
        
        res.json({
            success: true,
            projects: projects
        });

    } catch (error) {
        log('error', `获取项目信息时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取项目信息失败'
        });
    }
});

// 获取PRD统计信息API
app.get('/api/prd/stats', (req, res) => {
    try {
        const stats = prdEnhancer.getPRDStats();
        
        if (!stats.success) {
            return res.status(500).json({
                success: false,
                error: stats.error || '获取统计信息失败'
            });
        }

        res.json({
            success: true,
            stats: stats.stats
        });

    } catch (error) {
        log('error', `获取PRD统计信息时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取统计信息失败'
        });
    }
});

// Process Demo模块路由
app.get('/process-demo', (req, res) => {
    const filePath = path.join(__dirname, '..', 'src', 'process-demo', 'index.html');
    console.log('Attempting to serve file:', filePath);
    res.sendFile(filePath, (err) => {
        if (err) {
            console.error('Error serving file:', err);
            res.status(500).json({
                success: false,
                error: '无法提供文件'
            });
        }
    });
});
app.use('/process-demo/api', processDemoRoutes);

// 清空PRD文档API
app.delete('/api/prd', (req, res) => {
    try {
        const clearResult = prdEnhancer.clearPRD();
        
        if (!clearResult.success) {
            return res.status(500).json({
                success: false,
                error: clearResult.error || '清空PRD文档失败'
            });
        }

        res.json({
            success: true,
            message: clearResult.message
        });

    } catch (error) {
        log('error', `清空PRD文档时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '清空PRD文档失败'
        });
    }
});

// 健康检查API
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 错误处理中间件
app.use((err, req, res, next) => {
    log('error', `服务器错误: ${err.message}`);
    res.status(500).json({
        success: false,
        error: '服务器内部错误'
    });
});

// 404处理
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: '接口不存在'
    });
});

// 启动服务器
app.listen(PORT, () => {
    log('info', `🚀 前端服务器已启动，端口: ${PORT}`);
    log('info', `🔗 访问地址: http://localhost:${PORT}`);
    log('info', `📱 前端页面: http://localhost:3000`);
});

export default app; 