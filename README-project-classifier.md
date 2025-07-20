# 🎯 项目需求分类系统

这是一个智能项目需求分类系统，能够根据需求内容自动匹配到最合适的项目，并在PRD文档中插入详细的项目信息。

## ✨ 功能特性

### 🔍 智能需求分类
- **多维度匹配**: 基于项目名称、关键词、功能特性、技术栈进行智能匹配
- **匹配度评分**: 提供0-100%的匹配度评分
- **匹配原因说明**: 详细说明匹配的具体原因
- **阈值控制**: 可配置的匹配阈值，确保分类准确性

### 📝 PRD文档增强
- **自动项目信息插入**: 在需求前自动插入匹配项目的详细信息
- **时间戳记录**: 自动记录需求提交时间
- **格式化输出**: 美观的格式化输出，便于阅读和管理
- **统计信息**: 提供PRD文档的统计信息

### 🛠️ 项目管理
- **项目映射配置**: 支持自定义项目信息和关键词
- **多项目支持**: 支持5个主要项目的分类管理
- **实时更新**: 支持动态更新项目配置

## 📋 支持的项目

### 1. 🏥 血管介入智能知识平台 (agent)
- **描述**: 专为血管介入医学领域设计的现代化智能知识管理和问答平台
- **关键词**: 血管介入、智能问答、知识管理、医学知识库、产品知识库、会议管理
- **技术栈**: Vue3、TypeScript、Flask、SQLAlchemy、JWT
- **端口**: 前端8081，API 5001

### 2. 🏥 医疗健康管理平台 (allinone)
- **描述**: 基于Vue3的现代化医疗健康管理平台，提供全面的健康服务体验
- **关键词**: 医疗健康、健康管理、智能问答、医生咨询、随访管理、微信登录
- **技术栈**: Vue3、Naive UI、Vite、Markdown-it、VConsole
- **端口**: 5173

### 3. 🫀 颈动脉彩超预诊断系统 (ultras)
- **描述**: 基于AI的智能颈动脉超声诊断平台，集成图像分析、RF数据处理和栓子检测功能
- **关键词**: 颈动脉、彩超、超声诊断、AI诊断、图像分析、RF数据、栓子检测
- **技术栈**: FastAPI、OpenCV、TensorFlow、Vue3、Vite
- **端口**: 前端3000，API 8000

### 4. 📊 AI智能医疗数据库随访系统 (webfront)
- **描述**: 专为头部三甲医院设计的现代化医疗数据管理平台
- **关键词**: 医疗数据库、随访系统、多中心、数据录入、智能逻辑核查、临床决策支持
- **技术栈**: Vue3、Vite、Naive UI、Pinia、Tailwind CSS
- **端口**: 5173

### 5. 🎤 语音输入转文字应用 (niuma)
- **描述**: 支持语音输入转文字并自动添加到PRD文档的Web应用
- **关键词**: 语音输入、语音识别、转文字、PRD文档、Web应用、实时语音识别
- **技术栈**: Express、Node.js、Web Speech API、HTML5、CSS3
- **端口**: 前端3000，API 3001

## 🚀 快速开始

### 1. 安装依赖
```bash
npm install
```

### 2. 启动服务
```bash
# 启动前端服务
npm run frontend

# 启动后端服务
npm run server

# 或者同时启动
npm run dev
```

### 3. 使用API

#### 需求分类API
```bash
curl -X POST http://localhost:3001/api/classify-requirement \
  -H "Content-Type: application/json" \
  -d '{"requirement": "需要为血管介入项目添加智能问答功能"}'
```

#### 语音转文字并分类API
```bash
curl -X POST http://localhost:3001/api/voice-to-prd \
  -H "Content-Type: application/json" \
  -d '{"text": "需要为血管介入项目添加智能问答功能"}'
```

#### 获取所有项目信息
```bash
curl http://localhost:3001/api/projects
```

#### 获取PRD统计信息
```bash
curl http://localhost:3001/api/prd/stats
```

## 📁 项目结构

```
niuma/
├── project-mapping.json          # 项目映射配置文件
├── server/
│   ├── project-classifier.js     # 项目分类器
│   ├── prd-enhancer.js          # PRD文档增强器
│   ├── voice-server.js          # 语音服务器（集成分类功能）
│   └── utils.js                 # 工具函数
├── frontend/
│   └── voice-input.html         # 语音输入前端页面
├── new/
│   └── prd.txt                  # 生成的PRD文档
├── test-classifier.js           # 测试脚本
└── README-project-classifier.md # 本说明文档
```

## 🔧 配置说明

### 项目映射配置 (project-mapping.json)

```json
{
  "projects": [
    {
      "name": "agent",
      "displayName": "血管介入智能知识平台",
      "description": "项目描述",
      "keywords": ["关键词1", "关键词2"],
      "features": ["功能1", "功能2"],
      "techStack": ["技术1", "技术2"],
      "port": 8081,
      "apiPort": 5001
    }
  ],
  "mappingRules": {
    "priority": ["exactMatch", "keywordMatch", "featureMatch", "techStackMatch"],
    "thresholds": {
      "exactMatch": 1.0,
      "keywordMatch": 0.6,
      "featureMatch": 0.4,
      "techStackMatch": 0.2
    }
  }
}
```

