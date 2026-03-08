# N AI Agentic AI Coding 流程说明

## 一、整体概览

N AI Agentic AI Coding 是一套从**语音/文本输入**到**自动生成代码并启动预览**的端到端 AI 编程流程。用户通过语音或文字描述需求，系统自动完成需求理解、项目匹配、任务拆解、代码生成和开发服务器启动。

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│ 语音/文本   │ ──► │ 领域增强    │ ──► │ PRD 增强    │ ──► │ PRD 文件    │
│ 输入       │     │ 与分类      │     │ 写入        │     │ 监控        │
└─────────────┘     └─────────────┘     └─────────────┘     └──────┬──────┘
                                                                   │
                    ┌──────────────────────────────────────────────┘
                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    PRD 监控服务 (prd-monitor-service)                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ 提取需求 │─►│ 分析PRD  │─►│ 匹配项目 │─►│ 生成任务 │─►│ AI 编码  │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  └────┬─────┘  │
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 未匹配项目？ ──► 提前结束，返回结果                                │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                        │
│  ┌──────────┐                                                          │
│  │ 启动开发 │ ◄───────────────────────────────────────────────────────┘
│  │ 服务器   │
│  └──────────┘
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 二、详细流程

### 阶段一：输入与需求入库

| 步骤 | 说明 | 涉及模块 |
|------|------|----------|
| **1. 语音/文本输入** | 用户通过前端输入语音或文字描述需求 | `VoiceInput.vue` |
| **2. 语音转文字**（可选） | 若为语音，调用 `POST /api/audio/transcribe` 转文字 | `voice-server.js` |
| **3. 领域语音增强** | 使用 `domain-speech-enhancer` 优化识别结果、纠正专业术语、检测领域（医疗/ERP/通用） | `domain-speech-enhancer.js` |
| **4. 需求分类** | 使用 `project-classifier`（规则 + qwen-turbo 大模型语义理解）匹配目标项目，计算置信度 | `project-classifier.js` |
| **5. PRD 增强写入** | 使用 `prd-enhancer` 将需求与分类结果写入 `new/prd.txt` | `prd-enhancer.js` |

**接口**：`POST /api/voice-to-prd`

---

### 阶段二：PRD 监控与自动处理

当 `new/prd.txt` 被写入或修改时，`PRDMonitorService` 通过 `chokidar` 监听到变化并触发 `processPRDUpdate()`。

### 工作流步骤（与前端 STEP_LABELS 对应）

| 步骤 ID | 步骤名称 | 说明 | 备注 |
|---------|----------|------|------|
| `extract_requirement` | 📋 提取最新需求 | 从 PRD 全文按 `========` 分隔提取最新一个需求块 | 仅处理顶部最新块 |
| `analyze_prd` | 🔍 分析需求内容 | 判断需求类型（新增模块 / 迭代优化） | 基于关键词简单分析 |
| `classify_project` | 🎯 匹配目标项目 | 调用 `project-classifier`（规则 + LLM 语义）匹配项目 | **若未匹配，提前结束，不执行后续步骤** |
| `generate_tasks` | 📝 AI 拆解任务 | 调用 `task-manager.parsePRD`，由大模型拆解为开发任务 | 写入 `new/tasks.json` |
| `ai_coding` | 🤖 AI 代码生成 | 调用 `AICoder.generateCode`，验证项目路径、分析任务、生成提示词、调用 AI、保存代码、验证 | `aicoder.js` |
| `dev_server` | 🖥️ 启动开发服务器 | 在匹配项目目录执行 `npm run dev` 等命令 | 异步启动 |
| `done` | ✅ 全部完成 | 广播 `processing_complete` 给前端 | - |
| `error` | ❌ 处理出错 | 任意步骤失败时触发 | - |

---

### 阶段三：AI 编码器内部流程

`AICoder.generateCode()` 内部步骤：

1. **验证项目路径**：检查 `classification.matchedProject.localPath` 是否存在  
2. **分析任务类型**：解析 `tasks.json` 中的任务类型（前端/后端/数据库等）  
3. **生成 AI 提示词**：组合需求、项目上下文、技术栈信息  
4. **调用大模型**：通过 `ai-server` 调用 Qwen/Gemini 等生成代码  
5. **保存生成代码**：根据任务类型写入对应文件  
6. **代码验证**：运行 lint 或基本校验  

---

## 三、关键分支逻辑

### 未匹配项目时的提前结束

当 `classify_project` 完成后，若 `classification.matchedProject === null`：

- 不再执行：生成任务、AI 编码、启动开发服务器  
- 广播 `processing_complete`，其中 `noMatch: true`  
- 返回结果：`未找到匹配项目，请检查需求描述或联系开发团队确认项目归属`  

---

## 四、服务与端口

| 服务 | 端口 | 说明 |
|------|------|------|
| 前端 | 8080 | Vue 应用，语音输入与工作流展示 |
| 语音/PRD 后端 | 8081 | `voice-server.js`，语音转文字、voice-to-PRD |
| PRD 监控与 AI 编码 | 3002 (HTTP) / 4001 (WebSocket) | `prd-monitor-service.js`，PRD 处理与工作流进度 |

**启动方式**：

- 语音 + 前端：`./start-voice-input.sh`  
- PRD 监控 + AI 编码：`./start-prd-monitor.js`  

---

## 五、数据流

```
用户输入
    │
    ▼
voice-server: /api/voice-to-prd
    │
    ├─► domain-speech-enhancer（领域增强）
    ├─► project-classifier（项目匹配）
    └─► prd-enhancer（写入 new/prd.txt）
            │
            ▼
prd-monitor: chokidar 监听到 prd.txt 变化
            │
            ▼
processPRDUpdate()
    │
    ├─► extractLatestRequirement
    ├─► analyzePRDContent
    ├─► projectClassifier.classifyRequirement
    ├─► [未匹配] → 提前结束
    └─► [已匹配] 继续
            │
            ├─► task-manager.parsePRD → new/tasks.json
            ├─► AICoder.generateCode
            └─► aiCoder.startDevServerAsync
                    │
                    ▼
WebSocket (4001) 广播 workflow_progress / processing_complete
                    │
                    ▼
前端 VoiceInput.vue 更新工作流状态与预览
```

---

## 六、主要文件索引

| 文件 | 职责 |
|------|------|
| `frontend/src/views/VoiceInput.vue` | 语音/文本输入、工作流进度展示、PRD 预览 |
| `server/voice-server.js` | 语音接口、`/api/voice-to-prd` |
| `server/domain-speech-enhancer.js` | 领域语音增强 |
| `server/prd-enhancer.js` | PRD 增强与写入 |
| `server/project-classifier.js` | 项目分类与匹配 |
| `server/prd-monitor-service.js` | PRD 监控与工作流编排 |
| `server/task-manager.js` | 任务拆解，调用大模型 |
| `server/aicoder.js` | AI 代码生成与开发服务器启动 |
| `project-mapping.json` | 项目与关键词映射配置 |
