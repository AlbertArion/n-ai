# N AI 多领域AI语音增强系统

基于AI的多领域语音识别增强系统，支持医疗和ERP等多个领域的术语优化和智能项目分类。

## 🚀 功能特性

### 核心功能
- **语音识别**: 支持实时语音转文字，自动优化识别结果
- **多领域术语增强**: 基于医疗和ERP等领域知识库，智能纠正和优化专业术语
  - **医疗领域**: 支持医疗术语优化（血管介入、超声诊断、医疗管理等）
  - **ERP领域**: 支持ERP术语优化（订单管理、销售分销、生产计划、质量管理等）
- **智能领域检测**: 自动检测语音输入的领域（医疗或ERP），并使用相应的术语库进行优化
- **智能分类**: 自动识别需求类型并分类到相应项目（包括医疗项目和ERP项目）
- **PRD生成**: 自动生成产品需求文档
- **实时反馈**: 提供处理进度和服务器日志的实时反馈

### 技术特性
- **多环境支持**: 支持微信环境和网页环境
- **TTS集成**: 支持文字转语音功能
- **响应式设计**: 适配桌面和移动设备
- **实时通信**: WebSocket支持实时状态更新

## 📋 系统要求

- Node.js 16.0+
- npm 或 yarn
- 现代浏览器（Chrome、Firefox、Safari、Edge）

## 🛠️ 安装和运行

### 1. 克隆项目
```bash
git clone <repository-url>
cd niuma
```

### 2. 安装依赖
```bash
# 安装前端依赖
cd frontend
npm install

# 安装后端依赖
cd ../server
npm install
```

### 3. 配置环境变量
在 `server` 目录下创建 `.env` 文件：
```env
# 通义大模型API配置（可选）
TONGYI_API_KEY=your_tongyi_api_key
TONGYI_API_URL=https://dashscope.aliyuncs.com/api/v1/services/aigc/text2audio/speech-sambert-hifigan

# 微信TTS配置（可选）
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret
```

### 4. 启动服务
```bash
# 启动后端服务器（端口8081）
npm run voice

# 启动前端开发服务器（端口8080）
cd frontend
npm run dev
```

### 5. 访问应用
打开浏览器访问：http://localhost:8080

## 🎯 使用指南

### 语音输入
1. 点击录音按钮开始录音
2. 说话完成后再次点击停止录音
3. 系统自动将语音转换为文字
4. 自动发送给AI进行医疗术语优化和分类

### 文字输入
1. 在输入框中输入文字
2. 点击发送按钮或按 Ctrl+Enter
3. 系统自动处理并生成响应

### 查看记录
1. 点击右上角"语音记录"按钮
2. 查看历史语音识别记录
3. 点击记录可重新使用

## 🏗️ 项目结构

```
niuma/
├── frontend/                 # 前端Vue.js应用
│   ├── src/
│   │   ├── views/           # 页面组件
│   │   ├── stores/          # Pinia状态管理
│   │   ├── composables/     # 组合式函数
│   │   └── router/          # 路由配置
│   ├── public/              # 静态资源
│   └── package.json
├── server/                  # 后端Node.js服务
│   ├── voice-server.js      # 主服务器文件
│   ├── medical-speech-enhancer.js  # 语音语义增强器（保持向后兼容）
│   ├── domain-speech-enhancer.js  # 多领域语音增强器（支持医疗和ERP）
│   ├── prd-enhancer.js      # PRD文档增强器
│   ├── project-classifier.js # 项目分类器
│   └── wechat-tts.js        # 微信TTS集成
├── data/                    # 数据文件
│   ├── medical-terms.json   # 医疗术语库
│   └── erp-terms.json       # ERP术语库
└── README.md
```

## 🔧 API接口

### 语音转文字
```
POST /api/audio/transcribe
Content-Type: multipart/form-data

参数:
- audio: 音频文件
- options: 配置选项
```

### 文字转语音
```
POST /api/audio/tts
Content-Type: application/json

参数:
{
  "text": "要转换的文字",
  "options": {
    "voice": "zh-CN-XiaoxiaoNeural",
    "speed": 1.0
  }
}
```

### 语音到PRD
```
POST /api/voice-to-prd
Content-Type: application/json

参数:
{
  "text": "语音识别文字",
  "audioContext": {
    "timestamp": "2024-01-01T00:00:00Z",
    "userAgent": "浏览器信息",
    "recordingDuration": 10
  },
  "userContext": {
    "currentProject": "medical",
    "userPreferences": {
      "language": "zh-CN",
      "domain": "medical"
    }
  }
}
```

## 🎨 界面预览

### 主界面
- 现代化的聊天界面设计
- 实时语音识别状态显示
- 进度条和服务器日志反馈
- 响应式布局适配各种设备

### 侧边栏
- 语音识别历史记录
- 置信度显示
- 快速重新使用功能

## 🔍 故障排除

### 常见问题

1. **麦克风权限被拒绝**
   - 检查浏览器设置中的麦克风权限
   - 确保网站使用HTTPS协议

2. **语音识别失败**
   - 检查网络连接
   - 确认API密钥配置正确
   - 查看浏览器控制台错误信息

3. **服务器连接失败**
   - 确认后端服务器正在运行
   - 检查端口8081是否被占用
   - 查看服务器日志

### 调试模式
```bash
# 前端调试
cd frontend
npm run dev -- --debug

# 后端调试
cd server
DEBUG=* node voice-server.js
```

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 📞 联系方式

- 项目主页: [GitHub Repository]
- 问题反馈: [Issues]
- 邮箱: [your-email@example.com]

## 🙏 致谢

感谢以下开源项目的支持：
- Vue.js - 渐进式JavaScript框架
- Element Plus - Vue 3组件库
- Express.js - Node.js Web框架
- 通义大模型 - AI语音识别服务 