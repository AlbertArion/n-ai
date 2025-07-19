import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { log } from './utils.js';
import cors from 'cors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// 日志中间件
app.use((req, res, next) => {
    log('info', `${req.method} ${req.path} - ${new Date().toISOString()}`);
    next();
});

// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'voice-input.html'));
});

// 语音转文字API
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

        // 查找PRD文件
        const prdFiles = [
            'new/prd.txt',
            'txt/prd.txt',
            'prd.txt'
        ];

        let prdPath = null;
        for (const file of prdFiles) {
            if (fs.existsSync(path.join(__dirname, '..', file))) {
                prdPath = file;
                break;
            }
        }

        if (!prdPath) {
            // 如果PRD文件不存在，创建一个新的
            prdPath = 'new/prd.txt';
            const prdDir = path.dirname(path.join(__dirname, '..', prdPath));
            if (!fs.existsSync(prdDir)) {
                fs.mkdirSync(prdDir, { recursive: true });
            }
        }

        const fullPrdPath = path.join(__dirname, '..', prdPath);
        
        // 读取现有PRD内容
        let prdContent = '';
        if (fs.existsSync(fullPrdPath)) {
            prdContent = fs.readFileSync(fullPrdPath, 'utf-8');
        }

        // 添加时间戳和语音内容
        const timestamp = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        const voiceEntry = `
## 语音输入 - ${timestamp}

${text}

---
`;

        // 将语音内容添加到PRD文件末尾
        const updatedContent = prdContent + voiceEntry;
        fs.writeFileSync(fullPrdPath, updatedContent, 'utf-8');

        log('info', `语音内容已成功添加到PRD文件: ${prdPath}`);

        res.json({
            success: true,
            message: '语音内容已成功添加到PRD文档',
            prdPath: prdPath,
            timestamp: timestamp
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
        const prdFiles = [
            'new/prd.txt',
            'txt/prd.txt',
            'prd.txt'
        ];

        let prdContent = '';
        let prdPath = null;

        for (const file of prdFiles) {
            const fullPath = path.join(__dirname, '..', file);
            if (fs.existsSync(fullPath)) {
                prdContent = fs.readFileSync(fullPath, 'utf-8');
                prdPath = file;
                break;
            }
        }

        res.json({
            success: true,
            content: prdContent,
            path: prdPath
        });

    } catch (error) {
        log('error', `获取PRD内容时出错: ${error.message}`);
        res.status(500).json({
            success: false,
            error: '获取PRD内容失败'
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
    log('info', `🚀 语音输入API服务器已启动，端口: ${PORT}`);
    log('info', `🔗 API地址: http://localhost:${PORT}`);
    log('info', `📱 前端页面: http://localhost:3000`);
});

export default app; 