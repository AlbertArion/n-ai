# 🤖 AI Agent自动需求分析编码助手 (Niuma)

> 支持语音输入转文字并自动添加到PRD文档再到代码自动生成的智能开发助手

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-0.0.1-orange.svg)](package.json)

## 📖 项目简介

Niuma是一个基于AI的智能开发助手，实现了从语音输入到代码生成的完整自动化流程。它能够：

- 🎤 **语音识别**：实时将语音转换为文字
- 📝 **PRD生成**：自动创建和更新产品需求文档
- 🎯 **项目分类**：智能识别需求所属的项目和功能模块
- 📋 **任务分解**：将PRD需求自动拆解为具体的开发任务
- 🤖 **AI编码**：基于任务描述自动生成代码

## ✨ 核心功能

### 🎤 语音输入转文字
- 基于Web Speech API的实时语音识别
- 支持中文语音识别
- 移动端适配和响应式设计
- 实时反馈和状态显示

### 📝 PRD文档管理
- 自动创建和更新PRD文档
- 智能项目分类和匹配
- 需求增强和结构化处理
- 版本控制和历史记录

### 🎯 智能项目分类
- 多维度项目匹配算法
- 支持关键词、功能、技术栈匹配
- 自动识别新增模块或迭代需求
- 项目映射配置管理

### 📋 任务分解
- AI驱动的需求分析
- 智能任务拆分和优先级排序
- 结构化任务输出
- 支持自定义任务数量

### 🤖 AI代码生成
- 基于Qwen/Gemini的代码生成
- 跨平台CLI工具集成
- 代码验证和语法检查
- 自动保存和文件管理

## 🏗️ 技术架构

### 前端技术栈
- **HTML5/CSS3**：现代化UI界面
- **JavaScript ES6+**：响应式交互
- **Web Speech API**：语音识别功能
- **WebSocket**：实时通信

### 后端技术栈
- **Node.js**：运行时环境
- **Express.js**：Web服务器框架
- **WebSocket (ws)**：实时通信
- **Chokidar**：文件监控
- **OpenAI/Qwen API**：AI模型集成

### 核心模块
```
niuma/
├── server/                 # 后端服务模块
│   ├── prd-monitor-service.js    # PRD监控服务
│   ├── aicoder.js               # AI代码生成器
│   ├── project-classifier.js    # 项目分类器
│   ├── prd-enhancer.js         # PRD增强器
│   ├── task-manager.js         # 任务管理器
│   ├── ai-server.js           # AI服务接口
│   ├── voice-server.js        # 语音服务
│   └── utils.js              # 工具函数
├── frontend/               # 前端界面
│   └── voice-input.html    # 语音输入页面
├── new/                   # 工作目录
│   ├── prd.txt           # PRD文档
│   ├── tasks.json        # 任务文件
│   └── task_*.txt        # 具体任务文件
└── project-mapping.json  # 项目映射配置
```

## 🚀 快速开始

### 环境要求
- Node.js 18.0.0 或更高版本
- npm 或 yarn 包管理器
- 支持Web Speech API的现代浏览器

### 安装依赖
```bash
# 克隆项目
git clone <repository-url>
cd niuma

# 安装依赖
npm install
```

### 配置环境
```bash
# 复制配置文件
cp .env.example .env

# 编辑配置文件
vim .env
```

### 启动服务
```bash
# 启动PRD监控服务（推荐）
npm run prd-monitor

# 或启动语音服务
npm run voice

# 或启动开发模式
npm run dev
```

## 📖 使用指南

### 1. 语音输入转PRD
1. 打开浏览器访问 `http://localhost:3000`
2. 点击麦克风按钮开始录音
3. 说出你的需求描述
4. 系统自动将语音转换为文字并保存到PRD

### 2. 自动项目分类
系统会自动分析PRD内容，匹配到相应的项目：
- 基于关键词匹配
- 功能特性匹配
- 技术栈匹配
- 项目名称匹配