### 匹配规则说明

1. **精确匹配 (exactMatch)**: 项目名称完全匹配，权重1.0
2. **关键词匹配 (keywordMatch)**: 需求中包含项目关键词，权重0.6
3. **功能匹配 (featureMatch)**: 需求中包含项目功能特性，权重0.4
4. **技术栈匹配 (techStackMatch)**: 需求中包含项目技术栈，权重0.2

## 🧪 测试

运行测试脚本验证功能：

```bash
node test-classifier.js
```

测试内容包括：
- 需求分类准确性测试
- PRD增强功能测试
- 项目信息获取测试
- 统计信息测试

## 📊 使用示例

### 示例1: 血管介入相关需求
**输入**: "需要为血管介入项目添加智能问答功能，支持多轮对话"

**输出**:
```
🎯 匹配项目: 血管介入智能知识平台
📊 匹配度: 3.5%
🔍 匹配原因: 关键词匹配: 血管介入, 智能问答, 多轮对话
```

### 示例2: 医疗健康相关需求
**输入**: "医疗健康管理平台需要增加微信登录功能"

**输出**:
```
🎯 匹配项目: 医疗健康管理平台
📊 匹配度: 5.7%
🔍 匹配原因: 关键词匹配: 医疗健康, 健康管理, 微信登录
```

### 示例3: 项目名称直接匹配
**输入**: "为agent项目添加会议管理功能"

**输出**:
```
🎯 匹配项目: 血管介入智能知识平台
📊 匹配度: 46.3%
🔍 匹配原因: 项目名称匹配: agent; 关键词匹配: 会议管理
```

## 🔄 API接口

### POST /api/classify-requirement
需求分类接口

**请求体**:
```json
{
  "requirement": "需求内容"
}
```

**响应**:
```json
{
  "success": true,
  "classification": {
    "matchedProject": {
      "name": "agent",
      "displayName": "血管介入智能知识平台",
      "description": "项目描述"
    },
    "confidence": 0.035,
    "reason": "匹配原因"
  }
}
```

### POST /api/voice-to-prd
语音转文字并分类接口

**请求体**:
```json
{
  "text": "语音转文字内容"
}
```

**响应**:
```json
{
  "success": true,
  "message": "语音内容已成功分类并添加到PRD文档",
  "classification": {
    "matchedProject": "血管介入智能知识平台",
    "confidence": 0.035,
    "reason": "匹配原因"
  },
  "prdPath": "/path/to/prd.txt",
  "timestamp": "2025/07/20 11:35:14"
}
```

### GET /api/projects
获取所有项目信息

**响应**:
```json
{
  "success": true,
  "projects": [
    {
      "name": "agent",
      "displayName": "血管介入智能知识平台",
      "description": "项目描述",
      "port": 8081,
      "apiPort": 5001
    }
  ]
}
```

### GET /api/prd/stats
获取PRD统计信息

**响应**:
```json
{
  "success": true,
  "stats": {
    "fileSize": 7559,
    "lineCount": 70,
    "requirementCount": 1,
    "lastModified": "2025-07-20T03:35:14.000Z"
  }
}
```

## 🎯 匹配算法

### 匹配分数计算
1. **精确匹配**: 项目名称完全匹配得1.0分
2. **关键词匹配**: 匹配关键词数量/总关键词数量 × 0.6
3. **功能匹配**: 匹配功能数量/总功能数量 × 0.4
4. **技术栈匹配**: 匹配技术数量/总技术数量 × 0.2

### 最终分数
```
最终分数 = (精确匹配分数 + 关键词匹配分数 + 功能匹配分数 + 技术栈匹配分数) / 总权重
```

## 🔧 扩展指南

### 添加新项目
1. 在 `project-mapping.json` 中添加新项目配置
2. 设置项目名称、描述、关键词、功能特性、技术栈
3. 配置端口信息
4. 重启服务使配置生效

### 自定义匹配规则
1. 修改 `mappingRules.thresholds` 中的权重值
2. 调整 `mappingRules.priority` 中的匹配优先级
3. 重启服务使配置生效

### 集成到其他系统
1. 将 `ProjectClassifier` 和 `PRDEnhancer` 类导入到其他项目
2. 调用相应的API接口
3. 处理返回的分类结果

## 📈 性能优化

### 缓存机制
- 项目映射数据在内存中缓存
- 支持动态重新加载配置
- 减少文件I/O操作

### 匹配优化
- 使用小写字符串比较提高匹配效率
- 关键词预排序优化搜索
- 避免重复计算

## 🐛 故障排除

### 常见问题

**Q: 分类结果不准确？**
A: 检查项目配置中的关键词是否准确，调整匹配阈值

**Q: PRD文件无法保存？**
A: 检查文件权限，确保目录存在且可写

**Q: API接口无响应？**
A: 检查服务器是否正常启动，端口是否被占用

### 调试模式
```bash
# 启用详细日志
DEBUG=* node server/voice-server.js
```

## 📞 技术支持

如有问题或建议，请通过以下方式联系：
- 项目Issues: [GitHub Issues](https://github.com/your-repo/issues)
- 邮箱: your-email@example.com

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

---

**感谢使用项目需求分类系统！** 🎯✨ 