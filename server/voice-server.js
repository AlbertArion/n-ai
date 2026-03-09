import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { log } from './utils.js';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import ProjectClassifier from './project-classifier.js';
import PRDEnhancer from './prd-enhancer.js';
import MedicalSpeechEnhancer from './medical-speech-enhancer.js';
import DomainSpeechEnhancer from './domain-speech-enhancer.js';
import processDemoRoutes from './processDemoRoutes.js';
import wechatTTS from './wechat-tts.js';
import { CONFIG, validateConfig, getApiKey, isDevMode } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = CONFIG.PORT;

// 初始化项目分类器、PRD增强器和领域语音增强器
const projectClassifier = new ProjectClassifier();
const prdEnhancer = new PRDEnhancer();
const medicalSpeechEnhancer = new MedicalSpeechEnhancer(); // 保持向后兼容
const domainSpeechEnhancer = new DomainSpeechEnhancer(); // 新的多领域增强器

// 中间件 - 允许所有本地网络访问（开发环境）
app.use(cors({
    origin: function (origin, callback) {
        // 允许没有origin的请求（比如同源请求）
        if (!origin) return callback(null, true);
        
        // 允许的域名列表
        const allowedOrigins = [
            'http://localhost:8080',
            'http://127.0.0.1:8080',
            'http://192.168.1.23:8080',
            'http://192.168.1.23:8081'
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
app.use(fileUpload({
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB限制
    useTempFiles: true,
    tempFileDir: '/tmp/'
}));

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

// 音频转文字API
app.post('/api/audio/transcribe', async (req, res) => {
    try {
        if (!req.files || !req.files.audio) {
            return res.status(400).json({
                success: false,
                error: '请上传音频文件'
            });
        }

        const audioFile = req.files.audio;
        const options = req.body.options ? JSON.parse(req.body.options || '{}') : {};
        
        // 根据上传文件名推断格式（移动端 MediaRecorder 可能为 webm/mp4）
        const fn = options.audioFilename || audioFile.name || 'recording.wav';
        const ext = fn.split('.').pop()?.toLowerCase() || 'wav';
        const formatMap = { wav: 'wav', mp3: 'mp3', webm: 'opus', mp4: 'mp4', opus: 'opus', aac: 'aac', amr: 'amr' };
        options.audioFormat = formatMap[ext] || 'wav';
        
        log('info', `收到音频转文字请求，文件大小: ${audioFile.size} bytes，格式: ${options.audioFormat}`);

        // 检测环境，选择不同的TTS服务
        const userAgent = req.headers['user-agent'] || '';
        const isWeChat = /MicroMessenger/i.test(userAgent);
        
        let transcriptionResult;
        
        if (isWeChat) {
            // 微信环境使用微信TTS SDK
            transcriptionResult = await transcribeWithWeChat(audioFile, options);
        } else {
            // 网页环境使用通义大模型TTS接口
            transcriptionResult = await transcribeWithTongyi(audioFile, options);
        }

        if (!transcriptionResult.success) {
            return res.status(500).json({
                success: false,
                error: transcriptionResult.error || '语音转文字失败'
            });
        }

        // 使用领域语音增强器进行进一步优化（自动检测领域：医疗或ERP）
        const enhancedResult = await enhanceTranscriptionWithAI(transcriptionResult, options);

        res.json({
            success: true,
            transcription: enhancedResult.enhancedText || transcriptionResult.transcription,
            confidence: enhancedResult.confidence || transcriptionResult.confidence,
            language: transcriptionResult.language || 'zh-CN',
            processingStages: enhancedResult.processingStages || [],
            domainTerms: enhancedResult.domainTerms || enhancedResult.medicalTerms || [],
            domain: enhancedResult.domain || 'medical',
            classification: enhancedResult.classification || null,
            originalText: transcriptionResult.transcription
        });

    } catch (error) {
        log('error', `音频转文字处理失败: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '服务器内部错误，请稍后重试'
        });
    }
});

// 使用AI增强语音转文字结果（支持多领域：医疗和ERP）
async function enhanceTranscriptionWithAI(transcriptionResult, options) {
    try {
        log('info', '开始使用AI增强语音转文字结果');
        
        const audioContext = {
            timestamp: new Date().toISOString(),
            userAgent: options.userAgent || 'unknown',
            recordingDuration: options.recordingDuration || 0
        };

        const userContext = {
            currentProject: options.currentProject || null,
            userPreferences: {
                language: options.language || 'zh-CN',
                domain: options.domain || null // 如果未指定，将自动检测
            }
        };

        // 使用多领域语音增强器（自动检测领域或使用指定领域）
        const enhancedResult = await domainSpeechEnhancer.enhanceSpeechRecognition({
            rawText: transcriptionResult.transcription,
            audioContext,
            userContext,
            domain: options.domain || null // 如果未指定，将自动检测
        });

        if (enhancedResult.success) {
            log('info', `AI增强完成 [领域: ${enhancedResult.domain || 'auto'}], 原始文本: ${transcriptionResult.transcription.substring(0, 30)}...`);
            log('info', `增强后文本: ${enhancedResult.enhancedText.substring(0, 30)}...`);
            return enhancedResult;
        } else {
            log('warn', 'AI增强失败，返回原始结果');
            return {
                enhancedText: transcriptionResult.transcription,
                confidence: transcriptionResult.confidence,
                domain: options.domain || 'medical',
                processingStages: [
                    { stage: 'original', text: transcriptionResult.transcription }
                ]
            };
        }
    } catch (error) {
        log('error', `AI增强过程出错: ${error.message}`);
        // 返回原始结果，不中断流程
        return {
            enhancedText: transcriptionResult.transcription,
            confidence: transcriptionResult.confidence,
            domain: options.domain || 'medical',
            processingStages: [
                { stage: 'original', text: transcriptionResult.transcription }
            ]
        };
    }
}

// 文字转语音API
app.post('/api/audio/tts', async (req, res) => {
    try {
        const { text, options } = req.body;
        
        if (!text || typeof text !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的文本内容'
            });
        }

        log('info', `收到文字转语音请求: ${text.substring(0, 50)}...`);

        // 检测环境，选择不同的TTS服务
        const userAgent = req.headers['user-agent'] || '';
        const isWeChat = /MicroMessenger/i.test(userAgent);
        
        let ttsResult;
        
        if (isWeChat) {
            // 微信环境使用微信TTS SDK
            ttsResult = await ttsWithWeChat(text, options);
        } else {
            // 网页环境使用通义大模型TTS接口
            ttsResult = await ttsWithTongyi(text, options);
        }

        if (!ttsResult.success) {
            return res.status(500).json({
                success: false,
                error: ttsResult.error || '文字转语音失败'
            });
        }

        // 设置响应头
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Content-Disposition', 'attachment; filename="speech.wav"');
        
        // 发送音频数据
        res.send(ttsResult.audioBuffer);

    } catch (error) {
        log('error', `文字转语音处理失败: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '服务器内部错误，请稍后重试'
        });
    }
});

// 获取可用语音列表API
app.get('/api/audio/voices', (req, res) => {
    try {
        const userAgent = req.headers['user-agent'] || '';
        const isWeChat = /MicroMessenger/i.test(userAgent);
        
        let voices;
        
        if (isWeChat) {
            // 微信环境返回微信支持的语音列表
            try {
                wechatTTS.validateConfig();
                voices = wechatTTS.getSupportedVoices();
            } catch (error) {
                log('error', `微信配置验证失败: ${error.message}`);
                voices = [
                    { label: '女声1', value: 1, lang: 'zh_CN' },
                    { label: '男声1', value: 2, lang: 'zh_CN' },
                    { label: '女声2', value: 3, lang: 'zh_CN' },
                    { label: '男声2', value: 4, lang: 'zh_CN' }
                ];
            }
        } else {
            // 网页环境返回通义大模型支持的语音列表
            voices = [
                { label: '小冰 (女声)', value: 'zh-CN-XiaoxiaoNeural', lang: 'zh-CN' },
                { label: '云扬 (男声)', value: 'zh-CN-YunyangNeural', lang: 'zh-CN' },
                { label: '晓伊 (女声)', value: 'zh-CN-XiaoyiNeural', lang: 'zh-CN' },
                { label: '云枫 (男声)', value: 'zh-CN-YunfengNeural', lang: 'zh-CN' },
                { label: '云泽 (男声)', value: 'zh-CN-YunzeNeural', lang: 'zh-CN' },
                { label: '晓晓 (女声)', value: 'zh-CN-XiaoxuanNeural', lang: 'zh-CN' }
            ];
        }

        res.json({
            success: true,
            voices: voices
        });

    } catch (error) {
        log('error', `获取语音列表失败: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取语音列表失败'
        });
    }
});

// 语音转文字API - 多领域增强版（支持医疗和ERP领域，自动检测领域并优化识别结果和智能分类）
app.post('/api/voice-to-prd', async (req, res) => {
    try {
        const { text, audioContext, userContext, domain } = req.body;
        
        if (!text || typeof text !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的文本内容'
            });
        }

        log('info', `收到语音转文字内容: ${text.substring(0, 100)}...`);

        // 同一聊天锁定项目：若有 lockedProject 则写入，供 prd-monitor 后续直接命中
        const lockedProject = userContext?.lockedProject;
        if (lockedProject && typeof lockedProject === 'object' && lockedProject.localPath) {
            try {
                const lockedPath = path.join(__dirname, '..', 'new', 'locked-project.json');
                const dir = path.dirname(lockedPath);
                if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                fs.writeFileSync(lockedPath, JSON.stringify(lockedProject, null, 2), 'utf8');
                log('info', `已写入锁定项目: ${lockedProject.displayName || lockedProject.name}`);
            } catch (e) {
                log('warn', `写入 locked-project.json 失败: ${e.message}`);
            }
        }

        // 阶段1: 使用多领域语音增强器优化识别结果（自动检测领域或使用指定领域）
        const speechEnhancement = await domainSpeechEnhancer.enhanceSpeechRecognition({
            rawText: text,
            audioContext: audioContext,
            userContext: userContext,
            domain: domain || null // 如果未指定，将自动检测
        });

        if (!speechEnhancement.success) {
            return res.status(500).json({
                success: false,
                error: speechEnhancement.error || '语音识别增强失败'
            });
        }

        // 阶段2: 使用PRD增强器处理优化后的需求（含大模型语义分类）
        const enhancementResult = await prdEnhancer.enhanceRequirement(speechEnhancement.enhancedText);

        if (!enhancementResult.success) {
            return res.status(500).json({
                success: false,
                error: enhancementResult.error || '处理需求失败'
            });
        }

        const detectedDomain = speechEnhancement.domain || 'general';
        const message = '语音语义内容已成功优化、分类并添加到PRD文档';

        log('info', `语音识别增强完成 [领域: ${detectedDomain}], 置信度: ${speechEnhancement.confidence}`);
        log('info', `需求已成功分类并添加到PRD文件`);
        log('info', `匹配项目: ${enhancementResult.classification.matchedProject?.displayName || '无匹配'}`);
        log('info', `匹配度: ${(enhancementResult.classification.confidence * 100).toFixed(1)}%`);

        res.json({
            success: true,
            message,
            speechEnhancement: {
                originalText: speechEnhancement.originalText,
                enhancedText: speechEnhancement.enhancedText,
                confidence: speechEnhancement.confidence,
                domain: detectedDomain,
                domainTerms: speechEnhancement.domainTerms || speechEnhancement.medicalTerms || [],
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

// 获取任务文件 API（tasks.json 内容）
app.get('/api/tasks', (req, res) => {
    try {
        const tasksPath = path.join(__dirname, '..', 'new', 'tasks.json');
        if (!fs.existsSync(tasksPath)) {
            return res.json({
                success: true,
                tasks: [],
                metadata: null,
                path: tasksPath
            });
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
        log('error', `获取任务文件时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取任务文件失败'
        });
    }
});

// 项目分类API（规则 + 大模型语义）
app.post('/api/classify-requirement', async (req, res) => {
    try {
        const { requirement } = req.body;
        
        if (!requirement || typeof requirement !== 'string') {
            return res.status(400).json({
                success: false,
                error: '请提供有效的需求内容'
            });
        }

        const classification = await projectClassifier.classifyRequirement(requirement);
        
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

// 领域语音增强统计API（支持医疗和ERP）
app.get('/api/domain-speech/stats', (req, res) => {
    try {
        const stats = {
            domainTerms: domainSpeechEnhancer.getAllDomainTermsStats(),
            processingHistory: domainSpeechEnhancer.getProcessingHistory().length,
            currentContext: domainSpeechEnhancer.currentContext
        };

        res.json({
            success: true,
            stats: stats
        });

    } catch (error) {
        log('error', `获取领域语音统计时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取统计信息失败'
        });
    }
});

// 语音语义增强统计API（保持向后兼容）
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
        log('error', `获取语音语义统计时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取统计信息失败'
        });
    }
});

// 领域语音增强历史API（支持医疗和ERP）
app.get('/api/domain-speech/history', (req, res) => {
    try {
        const history = domainSpeechEnhancer.getProcessingHistory();

        res.json({
            success: true,
            history: history
        });

    } catch (error) {
        log('error', `获取领域语音历史时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取历史记录失败'
        });
    }
});

// 语音语义增强历史API（保持向后兼容）
app.get('/api/medical-speech/history', (req, res) => {
    try {
        const history = medicalSpeechEnhancer.getProcessingHistory();

        res.json({
            success: true,
            history: history
        });

    } catch (error) {
        log('error', `获取语音语义历史时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取历史记录失败'
        });
    }
});

// 设置领域语音上下文API（支持医疗和ERP）
app.post('/api/domain-speech/context', (req, res) => {
    try {
        const { context } = req.body;
        
        if (!context) {
            return res.status(400).json({
                success: false,
                error: '请提供上下文信息'
            });
        }

        domainSpeechEnhancer.setCurrentContext(context);

        res.json({
            success: true,
            message: '上下文设置成功',
            context: context
        });

    } catch (error) {
        log('error', `设置领域语音上下文时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '设置上下文失败'
        });
    }
});

// 设置语音语义上下文API（保持向后兼容）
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
        log('error', `设置语音语义上下文时出错: ${error.message}`);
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

// TTS处理函数
async function transcribeWithWeChat(audioFile, options) {
    try {
        log('info', '使用微信语音识别API进行语音转文字');
        
        // 验证微信配置
        wechatTTS.validateConfig();
        
        // 读取音频文件数据
        const audioBuffer = audioFile.data;
        
        // 调用微信语音识别API
        const result = await wechatTTS.speechToText(audioBuffer, {
            format: options.format || 'wav',
            rate: options.rate || 16000,
            channel: options.channel || 1,
            lang: options.lang || 'zh_CN'
        });
        
        if (result.success) {
            log('info', `微信语音识别成功: ${result.transcription}`);
            return result;
        } else {
            log('error', `微信语音识别失败: ${result.error}`);
            return result;
        }
        
    } catch (error) {
        log('error', `微信语音识别失败: ${error.message}`);
        return {
            success: false,
            error: `微信语音识别失败: ${error.message}`
        };
    }
}

async function transcribeWithTongyi(audioFile, options) {
    try {
        log('info', '使用通义大模型语音识别接口进行语音转文字');
        
        // 使用统一配置
        const TONGYI_API_KEY = getApiKey();
        const TONGYI_STT_URL = CONFIG.TONGYI_STT_URL;
        
        // 检查API密钥
        if (!TONGYI_API_KEY) {
            log('error', '未配置通义大模型API密钥');
            return {
                success: false,
                error: '未配置通义大模型API密钥，请在环境变量中设置TONGYI_API_KEY'
            };
        }
        
        // 将音频文件转换为base64
        const audioBuffer = audioFile.data;
        const base64Audio = audioBuffer.toString('base64');
        
        // 准备请求数据（支持 wav/mp3/opus 等，webm 用 opus）
        const format = options.audioFormat || 'wav';
        const requestData = {
            model: 'speech-translation-v1',
            input: {
                audio: base64Audio,
                format: format,
                sample_rate: 16000
            },
            parameters: {
                language: options.language || 'zh',
                task: 'transcription'
            }
        };
        
        // 调用通义大模型API
        const response = await fetch(TONGYI_STT_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${TONGYI_API_KEY}`,
                'Content-Type': 'application/json',
                'X-DashScope-SSE': 'disable'
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.output && result.output.text) {
            log('info', `通义大模型语音识别成功: ${result.output.text.substring(0, 50)}...`);
            return {
                success: true,
                transcription: result.output.text,
                confidence: result.output.confidence || 0.90,
                language: result.output.language || 'zh-CN'
            };
        } else {
            throw new Error('API返回数据格式错误');
        }
        
    } catch (error) {
        log('error', `通义大模型语音识别失败: ${error.message}`);
        
        // 如果API调用失败，返回错误而不是模拟数据
        return {
            success: false,
            error: `通义大模型语音识别失败: ${error.message}`
        };
    }
}

async function ttsWithWeChat(text, options) {
    try {
        log('info', '使用微信TTS API进行文字转语音');
        
        // 验证微信配置
        wechatTTS.validateConfig();
        
        // 调用微信TTS API
        const result = await wechatTTS.textToSpeech(text, {
            lang: options.lang || 'zh_CN',
            speed: options.speed || 1.0,
            volume: options.volume || 1.0,
            pitch: options.pitch || 1.0,
            voice: options.voice || 1,
            format: options.format || 'mp3'
        });
        
        if (result.success) {
            log('info', `微信TTS转换成功: ${text.substring(0, 50)}...`);
            return result;
        } else {
            log('error', `微信TTS转换失败: ${result.error}`);
            return result;
        }
        
    } catch (error) {
        log('error', `微信TTS转换失败: ${error.message}`);
        return {
            success: false,
            error: `微信TTS转换失败: ${error.message}`
        };
    }
}

async function ttsWithTongyi(text, options) {
    try {
        log('info', '使用通义大模型TTS接口进行文字转语音');
        
        // 使用统一配置
        const TONGYI_API_KEY = getApiKey();
        const TONGYI_TTS_URL = CONFIG.TONGYI_TTS_URL;
        
        // 检查API密钥
        if (!TONGYI_API_KEY) {
            log('error', '未配置通义大模型API密钥');
            return {
                success: false,
                error: '未配置通义大模型API密钥，请在环境变量中设置TONGYI_API_KEY'
            };
        }
        
        // 准备请求数据
        const requestData = {
            model: 'speech-sambert-hifigan',
            input: {
                text: text
            },
            parameters: {
                voice: options.voice || 'zh-CN-XiaoxiaoNeural',
                speed: options.speed || 1.0,
                pitch: options.pitch || 1.0,
                volume: options.volume || 1.0
            }
        };
        
        // 调用通义大模型TTS API
        const response = await fetch(TONGYI_TTS_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${TONGYI_API_KEY}`,
                'Content-Type': 'application/json',
                'X-DashScope-SSE': 'disable'
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
        }
        
        // 获取音频数据
        const audioBuffer = await response.arrayBuffer();
        
        log('info', `通义大模型TTS转换成功: ${text.substring(0, 50)}...`);
        
        return {
            success: true,
            audioBuffer: Buffer.from(audioBuffer)
        };
        
    } catch (error) {
        log('error', `通义大模型TTS转语音失败: ${error.message}`);
        
        // 如果API调用失败，返回错误而不是模拟数据
        return {
            success: false,
            error: `通义大模型TTS转语音失败: ${error.message}`
        };
    }
}

// 启动服务器
app.listen(PORT, () => {
    log('info', `🚀 语音服务器已启动，端口: ${PORT}`);
    log('info', `🔗 访问地址: http://${CONFIG.HOST}:${PORT}`);
    log('info', `📱 前端页面: http://localhost:8080`);
    
    // 验证配置
    validateConfig();
});

export default app; 