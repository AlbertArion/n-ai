import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// 静态文件服务
app.use(express.static(__dirname));

// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'voice-input.html'));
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
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🌐 前端服务器已启动，端口: ${PORT}`);
    console.log(`📱 访问地址: http://localhost:${PORT}`);
    console.log(`🌍 局域网访问: http://0.0.0.0:${PORT}`);
    console.log(`🎤 语音输入页面: http://localhost:${PORT}/voice-input.html`);
});

export default app;
