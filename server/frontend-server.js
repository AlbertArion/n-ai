import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { log } from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// 静态文件服务
app.use(express.static(path.join(__dirname, '..')));

// 日志中间件
app.use((req, res, next) => {
    log('info', `前端请求: ${req.method} ${req.path} - ${new Date().toISOString()}`);
    next();
});

// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'voice-input.html'));
});

// 健康检查
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'frontend',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 启动服务器
app.listen(PORT, () => {
    log('info', `🌐 前端服务器已启动，端口: ${PORT}`);
    log('info', `📱 访问地址: http://localhost:${PORT}`);
    log('info', `🎤 语音输入页面: http://localhost:${PORT}/voice-input.html`);
    log('info', `🔗 API服务器: http://localhost:3001`);
});

export default app; 