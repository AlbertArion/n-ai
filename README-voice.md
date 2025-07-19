# 🎤 语音输入转文字应用

这是一个支持语音输入转文字并自动添加到PRD文档的Web应用。

## ✨ 功能特性

- 🎤 **实时语音识别**: 使用浏览器原生语音识别API
- 📱 **移动端适配**: 响应式设计，完美适配手机和平板
- 🎨 **现代UI**: 简洁美观的界面设计
- 📝 **自动保存**: 语音内容自动添加到PRD文档
- ⚡ **实时反馈**: 录音状态和操作结果实时显示

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动服务器

#### 方法一：使用启动脚本（推荐）

**macOS/Linux:**
```bash
./start-voice.sh
```

**Windows:**
```cmd
start-voice.bat
```

#### 方法二：使用npm命令

```bash
npm run voice
```

或者

```bash
npm run dev
```

### 3. 访问应用

打开浏览器访问: http://localhost:3000

## 📱 使用说明

### 语音输入
1. 点击红色的录音按钮开始录音
2. 说话时按钮会显示录音状态（红色脉冲动画）
3. 语音会实时转换为文字显示在文本框中
4. 再次点击按钮停止录音

### 发送到PRD
1. 录音完成后，文字会自动显示在文本框中
2. 可以手动编辑文字内容
3. 点击"发送到PRD"按钮将内容保存到PRD文档
4. 系统会自动添加时间戳并保存到PRD文件

### 其他功能
- **清空**: 清空文本框内容
- **实时状态**: 显示当前录音状态和操作结果

## 🔧 API接口

### POST /api/voice-to-prd
将语音转文字的内容添加到PRD文档

**请求体:**
```json
{
  "text": "语音转文字的内容"
}
```

**响应:**
```json
{
  "success": true,
  "message": "语音内容已成功添加到PRD文档",
  "prdPath": "new/prd.txt",
  "timestamp": "2024-01-01 12:00:00"
}
```

### GET /api/prd
获取PRD文档内容

**响应:**
```json
{
  "success": true,
  "content": "PRD文档内容",
  "path": "new/prd.txt"
}
```

### GET /api/health
健康检查接口

**响应:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "uptime": 123.456
}
```

## 📁 文件结构

```
niuma/
├── voice-input.html          # 语音输入页面
├── server/
│   ├── voice-server.js       # Express服务器
│   ├── utils.js              # 工具函数
│   └── config.js             # 配置文件
├── new/
│   └── prd.txt               # PRD文档（自动创建）
├── start-voice.sh            # macOS/Linux启动脚本
├── start-voice.bat           # Windows启动脚本
├── README-voice.md           # 使用说明
└── package.json
```

## 🌐 浏览器兼容性

- ✅ Chrome 25+
- ✅ Safari 14.1+
- ✅ Firefox 44+
- ✅ Edge 79+

**注意**: 语音识别功能需要HTTPS环境或localhost

## 🔒 安全说明

- 语音识别使用浏览器原生API，数据不会上传到第三方服务
- 语音内容仅保存在本地PRD文件中
- 建议在生产环境中使用HTTPS

## 🐛 故障排除

### 语音识别不工作
1. 检查浏览器是否支持语音识别
2. 确保允许麦克风权限
3. 检查是否在HTTPS或localhost环境下

### 无法保存到PRD
1. 检查服务器是否正常运行
2. 检查文件权限
3. 查看服务器日志

## 📝 更新日志

### v1.0.0
- 初始版本发布
- 支持语音输入转文字
- 自动保存到PRD文档
- 移动端适配

## 🤝 贡献

欢迎提交Issue和Pull Request！

## �� 许可证

ISC License 