### 3. 任务分解
PRD更新后，系统自动：
- 分析需求内容
- 拆解为具体任务
- 设置优先级
- 生成任务文件

### 4. AI代码生成
基于分解的任务，系统自动：
- 调用AI模型生成代码
- 保存到对应项目目录
- 进行代码验证
- 生成执行报告

## 🔧 配置说明

### 项目映射配置
编辑 `project-mapping.json` 文件来配置项目映射：

```json
{
  "name": "项目名称",
  "displayName": "显示名称",
  "description": "项目描述",
  "keywords": ["关键词1", "关键词2"],
  "features": ["功能1", "功能2"],
  "techStack": ["技术栈1", "技术栈2"],
  "port": 3000,
  "localPath": "/path/to/project"
}
```

### AI模型配置
在 `server/config.js` 中配置AI模型：

```javascript
const CONFIG = {
  model: 'qwen-max-latest',
  maxTokens: 4000,
  temperature: 0.7,
  // ... 其他配置
};
```

## 📡 API接口

### HTTP API
- `GET /health` - 健康检查
- `GET /api/prd` - 获取PRD内容
- `POST /api/process-prd` - 手动处理PRD
- `GET /api/projects` - 获取项目信息

### WebSocket API
- `get_prd` - 获取PRD内容
- `clear_prd` - 清空PRD文件
- `process_prd` - 处理PRD更新

## 🛠️ 开发指南

### 项目结构
```
niuma/
├── server/                 # 后端服务
│   ├── prd-monitor-service.js    # 主服务
│   ├── aicoder.js               # AI编码器
│   ├── project-classifier.js    # 项目分类器
│   └── ...
├── frontend/               # 前端界面
├── new/                   # 工作目录
└── tests/                 # 测试文件
```

### 添加新项目
1. 在 `project-mapping.json` 中添加项目配置
2. 运行测试验证分类准确性：
   ```bash
   npm run test-classifier
   ```

### 自定义AI模型
1. 修改 `server/config.js` 中的模型配置
2. 在 `server/ai-server.js` 中实现新的AI接口
3. 更新 `server/aicoder.js` 中的调用逻辑

## 🧪 测试

### 运行测试
```bash
# 测试项目分类器
npm run test-classifier

# 测试AI编码器
npm run aicoder

# 测试PRD监控服务
node test-niuma-preview.js
```

### 测试页面
访问 `prd-monitor-test.html` 进行交互式测试：
- 连接WebSocket服务
- 输入PRD内容
- 触发处理流程
- 查看处理结果

## 📊 监控和日志

### 日志文件
- `prd-monitor.log` - PRD监控服务日志
- 控制台输出 - 实时运行状态

### 监控指标
- PRD处理状态
- 项目分类准确率
- AI代码生成成功率
- 服务响应时间

## 🔍 故障排除

### 常见问题

1. **语音识别不工作**
   - 检查浏览器是否支持Web Speech API
   - 确认麦克风权限已授权
   - 使用HTTPS或localhost环境

2. **AI代码生成失败**
   - 检查AI模型配置
   - 确认API密钥有效
   - 查看错误日志

3. **项目分类不准确**
   - 更新 `project-mapping.json` 配置
   - 添加更多关键词和特征
   - 调整匹配阈值

### 调试模式
```bash
# 启用调试模式
DEBUG=true npm run prd-monitor

# 查看详细日志
LOG_LEVEL=debug npm run prd-monitor
```

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 ISC 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 👥 作者

- **xiaokz** - *初始工作* - [GitHub](https://github.com/xiaokz)

## 🙏 致谢

- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- [Express.js](https://expressjs.com/)
- [Qwen AI](https://qwen.ai/)
- [Gemini AI](https://ai.google.dev/)

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

- 提交 [Issue](../../issues)
- 发送邮件至：[your-email@example.com]
- 项目主页：[https://github.com/your-username/niuma]

---

⭐ 如果这个项目对你有帮助，请给它一个星标！ 