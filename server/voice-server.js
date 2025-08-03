import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { log } from './utils.js';
import cors from 'cors';
import ProjectClassifier from './project-classifier.js';
import PRDEnhancer from './prd-enhancer.js';
import MedicalSpeechEnhancer from './medical-speech-enhancer.js';
import processDemoRoutes from './processDemoRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// 初始化项目分类器、PRD增强器和医疗语音增强器
const projectClassifier = new ProjectClassifier();
const prdEnhancer = new PRDEnhancer();
const medicalSpeechEnhancer = new MedicalSpeechEnhancer();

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

// 语音转文字API - 医疗增强版（支持大模型优化和智能分类）
app.post('/api/voice-to-prd', async (req, res) => {
    try {
        const { text, audioContext, userContext } = req.body;
        
        if (!text || typeof text !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的文本内容'
            });
        }

        log('info', `收到语音转文字内容: ${text.substring(0, 100)}...`);

        // 阶段1: 使用医疗语音增强器优化识别结果
        const speechEnhancement = await medicalSpeechEnhancer.enhanceSpeechRecognition({
            rawText: text,
            audioContext: audioContext,
            userContext: userContext,
            domain: 'medical'
        });

        if (!speechEnhancement.success) {
            return res.status(500).json({
                success: false,
                error: speechEnhancement.error || '语音识别增强失败'
            });
        }

        // 阶段2: 使用PRD增强器处理优化后的需求
        const enhancementResult = prdEnhancer.enhanceRequirement(speechEnhancement.enhancedText);

        if (!enhancementResult.success) {
            return res.status(500).json({
                success: false,
                error: enhancementResult.error || '处理需求失败'
            });
        }

        log('info', `医疗语音识别增强完成，置信度: ${speechEnhancement.confidence}`);
        log('info', `需求已成功分类并添加到PRD文件`);
        log('info', `匹配项目: ${enhancementResult.classification.matchedProject?.displayName || '无匹配'}`);
        log('info', `匹配度: ${(enhancementResult.classification.confidence * 100).toFixed(1)}%`);

        res.json({
            success: true,
            message: '医疗语音内容已成功优化、分类并添加到PRD文档',
            speechEnhancement: {
                originalText: speechEnhancement.originalText,
                enhancedText: speechEnhancement.enhancedText,
                confidence: speechEnhancement.confidence,
                medicalTerms: speechEnhancement.medicalTerms,
                processingStages: speechEnhancement.processingStages
            },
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
        log('error', `处理医疗语音转文字请求时出错: ${error.message}`);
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

// 医疗语音增强统计API
app.get('/api/medical-speech/stats', (req, res) => {
    try {
        const stats = {
            medicalTerms: medicalSpeechEnhancer.getMedicalTermsStats(),
            processingHistory: medicalSpeechEnhancer.getProcessingHistory().length,
            currentContext: medicalSpeechEnhancer.currentContext
        };

        res.json({
            success: true,
            stats: stats
        });

    } catch (error) {
        log('error', `获取医疗语音统计时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取统计信息失败'
        });
    }
});

// 医疗语音增强历史API
app.get('/api/medical-speech/history', (req, res) => {
    try {
        const history = medicalSpeechEnhancer.getProcessingHistory();

        res.json({
            success: true,
            history: history
        });

    } catch (error) {
        log('error', `获取医疗语音历史时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取历史记录失败'
        });
    }
});

// 设置医疗语音上下文API
app.post('/api/medical-speech/context', (req, res) => {
    try {
        const { context } = req.body;
        
        if (!context) {
            return res.status(400).json({
                success: false,
                error: '请提供上下文信息'
            });
        }

        medicalSpeechEnhancer.setCurrentContext(context);

        res.json({
            success: true,
            message: '上下文设置成功',
            context: context
        });

    } catch (error) {
        log('error', `设置医疗语音上下文时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '设置上下文失败'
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