<template>
  <div class="chat-page">
    <!-- 背景粒子效果 -->
    <div class="bg-particles">
      <div class="particle" v-for="i in 20" :key="i" :style="particleStyle(i)"></div>
    </div>

    <!-- 侧边栏抽屉：不同对话会话列表 -->
    <el-drawer v-model="sidebarVisible" direction="ltr" size="320px" :with-header="false">
      <div class="sidebar-content">
        <div class="sidebar-header">
          <div class="sidebar-header-left">
            <h3>历史对话 <span class="count-badge">{{ conversations.length }}</span></h3>
            <el-button size="small" @click="clearAllConversations" class="btn-ghost-danger">
              <el-icon><Delete /></el-icon>
              清空
            </el-button>
          </div>
          <el-button size="small" text class="sidebar-close" @click="sidebarVisible = false">
            <el-icon><Close /></el-icon>
          </el-button>
        </div>
        <div class="sidebar-chat-list">
          <div v-if="conversations.length === 0" class="chat-empty">
            <div class="empty-icon">💬</div>
            <p>暂无对话</p>
          </div>
          <div
            v-for="conv in sortedConversations"
            :key="conv.id"
            class="sidebar-chat-item"
            :class="{ active: currentConversationId === conv.id }"
            @click="selectConversation(conv.id)"
          >
            <div class="chat-item-main">
              <div class="chat-content">
                <div class="chat-text">{{ conv.title }}</div>
              </div>
              <div class="chat-time">{{ formatConversationTime(conv.createdAt) }}</div>
            </div>
            <el-button
              type="danger"
              link
              size="small"
              class="chat-item-delete"
              @click.stop="deleteConversation(conv.id)"
            >
              <el-icon><Delete /></el-icon>
            </el-button>
          </div>
        </div>
      </div>
    </el-drawer>

    <!-- 预览抽屉：移动端从下方弹出，web 端从右侧滑出 -->
    <el-drawer
      v-model="previewDrawerVisible"
      title="预览"
      :direction="previewDrawerDirection"
      :size="previewDrawerSizeComputed"
      :class="['preview-drawer', { 'preview-drawer--mobile': isMobile }]"
    >
      <div class="preview-drawer-inner">
        <div
          v-if="!isMobile"
          class="preview-drawer-resize-handle"
          title="拖拽调整宽度"
          @mousedown.prevent="onPreviewResizeStart"
        ></div>
      <div class="preview-drawer-content">
        <el-tabs v-model="previewDrawerTab" class="preview-tabs">
          <el-tab-pane label="工作流与日志" name="workflow">
            <div class="workflow-drawer-panel">
              <div v-if="!latestWorkflowForDrawer" class="workflow-drawer-empty">
                <p>暂无工作流数据</p>
                <p class="hint">发送需求后，工作流进度将在此展示</p>
              </div>
              <template v-else>
                <div class="workflow-drawer-steps">
                  <div
                    v-for="step in latestWorkflowForDrawer.steps"
                    :key="step._uniqKey || step.id"
                    class="workflow-drawer-step"
                    :class="step.status"
                  >
                    <span class="step-icon">
                      <span v-if="step.status === 'completed'" class="icon-done">✅</span>
                      <span v-else-if="step.status === 'running'" class="icon-running"><span class="spinner-sm"></span></span>
                      <span v-else-if="step.status === 'error'" class="icon-error">❌</span>
                      <span v-else class="icon-pending">⏳</span>
                    </span>
                    <div class="step-body">
                      <span class="step-label">{{ step.label }}</span>
                      <span class="step-msg">{{ step.message }}</span>
                      <!-- 任务拆解结果展示 -->
                      <div v-if="step.id === 'generate_tasks' && step.tasks && step.tasks.length" class="task-list">
                        <div v-for="(t, ti) in step.tasks" :key="t.id || ti" class="task-item">
                          <span class="task-num">{{ t.id || ti + 1 }}.</span>
                          <span class="task-title">{{ t.titleTrans || t.title }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div v-if="latestWorkflowForDrawer.logs?.length" class="workflow-drawer-logs">
                  <div class="logs-title">📋 服务器日志</div>
                  <div class="logs-list">
                    <div
                      v-for="(lg, lgIdx) in latestWorkflowForDrawer.logs"
                      :key="lgIdx"
                      class="wf-log-item"
                      :class="[lg.level, { clickable: isPRDCompleteLog(lg.message) }]"
                      @click="isPRDCompleteLog(lg.message) && openPRDPreview()"
                    >
                      <span class="wf-log-time">{{ formatLogTime(lg.timestamp) }}</span>
                      <span class="wf-log-msg">
                        {{ lg.message }}
                        <template v-if="isPRDCompleteLog(lg.message)">
                          <el-icon class="open-icon"><View /></el-icon>
                        </template>
                      </span>
                    </div>
                  </div>
                </div>
                <div v-if="latestWorkflowForDrawer.aiOutput" class="workflow-drawer-ai">
                  <div class="ai-title">🤖 AI 实时输出</div>
                  <pre class="ai-content">{{ latestWorkflowForDrawer.aiOutput }}</pre>
                </div>
              </template>
            </div>
          </el-tab-pane>
          <el-tab-pane label="PRD 与任务" name="prd_tasks">
            <div class="prd-tasks-panel">
              <div v-if="prdTasksLoading" class="prd-tasks-loading">
                <span class="spinner-sm"></span>
                <span>加载中...</span>
              </div>
              <template v-else>
                <!-- PRD 区域 -->
                <div class="prd-tasks-section">
                  <div class="section-title">📋 PRD 需求</div>
                  <div v-if="parsedPRDLatest.length" class="prd-cards">
                <div
                  v-for="(block, idx) in parsedPRDLatest"
                  :key="idx"
                  class="prd-card"
                  :class="{ 'no-match': !block.matched }"
                >
                  <div class="prd-card-header">
                    <span class="prd-time">
                      <el-icon><Calendar /></el-icon>
                      {{ block.time }}
                    </span>
                    <el-tag v-if="block.matched" type="success" size="small" class="prd-status-tag">已匹配</el-tag>
                    <el-tag v-else type="warning" size="small" class="prd-status-tag">未匹配</el-tag>
                  </div>
                  <!-- 匹配项目信息 -->
                  <div v-if="block.matched && block.project" class="prd-project-info">
                    <div class="prd-project-name">{{ block.project.displayName }}</div>
                    <div v-if="block.project.description" class="prd-project-desc">{{ block.project.description }}</div>
                    <div class="prd-project-meta">
                      <span class="meta-item">
                        <el-icon><Aim /></el-icon> 匹配度 {{ block.classification?.confidence ?? 0 }}%
                      </span>
                      <span v-if="block.project.techStack?.length" class="meta-item">{{ block.project.techStack.join(', ') }}</span>
                    </div>
                  </div>
                  <!-- 未匹配提示 -->
                  <div v-else class="prd-no-match">
                    <p class="no-match-reason">{{ block.noMatchReason }}</p>
                    <p v-if="block.suggestion" class="no-match-suggestion">{{ block.suggestion }}</p>
                    <div v-if="block.projectList?.length" class="prd-project-list">
                      <span class="list-label">可用项目：</span>
                      <div class="project-tags">
                        <el-tag v-for="p in block.projectList" :key="p.name" size="small" class="project-tag">{{ p.displayName }}</el-tag>
                      </div>
                    </div>
                  </div>
                  <!-- 需求内容 -->
                  <div class="prd-requirement">
                    <div class="requirement-label">需求内容</div>
                    <div class="requirement-text">{{ block.requirement }}</div>
                  </div>
                  <!-- 分类详情 -->
                  <div v-if="block.classification" class="prd-classification">
                    <span>匹配度 {{ block.classification.confidence }}%</span>
                    <span> · {{ block.classification.reason }}</span>
                  </div>
                </div>
              </div>
              <div v-else-if="prdContent" class="prd-fallback">
                <pre class="prd-content">{{ prdContent }}</pre>
              </div>
              <div v-else class="prd-empty">
                <p>暂无 PRD 内容</p>
              </div>
                </div>
                <!-- 任务区域 -->
                <div class="prd-tasks-section">
                  <div class="section-title">📝 任务拆解</div>
                  <div v-if="tasksData.tasks?.length" class="tasks-cards">
                    <div v-if="tasksData.metadata" class="tasks-metadata">
                      <span v-if="tasksData.metadata.projectName" class="meta-project">{{ tasksData.metadata.projectName }}</span>
                      <span v-if="tasksData.metadata.totalTasks" class="meta-count">共 {{ tasksData.metadata.totalTasks }} 个任务</span>
                    </div>
                    <div
                      v-for="(t, idx) in tasksData.tasks"
                      :key="t.id || idx"
                      class="task-card"
                    >
                      <div class="task-card-header">
                        <span class="task-id">{{ t.id || idx + 1 }}</span>
                        <el-tag size="small" :type="t.priority === 'high' ? 'danger' : t.priority === 'medium' ? 'warning' : 'info'">
                          {{ t.priority || 'medium' }}
                        </el-tag>
                        <el-tag v-if="t.status" size="small" type="info">{{ t.status }}</el-tag>
                      </div>
                      <div class="task-card-title">{{ t.titleTrans || t.title }}</div>
                      <div v-if="t.descriptionTrans || t.description" class="task-card-desc">
                        {{ t.descriptionTrans || t.description }}
                      </div>
                      <div v-if="t.dependencies?.length" class="task-card-deps">
                        依赖任务: {{ t.dependencies.join(', ') }}
                      </div>
                      <details v-if="t.detailsTrans || t.details" class="task-card-details">
                        <summary>详情</summary>
                        <p>{{ t.detailsTrans || t.details }}</p>
                      </details>
                    </div>
                  </div>
                  <div v-else class="tasks-empty">
                    <p>暂无任务数据</p>
                  </div>
                </div>
              </template>
            </div>
          </el-tab-pane>
          <el-tab-pane label="运行预览" name="dev" class="tab-pane-dev">
            <div ref="devPreviewPanelRef" class="dev-preview-panel">
              <div ref="devUrlBarRef" class="dev-url-bar">
                <el-input
                  v-model="previewUrlInput"
                  class="dev-url-input"
                  :placeholder="currentDevServer?.url ? '输入预览地址，按 Enter 刷新' : '输入预览地址（如 http://localhost:5173），按 Enter 加载'"
                  @keyup.enter="applyPreviewUrl"
                />
                <el-button
                  size="small"
                  link
                  :disabled="!previewUrlLoaded"
                  @click="openInBrowser(previewUrlLoaded)"
                >
                  新窗口打开
                </el-button>
              </div>
              <div v-if="!previewUrlLoaded" class="dev-empty">
                <p>开发服务器未就绪或未输入地址</p>
                <p class="hint">在上方地址栏输入 URL，按 Enter 键加载预览</p>
              </div>
              <div v-else class="dev-iframe-wrap" :style="{ height: previewIframeHeight + 'px' }">
                <iframe
                  :key="previewUrlLoaded"
                  :src="previewUrlLoaded"
                  class="dev-preview-iframe"
                  :style="{ height: previewIframeHeight + 'px' }"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
      </div>
    </el-drawer>

    <!-- 主聊天界面 -->
    <div class="chat-container">
      <!-- 顶部工具栏 -->
      <div class="chat-header">
        <div class="header-left">
          <h1 class="chat-title">
            <span class="title-icon">N</span>
            <span class="gradient-text">AI 助手</span>
          </h1>
          <p class="chat-subtitle">语音驱动 · 智能编码 · 实时反馈</p>
        </div>
        <div class="header-right">
          <el-button
            @click="openDevPreview"
            class="btn-ghost"
          >
            <el-icon><Monitor /></el-icon>
            预览
          </el-button>
          <el-button @click="startNewConversation" class="btn-ghost">
            <el-icon><DocumentAdd /></el-icon>
            新建对话
          </el-button>
          <el-button @click="sidebarVisible = true" class="btn-ghost">
            <el-icon><ChatDotRound /></el-icon>
            历史对话
          </el-button>
        </div>
      </div>

      <!-- 聊天消息区域 -->
      <div class="chat-messages" ref="chatMessagesRef">
        <div v-if="messages.length === 0" class="welcome-message">
          <div class="welcome-content">
            <div class="welcome-badge">N AI ASSISTANT</div>
            <h2 class="welcome-title">
              <span class="gradient-text-hero">敢用</span><br>
              <span class="gradient-text-hero">敢想</span>
            </h2>
            <p class="welcome-desc">探索 AI 驱动的研发新范式，重新定义软件工程的边界</p>
            <div class="welcome-stats">
              <div class="stat-item">
                <span class="stat-value cyan">10×</span>
                <span class="stat-label">开发提速</span>
              </div>
              <div class="stat-item">
                <span class="stat-value green">60%</span>
                <span class="stat-label">Bug 减少</span>
              </div>
              <div class="stat-item">
                <span class="stat-value purple">3×</span>
                <span class="stat-label">代码覆盖率提升</span>
              </div>
            </div>
            <div class="welcome-features">
              <div class="feature-item">
                <div class="feature-icon">
                  <el-icon><Microphone /></el-icon>
                </div>
                <span>语音输入</span>
              </div>
              <div class="feature-item">
                <div class="feature-icon">
                  <el-icon><Document /></el-icon>
                </div>
                <span>自动生成PRD</span>
              </div>
              <div class="feature-item">
                <div class="feature-icon">
                  <el-icon><Connection /></el-icon>
                </div>
                <span>实时进度反馈</span>
              </div>
            </div>
          </div>
        </div>

        <div
          v-for="(message, index) in messages"
          :key="index"
          class="message-item"
          :class="[message.type === 'workflow' ? 'ai' : message.type]"
          :data-message-index="index"
        >
          <div class="message-avatar">
            <el-avatar :size="40" :icon="message.type === 'user' ? 'User' : 'Cpu'" />
          </div>
          <div class="message-content">
            <div class="message-header">
              <span class="message-sender">{{ message.type === 'user' ? '您' : 'N AI' }}</span>
              <span class="message-time">{{ formatChatTime(message.timestamp) }}</span>
            </div>

            <!-- 工作流类型消息 -->
            <div v-if="message.type === 'workflow'" class="message-text">
              <div class="workflow-inline-panel">
                <div class="workflow-inline-title">🔄 需求处理工作流</div>
                <div class="workflow-steps">
                  <div v-for="step in message.steps" :key="step.id" class="workflow-step" :class="step.status">
                    <div class="step-icon">
                      <span v-if="step.status === 'completed'" class="icon-done">✅</span>
                      <span v-else-if="step.status === 'running'" class="icon-running"><span class="spinner-sm"></span></span>
                      <span v-else-if="step.status === 'error'" class="icon-error">❌</span>
                      <span v-else class="icon-pending">⏳</span>
                    </div>
                    <div class="step-content">
                      <div class="step-label">{{ step.label }}</div>
                      <div class="step-message">{{ step.message }}</div>
                      <!-- 任务拆解结果展示 -->
                      <div v-if="step.id === 'generate_tasks' && step.tasks && step.tasks.length" class="task-list-inline">
                        <div v-for="(t, ti) in step.tasks" :key="t.id || ti" class="task-item-inline">
                          <span class="task-num">{{ t.id || ti + 1 }}.</span>
                          <span class="task-title">{{ t.titleTrans || t.title }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <!-- 后台日志 -->
                <div v-if="message.logs && message.logs.length > 0" class="workflow-logs">
                  <div class="workflow-logs-toggle" @click="message.logsExpanded = !message.logsExpanded">
                    <span>📋 服务器日志 ({{ message.logs.length }})</span>
                    <span>{{ message.logsExpanded ? '▲' : '▼' }}</span>
                  </div>
                  <div v-if="message.logsExpanded" class="workflow-logs-content">
                    <div
                      v-for="(lg, lgIdx) in message.logs"
                      :key="lgIdx"
                      class="wf-log-item"
                      :class="[lg.level, { 'clickable': isPRDCompleteLog(lg.message) }]"
                      @click="isPRDCompleteLog(lg.message) && openPRDPreview()"
                    >
                      <span class="wf-log-time">{{ formatLogTime(lg.timestamp) }}</span>
                      <span class="wf-log-msg">
                        {{ lg.message }}
                        <template v-if="isPRDCompleteLog(lg.message)">
                          <el-icon class="open-icon"><View /></el-icon>
                        </template>
                      </span>
                    </div>
                  </div>
                </div>
                <!-- AI 实时输出 -->
                <div v-if="message.aiOutput" class="workflow-ai-output">
                  <div class="ai-output-header">🤖 AI 实时输出</div>
                  <pre class="ai-output-content">{{ message.aiOutput }}</pre>
                </div>
                <!-- 项目预览区域 -->
                <div v-if="message.devServer" class="dev-server-panel">
                  <div class="dev-server-header">
                    <span class="dev-server-title">🖥️ {{ message.devServer.projectName || '项目' }} 预览</span>
                    <div class="dev-server-actions">
                      <el-button
                        v-if="!message.devServer.running"
                        size="small"
                        type="success"
                        :loading="devServerStarting"
                        @click="startDevServer"
                      >
                        ▶ 启动
                      </el-button>
                      <template v-else>
                        <el-button
                          size="small"
                          type="primary"
                          :loading="devServerRestarting"
                          @click="restartDevServerAndOpenPreview"
                        >
                          🔄 重启
                        </el-button>
                        <el-button size="small" type="danger" @click="stopDevServer">
                          ⏹ 停止
                        </el-button>
                      </template>
                      <el-button
                        v-if="message.devServer.url"
                        size="small"
                        type="primary"
                        @click="openDevPreview()"
                      >
                        📂 在右侧打开预览
                      </el-button>
                      <el-button v-if="message.devServer.url" size="small" link @click="openInBrowser(message.devServer.url)">
                        新窗口打开
                      </el-button>
                    </div>
                  </div>
                  <div v-if="message.devServer.running && !message.devServer.url" class="dev-server-loading">
                    <span class="spinner-sm"></span>
                    <span>开发服务器启动中...</span>
                  </div>
                  <div v-if="message.devServer.output" class="dev-server-output">
                    <div class="dev-output-toggle" @click="message.devServer.outputExpanded = !message.devServer.outputExpanded">
                      <span>📋 服务器输出</span>
                      <span>{{ message.devServer.outputExpanded ? '▲' : '▼' }}</span>
                    </div>
                    <pre v-if="message.devServer.outputExpanded" class="dev-output-content">{{ message.devServer.output }}</pre>
                  </div>
                </div>
              </div>
            </div>

            <!-- 普通消息 -->
            <div v-else class="message-text">
              <div v-if="message.audioUrl" class="audio-message">
                <audio :src="message.audioUrl" controls class="message-audio"></audio>
                <div class="audio-transcription">
                  <el-icon>
                    <Microphone />
                  </el-icon>
                  <span>{{ message.text }}</span>
                </div>
              </div>
              <div v-else class="text-message">
                {{ message.text }}
              </div>
              
              <!-- AI处理过程显示 -->
              <div v-if="message.processingStages && message.processingStages.length > 0" class="ai-processing">
                <div class="processing-header">
                  <el-icon>
                    <Cpu />
                  </el-icon>
                  <span>AI增强处理过程</span>
                </div>
                <div class="processing-stages">
                  <div v-for="(stage, stageIndex) in message.processingStages" :key="stageIndex" class="processing-stage">
                    <div class="stage-header">
                      <span class="stage-name">{{ getStageName(stage.stage) }}</span>
                      <el-icon class="stage-icon">
                        <Check />
                      </el-icon>
                    </div>
                    <div class="stage-text">{{ stage.text }}</div>
                  </div>
                </div>
              </div>
              
              <!-- 专业术语显示 -->
              <div v-if="message.medicalTerms && message.medicalTerms.length > 0" class="medical-terms">
                <div class="terms-header">
                  <el-icon>
                    <FirstAidKit />
                  </el-icon>
                  <span>识别到的专业术语</span>
                </div>
                <div class="terms-list">
                  <el-tag v-for="term in message.medicalTerms" :key="term" size="small" type="success">
                    {{ term }}
                  </el-tag>
                </div>
              </div>
              
              <!-- 项目分类显示 -->
              <div v-if="message.classification" class="classification">
                <div class="classification-header">
                  <el-icon>
                    <Tools />
                  </el-icon>
                  <span>项目分类结果</span>
                </div>
                <div class="classification-content">
                  <el-tag :type="getClassificationType(message.classification.confidence)">
                    {{ message.classification.projectName }}
                  </el-tag>
                  <span class="confidence">匹配度: {{ (message.classification.confidence * 100).toFixed(1) }}%</span>
                </div>
              </div>
            </div>
            <div v-if="message.progress" class="message-progress">
              <el-progress :percentage="message.progress.percentage" :status="message.progress.status"
                :stroke-width="6" />
              <span class="progress-text">{{ message.progress.text }}</span>
            </div>
            <div v-if="message.serverLogs && message.serverLogs.length > 0" class="server-logs">
              <div class="logs-header">
                <el-icon>
                  <Monitor />
                </el-icon>
                <span>服务器操作日志</span>
              </div>
              <div class="logs-content">
                <div v-for="(log, logIndex) in message.serverLogs" :key="logIndex" class="log-item" :class="log.level">
                  <span class="log-time">{{ formatLogTime(log.timestamp) }}</span>
                  <span class="log-message">{{ log.message }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部输入区域 -->
      <div class="chat-input-area">
        <div class="input-container">
          <el-input
            v-model="inputText"
            :placeholder="isRecording ? '录音转写内容可直接在此编辑修正...' : '输入文字消息或点击录音按钮发送语音...'"
            @keydown.enter="onInputEnter"
            @input="onInputTextChange"
            class="chat-input-with-send"
          >
            <template #suffix>
              <el-button
                type="primary"
                :disabled="!inputText.trim() || isProcessing"
                :icon="Promotion"
                circle
                size="small"
                class="send-btn-inner"
                @click.stop="sendTextMessage"
              />
            </template>
          </el-input>
          <el-button
            class="input-mic-btn"
            :type="isRecording ? 'danger' : 'primary'"
            :icon="isRecording ? VideoPause : Microphone"
            circle
            size="large"
            @click="toggleRecording"
            :loading="isProcessing"
          />
        </div>

        <!-- 录音状态显示：转写内容已在上方输入框中，可随时编辑 -->
        <div v-if="isRecording" class="recording-status">
          <el-icon class="recording-icon">
            <Timer />
          </el-icon>
          <span>正在录音... {{ formatTime(recordingTime) }} · 可直接编辑上方转写内容</span>
          <el-button size="small" type="danger" plain class="recording-cancel-btn" @click="cancelRecording">
            取消
          </el-button>
        </div>
      </div>
    </div>
  </div>

</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Cpu,
  Tools,
  FirstAidKit,
  Calendar,
  Aim,
  Connection,
  Check,
  Timer,
  VideoPlay,
  VideoPause,
  Delete,
  Close,
  ChatDotRound,
  Microphone,
  Document,
  DocumentAdd,
  Monitor,
  View,
  Promotion
} from '@element-plus/icons-vue'
import { useSpeechStore } from '@/stores/speech'
import { useMedicalSpeechAPI } from '@/composables/useMedicalSpeechAPI'

// 响应式数据
const speechStore = useSpeechStore()
const {
  uploadAudioForTranscription,
  textToSpeech,
  getAvailableVoices,
  sendVoiceToPRD,
  getPRDContent,
  getTasksContent
} = useMedicalSpeechAPI()

const isRecording = ref(false)
/** 用户点击「取消」时置为 true，结束/onstop 时不再发送 */
const isRecordingCancelled = ref(false)
const isProcessing = ref(false)
const isTTSLoading = ref(false)
const isTTSPlaying = ref(false)
const inputText = ref('')
const result = ref(null)
const enhancementData = ref(null)
const audioUrl = ref('')
const recordingTime = ref(0)
const recordingTimer = ref(null)
const availableVoices = ref([])
const selectedVoice = ref('zh-CN-XiaoxiaoNeural')
const ttsSpeed = ref(1.0)
const currentAudio = ref(null)
const chatHistory = ref([])
const conversations = ref([])
const currentConversationId = ref(null)
const sidebarVisible = ref(false)
const chatMessagesRef = ref(null)
const interimTranscript = ref('')
/** 录音时用户是否手动编辑过转写文字，若编辑过则不再用识别结果覆盖 */
const userHasEditedTranscript = ref(false)
/** 是否正在由识别结果更新 inputText，避免误判为用户编辑 */
let isSyncingTranscriptToInput = false
const previewDrawerVisible = ref(false)
const previewDrawerTab = ref('prd_tasks')
/** 预览抽屉宽度，支持拖拽调整，格式为 '45%' 或 '500px' */
const previewDrawerSize = ref('45%')
const PREVIEW_DRAWER_MIN_PX = 320
const PREVIEW_DRAWER_MAX_PCT = 80

/** 移动端：≤768px 时侧边栏展示在下方 */
const isMobile = ref(typeof window !== 'undefined' && window.innerWidth <= 768)
const MOBILE_BREAKPOINT = 768
function checkMobile() {
  isMobile.value = window.innerWidth <= MOBILE_BREAKPOINT
}
/** 预览抽屉方向：移动端 btt 从下方，web 端 rtl 从右侧 */
const previewDrawerDirection = computed(() => (isMobile.value ? 'btt' : 'rtl'))
/** 预览抽屉尺寸：移动端为高度 70%，web 端为宽度 */
const previewDrawerSizeComputed = computed(() => (isMobile.value ? '70%' : previewDrawerSize.value))

function getPreviewDrawerWidthPx() {
  const s = previewDrawerSize.value
  if (s.endsWith('%')) {
    return Math.round(window.innerWidth * parseFloat(s) / 100)
  }
  return parseInt(s, 10) || 400
}

function onPreviewResizeStart(e) {
  e.preventDefault()
  const startX = e.clientX
  const startW = getPreviewDrawerWidthPx()
  const maxPx = Math.round(window.innerWidth * PREVIEW_DRAWER_MAX_PCT / 100)

  function onMove(ev) {
    const dx = startX - ev.clientX
    const newW = Math.max(PREVIEW_DRAWER_MIN_PX, Math.min(maxPx, startW + dx))
    previewDrawerSize.value = `${newW}px`
  }
  function onUp() {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
  document.body.style.cursor = 'ew-resize'
  document.body.style.userSelect = 'none'
}
const prdContent = ref('')
const prdLoading = ref(false)
const tasksData = ref({ tasks: [], metadata: null })
const tasksLoading = ref(false)
const prdTasksLoading = ref(false)
let mediaRecorder = null
/** 无 SpeechRecognition 时使用 MediaRecorder 录制，结束后上传服务端转写 */
let recordingFallbackChunks = []

/** 解析 PRD 原始文本为结构化卡片数据 */
function parsePRDContent(raw) {
  if (!raw || typeof raw !== 'string') return []
  const blocks = raw.split(/\n={2,}\s*\n/m).filter(B => B.trim())
  const result = []
  for (const block of blocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
    if (lines.length < 2) continue
    let time = ''
    let project = null
    let noMatchReason = ''
    let suggestion = ''
    let projectList = []
    let requirement = ''
    let classification = null
    let inReqContent = false
    let reqLines = []
    let inClassContent = false
    let inProjectList = false
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (/^📅\s*需求时间:\s*(.+)/.test(line)) {
        time = RegExp.$1.trim()
      } else if (/^🎯\s*匹配项目:\s*(.+)/.test(line)) {
        project = { displayName: RegExp.$1.trim(), name: '', description: '', techStack: [] }
      } else if (project && /^📁\s*项目名称:\s*(.+)/.test(line)) {
        project.name = RegExp.$1.trim()
      } else if (project && /^📝\s*项目描述:\s*(.+)/.test(line)) {
        project.description = RegExp.$1.trim()
      } else if (project && /^🎯\s*匹配度:\s*([\d.]+)%/.test(line)) {
        if (!classification) classification = { confidence: '', reason: '', recommendedProject: '' }
        classification.confidence = RegExp.$1
      } else if (project && /^🛠️\s*技术栈:\s*(.+)/.test(line)) {
        project.techStack = RegExp.$1.split(',').map(s => s.trim()).filter(Boolean)
      } else if (/^❓\s*未找到匹配项目/.test(line)) {
        noMatchReason = '未找到匹配项目'
      } else if (/^🔍\s*匹配原因:\s*(.+)/.test(line)) {
        if (!classification) classification = { confidence: '0', reason: '', recommendedProject: '' }
        classification.reason = RegExp.$1.trim()
      } else if (/^💡\s*建议:\s*(.+)/.test(line)) {
        suggestion = RegExp.$1.trim()
      } else if (/^📋\s*可用项目列表:/.test(line)) {
        inProjectList = true
        inReqContent = false
        inClassContent = false
      } else if (inProjectList && /^-\s*(.+?)\s*\(([^)]+)\)\s*$/.test(line)) {
        projectList.push({ displayName: RegExp.$1.trim(), name: RegExp.$2.trim() })
      } else if (/^📋\s*需求内容:/.test(line)) {
        inProjectList = false
        inReqContent = true
        inClassContent = false
        reqLines = []
      } else if (/^-{2,}/.test(line) && inReqContent) {
        // 分隔线，忽略
      } else if (inReqContent && /^📊\s*分类详情:/.test(line)) {
        inReqContent = false
        inClassContent = true
      } else if (inReqContent) {
        reqLines.push(line)
      } else if (/^📊\s*分类详情:/.test(line)) {
        inClassContent = true
      } else if (inClassContent) {
        if (/^匹配度:\s*([\d.]+)%/.test(line)) {
          if (!classification) classification = { confidence: '', reason: '', recommendedProject: '' }
          classification.confidence = RegExp.$1
        } else if (/^匹配原因:\s*(.+)/.test(line) && classification) {
          classification.reason = RegExp.$1.trim()
        } else if (/^推荐项目:\s*(.+)/.test(line) && classification) {
          classification.recommendedProject = RegExp.$1.trim()
        }
      }
    }
    requirement = reqLines.join('\n').trim()
    if (project && classification && !classification.confidence && /匹配度:\s*([\d.]+)%/.test(block)) {
      const m = block.match(/匹配度:\s*([\d.]+)%/)
      if (m) {
        if (!classification) classification = { confidence: '', reason: '', recommendedProject: '' }
        classification.confidence = m[1]
      }
    }
    if (time || requirement || project || noMatchReason || projectList.length) {
      result.push({
        time,
        matched: !!project,
        project,
        noMatchReason: noMatchReason || classification?.reason,
        suggestion,
        projectList,
        requirement,
        classification
      })
    }
  }
  return result
}

const parsedPRD = computed(() => parsePRDContent(prdContent.value))
/** 仅展示最新一条 PRD 需求 */
const parsedPRDLatest = computed(() => {
  const arr = parsedPRD.value
  return arr.length ? [arr[0]] : []
})
let speechRecognition = null

const STORAGE_KEY = 'niuma_chat_conversations'
const STORAGE_KEY_LEGACY = 'niuma_chat_messages'

const currentConversation = computed(() =>
  conversations.value.find(c => c.id === currentConversationId.value)
)

/** 历史对话按创建时间倒序（最新在上） */
const sortedConversations = computed(() =>
  [...conversations.value].sort((a, b) => {
    const tA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime()
    const tB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime()
    return tB - tA
  })
)

const messages = computed(() => currentConversation.value?.messages ?? [])

const getActiveMessages = () => currentConversation.value?.messages ?? null

const createNewConversation = (title = '新对话') => {
  const id = 'conv_' + Date.now()
  const conv = {
    id,
    title: title.slice(0, 40) + (title.length > 40 ? '...' : ''),
    messages: [],
    lockedProject: null,
    createdAt: new Date()
  }
  conversations.value.push(conv)
  currentConversationId.value = id
  return conv
}

const ensureActiveConversation = (firstMessageTitle) => {
  if (currentConversationId.value) return getActiveMessages()
  createNewConversation(firstMessageTitle || '新对话')
  return getActiveMessages()
}

const saveToStorage = () => {
  try {
    const data = {
      conversations: conversations.value.map(c => ({
        ...c,
        messages: c.messages.map(msg => ({
          ...msg,
          timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : msg.timestamp
        })),
        createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt
      })),
      currentId: currentConversationId.value
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (e) {
    console.warn('保存对话记录失败:', e)
  }
}

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data = JSON.parse(raw)
      if (data.conversations && Array.isArray(data.conversations)) {
        conversations.value = data.conversations.map(c => ({
          ...c,
          messages: (c.messages || []).map(msg => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          })),
          createdAt: new Date(c.createdAt)
        }))
        if (data.currentId && conversations.value.some(c => c.id === data.currentId)) {
          currentConversationId.value = data.currentId
        } else if (conversations.value.length > 0) {
          currentConversationId.value = conversations.value[0].id
        }
      }
    }
    // 迁移旧版扁平消息数据
    const legacyRaw = localStorage.getItem(STORAGE_KEY_LEGACY)
    if (legacyRaw && conversations.value.length === 0) {
      try {
        const parsed = JSON.parse(legacyRaw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          const msgs = parsed.map(m => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }))
          const title = msgs.find(m => m.text && m.type === 'user')?.text?.slice(0, 40) || '历史对话'
          conversations.value = [{
            id: 'conv_migrated',
            title: title + (title.length >= 40 ? '...' : ''),
            messages: msgs,
            lockedProject: null,
            createdAt: new Date(msgs[0]?.timestamp || Date.now())
          }]
          currentConversationId.value = 'conv_migrated'
          saveToStorage()
          localStorage.removeItem(STORAGE_KEY_LEGACY)
        }
      } catch (_) {}
    }
  } catch (e) {
    console.warn('加载对话记录失败:', e)
  }
}

watch([conversations, currentConversationId], saveToStorage, { deep: true })

/** 加载 PRD 与任务（切换到此 tab 或抽屉打开且在此 tab 时触发，确保文件存在即展示） */
const loadPrdAndTasks = async () => {
  if (prdTasksLoading.value) return
  prdTasksLoading.value = true
  try {
    const [prdRes, tasksRes] = await Promise.all([
      getPRDContent().catch(() => ({ success: false })),
      getTasksContent().catch(() => ({ success: false }))
    ])
    if (prdRes?.success && prdRes.content) prdContent.value = prdRes.content
    else prdContent.value = ''
    if (tasksRes?.success) {
      tasksData.value = { tasks: tasksRes.tasks || [], metadata: tasksRes.metadata || null }
    } else {
      tasksData.value = { tasks: [], metadata: null }
    }
  } finally {
    prdTasksLoading.value = false
  }
}

watch(previewDrawerTab, (tab) => {
  if (tab === 'prd_tasks') loadPrdAndTasks()
})

watch([previewDrawerVisible, previewDrawerTab], () => {
  if (previewDrawerVisible.value && previewDrawerTab.value === 'dev') {
    nextTick(() => {
      updatePreviewIframeHeight()
      // 若面板刚挂载，补上 ResizeObserver
      const panel = devPreviewPanelRef.value
      if (panel && !previewPanelEl && typeof ResizeObserver !== 'undefined') {
        previewPanelEl = panel
        previewHeightObserver = new ResizeObserver(() => updatePreviewIframeHeight())
        previewHeightObserver.observe(panel)
      }
    })
  }
})

watch(previewDrawerVisible, (visible) => {
  if (visible && previewDrawerTab.value === 'prd_tasks') loadPrdAndTasks()
})

// 工作流进度 - 嵌入到 messages 聊天流中
let workflowWs = null
let currentWorkflowMsg = null

const STEP_LABELS = {
  extract_requirement: '📋 提取最新需求',
  analyze_prd: '🔍 分析需求内容',
  classify_project: '🎯 匹配目标项目',
  generate_tasks: '📝 AI 拆解任务',
  ai_coding: '🤖 AI 代码生成',
  dev_server: '🖥️ 启动开发服务器',
  auto_fix: '🔧 自动修复',
  done: '✅ 全部完成',
  error: '❌ 处理出错'
}

const STEP_ORDER = ['extract_requirement', 'analyze_prd', 'classify_project', 'generate_tasks', 'ai_coding', 'dev_server', 'done', 'error']

const findLatestWorkflowMsg = () => {
  const msgs = getActiveMessages()
  if (!msgs) return null
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].type === 'workflow') return msgs[i]
  }
  return null
}

const findWorkflowMsgWithDevServer = () => {
  const msgs = getActiveMessages()
  if (!msgs) return null
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].type === 'workflow' && msgs[i].devServer) return msgs[i]
  }
  return null
}

// 计算属性
const recordingHint = computed(() => {
  if (isRecording.value) {
    return '正在录音，点击停止'
  }
  return '点击录音按钮开始'
})

const currentDevServer = computed(() => {
  const wf = findWorkflowMsgWithDevServer()
  return wf?.devServer || null
})

/** 预览 URL：可编辑，Enter 提交后刷新 iframe */
const previewUrlInput = ref('')
const previewUrlLoaded = ref('')

/** 运行预览 iframe 动态高度：地址栏到面板底部的剩余空间 */
const devPreviewPanelRef = ref(null)
const devUrlBarRef = ref(null)
const previewIframeHeight = ref(400)

const updatePreviewIframeHeight = () => {
  const panel = devPreviewPanelRef.value
  const urlBar = devUrlBarRef.value
  if (panel && urlBar && panel.offsetHeight > 0) {
    const h = panel.offsetHeight - urlBar.offsetHeight
    if (h > 0) previewIframeHeight.value = h
  }
}

/** 规范化 URL：缺少协议时补全 http://，避免 "scheme does not have a registered handler" 报错 */
const normalizePreviewUrl = (url) => {
  const s = (url || '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  return `http://${s}`
}

watch(() => currentDevServer.value?.url, (url) => {
  if (url) {
    const normalized = normalizePreviewUrl(url)
    previewUrlInput.value = normalized
    previewUrlLoaded.value = normalized
  }
}, { immediate: true })

const applyPreviewUrl = () => {
  const url = normalizePreviewUrl(previewUrlInput.value)
  if (url) {
    previewUrlLoaded.value = url
  }
}

/** 抽屉中展示的完整工作流（聚合本对话所有 workflow 消息） */
const latestWorkflowForDrawer = computed(() => {
  const msgs = getActiveMessages()
  if (!msgs) return null
  const workflowMsgs = msgs.filter(m => m.type === 'workflow')
  if (!workflowMsgs.length) return null

  // 合并所有 workflow 的 steps：同一 step.id 只保留最新状态，避免重复展示过期的 running
  const stepById = new Map()
  workflowMsgs.forEach((wf, msgIdx) => {
    const list = wf.steps || []
    list.forEach((s, stepIdx) => {
      stepById.set(s.id, { ...s, _uniqKey: `${msgIdx}_${stepIdx}_${s.id}` })
    })
  })
  const ordered = STEP_ORDER.filter(id => stepById.has(id)).map(id => stepById.get(id))
  const extra = [...stepById.entries()].filter(([id]) => !STEP_ORDER.includes(id)).map(([, v]) => v)
  const steps = [...ordered, ...extra]

  // 合并所有 logs，按时间排序
  const allLogs = []
  workflowMsgs.forEach(wf => {
    const logs = wf.logs || []
    logs.forEach(lg => allLogs.push(lg))
  })
  allLogs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))

  // 合并 aiOutput，用分隔符连接
  const aiOutputParts = workflowMsgs
    .map(wf => wf.aiOutput?.trim())
    .filter(Boolean)
  const aiOutput = aiOutputParts.length ? aiOutputParts.join('\n\n---\n\n') : ''

  // devServer 取最新有 devServer 的那条
  let devServer = null
  for (let i = workflowMsgs.length - 1; i >= 0; i--) {
    if (workflowMsgs[i].devServer) {
      devServer = workflowMsgs[i].devServer
      break
    }
  }

  return {
    steps,
    logs: allLogs,
    aiOutput: aiOutput || undefined,
    devServer
  }
})

// 工作流 WebSocket 连接
const connectWorkflowWs = () => {
  const wsUrl = `ws://${window.location.hostname}:4001`
  workflowWs = new WebSocket(wsUrl)

  workflowWs.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)

      if (data.type === 'workflow_progress') {
        handleWorkflowProgress(data)
      } else if (data.type === 'workflow_log') {
        handleWorkflowLog(data)
      } else if (data.type === 'workflow_ai_output') {
        if (currentWorkflowMsg) {
          currentWorkflowMsg.aiOutput += data.text
        }
        scrollToBottom()
      } else if (data.type === 'workflow_tasks_ready') {
        const wf = findLatestWorkflowMsg()
        if (wf && data.tasks && Array.isArray(data.tasks)) {
          const step = wf.steps.find(s => s.id === 'generate_tasks')
          if (step) step.tasks = data.tasks
        }
        scrollToBottom()
      } else if (data.type === 'processing_complete') {
        const wf = findLatestWorkflowMsg()
        if (wf && data.result?.taskResult?.tasks && Array.isArray(data.result.taskResult.tasks)) {
          const step = wf.steps.find(s => s.id === 'generate_tasks')
          if (step && !step.tasks) step.tasks = data.result.taskResult.tasks
        }
        // 同一对话内锁定项目：后续输入将直接命中此项目继续开发或修复
        const mp = data.result?.classification?.matchedProject
        if (mp && currentConversation.value) {
          currentConversation.value.lockedProject = mp
        }
        currentWorkflowMsg = null
      } else if (data.type === 'error') {
        handleWorkflowError(data.message)
      } else if (data.type === 'dev_server_starting') {
        handleDevServerStarting(data)
      } else if (data.type === 'dev_server_ready') {
        handleDevServerReady(data)
      } else if (data.type === 'dev_server_output') {
        handleDevServerOutput(data)
      } else if (data.type === 'dev_server_stopped') {
        handleDevServerStopped()
      }
    } catch (e) {
      // ignore
    }
  }

  workflowWs.onclose = () => {
    // 连接断开时，若当前有进行中的工作流，需更新 UI 为中断状态
    const wf = findLatestWorkflowMsg()
    if (wf && wf.steps.some(s => s.status === 'running')) {
      handleWorkflowError('连接已断开，后台服务可能已停止')
    }
    setTimeout(connectWorkflowWs, 3000)
  }

  workflowWs.onerror = () => {
    workflowWs?.close()
  }
}

const ensureWorkflowMessage = () => {
  if (!currentWorkflowMsg) {
    const msgs = ensureActiveConversation('工作流处理')
    if (!msgs) return null
    const raw = {
      type: 'workflow',
      timestamp: new Date(),
      steps: [],
      logs: [],
      logsExpanded: false,
      aiOutput: ''
    }
    msgs.push(raw)
    currentWorkflowMsg = msgs[msgs.length - 1]
    scrollToBottom()
  }
  return currentWorkflowMsg
}

const handleWorkflowProgress = (data) => {
  const { step, status, message } = data
  // 优先使用已有工作流消息（dev_server completed 可能晚于 done 到达，此时 currentWorkflowMsg 已为 null）
  const wf = findLatestWorkflowMsg() || ensureWorkflowMessage()
  const existing = wf.steps.find(s => s.id === step)

  if (step === 'done' || step === 'error') {
    // 出错时，将当前所有 running 的步骤都标记为 error，结束 loading 状态
    if (step === 'error') {
      wf.steps.forEach(s => {
        if (s.status === 'running') {
          s.status = 'error'
          s.message = message
        }
      })
      if (wf.devServer) {
        wf.devServer.running = false
        wf.devServer.url = ''
      }
    }
    // 收到 done 时，将仍为 running 的步骤（如 dev_server）标记为 completed，避免下方已结束但上方仍 loading
    if (step === 'done') {
      wf.steps.forEach(s => {
        if (s.status === 'running') {
          s.status = 'completed'
          s.message = s.id === 'dev_server' ? '开发服务器后台启动中' : '已完成'
        }
      })
    }
    if (!existing) {
      wf.steps.push({
        id: step,
        label: STEP_LABELS[step] || step,
        status,
        message
      })
    }
    currentWorkflowMsg = null
    scrollToBottom()
    return
  }

  if (existing) {
    existing.status = status
    existing.message = message
  } else {
    wf.steps.push({
      id: step,
      label: STEP_LABELS[step] || step,
      status,
      message
    })
  }
  scrollToBottom()
}

const handleWorkflowLog = (data) => {
  const wf = ensureWorkflowMessage()
  wf.logs.push({
    level: data.level,
    message: data.message,
    timestamp: data.timestamp
  })
  scrollToBottom()
}

/** 处理工作流错误：结束所有 loading 状态 */
const handleWorkflowError = (message) => {
  const wf = findLatestWorkflowMsg()
  if (wf) {
    wf.steps.forEach(s => {
      if (s.status === 'running') {
        s.status = 'error'
        s.message = message || '处理失败'
      }
    })
    if (wf.devServer) {
      wf.devServer.running = false
      wf.devServer.url = ''
    }
    if (!wf.steps.find(s => s.id === 'error')) {
      wf.steps.push({
        id: 'error',
        label: STEP_LABELS.error,
        status: 'error',
        message: message || '处理失败'
      })
    }
  }
  currentWorkflowMsg = null
  scrollToBottom()
}

const handleDevServerStarting = (data) => {
  const wf = findLatestWorkflowMsg() || ensureWorkflowMessage()
  wf.devServer = {
    running: true,
    url: '',
    port: data.port,
    projectName: data.projectName,
    output: '',
    outputExpanded: false
  }
  scrollToBottom()
}

const handleDevServerReady = (data) => {
  devServerStarting.value = false
  devServerRestarting.value = false
  const wf = findWorkflowMsgWithDevServer()
  if (wf) {
    wf.devServer.url = data.url
    // 同时将「启动开发服务器」步骤标记为完成，避免 workflow_progress 时序问题导致一直 loading
    const step = wf.steps?.find(s => s.id === 'dev_server')
    if (step && step.status === 'running') {
      step.status = 'completed'
      step.message = data.url ? `开发服务器已就绪: ${data.url}` : '开发服务器已就绪'
    }
  }
  scrollToBottom()
}

const handleDevServerOutput = (data) => {
  const wf = findWorkflowMsgWithDevServer()
  if (wf) {
    wf.devServer.output += data.text
  }
}

const handleDevServerStopped = () => {
  const wf = findWorkflowMsgWithDevServer()
  if (wf) {
    wf.devServer.running = false
    wf.devServer.url = ''
  }
}

const devServerStarting = ref(false)
const devServerRestarting = ref(false)

const startDevServer = async () => {
  try {
    devServerStarting.value = true
    await fetch('http://localhost:3002/api/aicoder/start-dev-server', { method: 'POST' })
  } catch (e) {
    ElMessage.error('启动开发服务器失败')
    devServerStarting.value = false
  }
}

const stopDevServer = async () => {
  try {
    await fetch('http://localhost:3002/api/aicoder/stop-dev-server', { method: 'POST' })
  } catch (e) {
    ElMessage.error('停止开发服务器失败')
  }
}

/** 重启开发服务器并打开预览：停止 → 等待 → 启动 → 打开预览 */
const restartDevServerAndOpenPreview = async () => {
  try {
    devServerRestarting.value = true
    await fetch('http://localhost:3002/api/aicoder/stop-dev-server', { method: 'POST' })
    await new Promise(r => setTimeout(r, 2000))
    await fetch('http://localhost:3002/api/aicoder/start-dev-server', { method: 'POST' })
    openDevPreview()
    ElMessage.success('开发服务器正在重启，稍候即可预览')
  } catch (e) {
    ElMessage.error('重启开发服务器失败')
    devServerRestarting.value = false
  }
}

const openInBrowser = (url) => {
  const normalized = normalizePreviewUrl(url)
  if (normalized) window.open(normalized, '_blank')
}

const isPRDCompleteLog = (msg) => {
  return typeof msg === 'string' && msg.includes('PRD处理完成')
}

/** 打开 PRD 与任务 tab，自动加载最新内容（文件存在即展示） */
const openPRDPreview = () => {
  previewDrawerVisible.value = true
  previewDrawerTab.value = 'prd_tasks'
  loadPrdAndTasks()
}

const openDevPreview = () => {
  previewDrawerVisible.value = true
  previewDrawerTab.value = 'dev'
}

// 运行预览 iframe 高度 ResizeObserver
let previewHeightObserver = null
let previewPanelEl = null

// 生命周期
onMounted(async () => {
  loadFromStorage()
  await loadAvailableVoices()
  detectEnvironment()
  connectWorkflowWs()
  nextTick(() => scrollToBottom())

  // 监听预览面板尺寸变化，动态更新 iframe 高度
  nextTick(() => {
    const panel = devPreviewPanelRef.value
    if (panel && typeof ResizeObserver !== 'undefined') {
      previewPanelEl = panel
      previewHeightObserver = new ResizeObserver(() => updatePreviewIframeHeight())
      previewHeightObserver.observe(panel)
    }
  })
  window.addEventListener('resize', checkMobile)
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
  if (previewHeightObserver && previewPanelEl) {
    previewHeightObserver.unobserve(previewPanelEl)
    previewHeightObserver = null
    previewPanelEl = null
  }
  stopRecording()
  stopTTS()
  if (speechRecognition) {
    speechRecognition.abort()
    speechRecognition = null
  }
  if (currentAudio.value) {
    currentAudio.value.pause()
    currentAudio.value = null
  }
  if (workflowWs) {
    workflowWs.close()
    workflowWs = null
  }
  currentWorkflowMsg = null
})

// 方法
const detectEnvironment = () => {
  // 检测是否在微信环境中
  const isWeChat = /MicroMessenger/i.test(navigator.userAgent)
  if (isWeChat) {
    ElMessage.info('检测到微信环境，将使用微信TTS SDK')
  }
}

const loadAvailableVoices = async () => {
  try {
    const response = await getAvailableVoices()
    if (response.success) {
      availableVoices.value = response.voices
    } else {
      // 默认语音列表
      availableVoices.value = [
        { label: '小冰 (女声)', value: 'zh-CN-XiaoxiaoNeural' },
        { label: '云扬 (男声)', value: 'zh-CN-YunyangNeural' },
        { label: '晓伊 (女声)', value: 'zh-CN-XiaoyiNeural' },
        { label: '云枫 (男声)', value: 'zh-CN-YunfengNeural' }
      ]
    }
  } catch (error) {
    console.error('加载语音列表失败:', error)
  }
}

/** 输入框内容变化时，若在录音中且为用户手动编辑，则标记不再自动覆盖 */
const onInputEnter = (e) => {
  e.preventDefault()
  sendTextMessage()
}

const onInputTextChange = () => {
  if (isRecording.value && !isSyncingTranscriptToInput) {
    userHasEditedTranscript.value = true
  }
}

const cancelRecording = () => {
  if (!isRecording.value) return
  isRecordingCancelled.value = true
  stopRecording()
}

const toggleRecording = () => {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const startRecording = async () => {
  try {
    isRecordingCancelled.value = false
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const hasSpeechRecognition = !!SpeechRecognition

    // 先请求麦克风权限
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      ElMessage.error('当前浏览器不支持麦克风访问')
      return
    }

    let permissionStatus = null
    try {
      if (navigator.permissions?.query) {
        permissionStatus = await navigator.permissions.query({ name: 'microphone' })
      }
    } catch (_) { /* 部分浏览器不支持 microphone 权限查询，跳过 */ }
    if (permissionStatus?.state === 'denied') {
      ElMessage.error('麦克风权限被拒绝，请在浏览器设置中允许麦克风访问')
      return
    }

    // 无 SpeechRecognition 时使用 MediaRecorder 录音 + 服务端转写（兼容 Safari、微信等）
    if (!hasSpeechRecognition) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm')
      recordingFallbackChunks = []
      mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) recordingFallbackChunks.push(e.data) }
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        isRecording.value = false
        if (recordingTimer.value) {
          clearInterval(recordingTimer.value)
          recordingTimer.value = null
        }
        if (isRecordingCancelled.value) {
          inputText.value = ''
          isRecordingCancelled.value = false
          return
        }
        const blob = new Blob(recordingFallbackChunks, { type: mimeType })
        await transcribeAudio(blob, mimeType.includes('webm') ? 'webm' : 'mp4')
      }
      mediaRecorder.start(1000)
      isRecording.value = true
      recordingTime.value = 0
      recordingTimer.value = setInterval(() => { recordingTime.value++ }, 1000)
      ElMessage.success('正在录音，结束后点击停止，将上传转写（服务端识别）')
      return
    }

    // 初始化 SpeechRecognition
    speechRecognition = new SpeechRecognition()
    speechRecognition.lang = 'zh-CN'
    speechRecognition.continuous = true
    speechRecognition.interimResults = true
    speechRecognition.maxAlternatives = 1

    let finalTranscript = ''
    /** 用户编辑时的 finalTranscript 快照，用于后续只追加新增的识别内容 */
    let finalTranscriptAtEdit = null

    speechRecognition.onresult = (event) => {
      const prevFinal = finalTranscript
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          finalTranscript += transcript
        } else {
          interim += transcript
        }
      }
      const newTranscript = finalTranscript + interim
      interimTranscript.value = newTranscript

      if (!userHasEditedTranscript.value) {
        isSyncingTranscriptToInput = true
        inputText.value = newTranscript
        isSyncingTranscriptToInput = false
      } else {
        // 用户已编辑过：不再覆盖，但将「编辑之后」新识别的 final 内容追加到末尾
        if (finalTranscriptAtEdit === null) {
          finalTranscriptAtEdit = prevFinal
        }
        const newFinalPart = finalTranscript.slice(finalTranscriptAtEdit.length)
        if (newFinalPart.trim()) {
          isSyncingTranscriptToInput = true
          const current = (inputText.value || '').trim()
          inputText.value = current ? `${current} ${newFinalPart}` : newFinalPart
          isSyncingTranscriptToInput = false
          finalTranscriptAtEdit = finalTranscript
        }
      }
    }

    speechRecognition.onerror = (event) => {
      console.error('语音识别错误:', event.error)
      if (event.error === 'no-speech') {
        ElMessage.warning('未检测到语音，请对着麦克风说话')
      } else if (event.error === 'not-allowed') {
        ElMessage.error('麦克风权限被拒绝')
      } else if (event.error !== 'aborted') {
        ElMessage.error(`语音识别错误: ${event.error}`)
      }
    }

    speechRecognition.onend = async () => {
      if (!isRecording.value) return
      isRecording.value = false
      userHasEditedTranscript.value = false
      if (recordingTimer.value) {
        clearInterval(recordingTimer.value)
        recordingTimer.value = null
      }
      if (isRecordingCancelled.value) {
        inputText.value = ''
        interimTranscript.value = ''
        isRecordingCancelled.value = false
        return
      }

      const transcript = (inputText.value || '').trim() || finalTranscript.trim() || interimTranscript.value.trim()
      interimTranscript.value = ''

      if (!transcript) {
        ElMessage.warning('未识别到语音内容，请重试')
        return
      }

      inputText.value = transcript
      const userMessage = {
        type: 'user',
        text: transcript,
        timestamp: new Date()
      }
      const msgs = ensureActiveConversation(transcript)
      if (msgs) msgs.push(userMessage)
      scrollToBottom()

      await sendToAI(userMessage)
      inputText.value = ''
    }

    speechRecognition.start()
    isRecording.value = true
    recordingTime.value = 0
    interimTranscript.value = ''
    userHasEditedTranscript.value = false
    inputText.value = ''

    recordingTimer.value = setInterval(() => {
      recordingTime.value++
    }, 1000)

    ElMessage.success('开始录音，请说话...')

  } catch (error) {
    console.error('录音失败:', error)

    let errorMessage = '录音失败'
    if (error.name === 'NotAllowedError') {
      errorMessage = '麦克风权限被拒绝，请点击地址栏左侧的麦克风图标并选择"允许"'
    } else if (error.name === 'NotFoundError') {
      errorMessage = '未找到麦克风设备，请检查设备连接'
    } else if (error.name === 'NotSupportedError') {
      errorMessage = '浏览器不支持录音功能，请使用Chrome或Edge'
    } else if (error.name === 'NotReadableError') {
      errorMessage = '麦克风被其他应用占用，请关闭其他使用麦克风的应用'
    } else {
      errorMessage = `录音失败: ${error.message}`
    }

    ElMessage.error(errorMessage)
  }
}

const stopRecording = () => {
  if (speechRecognition && isRecording.value) {
    speechRecognition.stop()
  }
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop()
  }
}

const transcribeAudio = async (audioBlob, audioExt = 'wav') => {
  isProcessing.value = true

  try {
    // 添加处理进度消息
    const processingMessage = {
      type: 'system',
      text: '正在使用AI增强语音识别结果...',
      timestamp: new Date(),
      progress: {
        percentage: 0,
        status: 'processing',
        stages: []
      }
    }
    const msgs = ensureActiveConversation()
    if (msgs) msgs.push(processingMessage)

    const response = await uploadAudioForTranscription(audioBlob, {
      language: 'zh-CN',
      domain: 'medical',
      userAgent: navigator.userAgent,
      recordingDuration: recordingTime.value,
      audioFilename: `recording.${audioExt}`
    })

    if (response.success) {
      inputText.value = response.transcription

      const chatItem = {
        text: response.transcription,
        confidence: response.confidence || 0.8,
        timestamp: new Date(),
        type: 'recognition',
        processingStages: response.processingStages || [],
        medicalTerms: response.medicalTerms || [],
        classification: response.classification || null,
        originalText: response.originalText
      }
      chatHistory.value.push(chatItem)

      const userMessage = {
        type: 'user',
        text: response.transcription,
        timestamp: new Date(),
        audioUrl: audioUrl.value,
        confidence: response.confidence || 0.8,
        processingStages: response.processingStages || [],
        medicalTerms: response.medicalTerms || [],
        classification: response.classification || null,
        originalText: response.originalText
      }

      const msgs = ensureActiveConversation(response.transcription)
      if (msgs) {
        if (msgs.length && msgs[msgs.length - 1].type === 'system') msgs.pop()
        msgs.push(userMessage)
      }

      // 自动发送给AI处理
      await sendToAI(userMessage)
      inputText.value = ''

      ElMessage.success('语音转文字完成，AI增强处理完成')
    } else {
      const msgs = getActiveMessages()
      if (msgs?.length && msgs[msgs.length - 1].type === 'system') msgs.pop()
      ElMessage.error(response.error || '语音转文字失败')
    }
  } catch (error) {
    console.error('语音转文字失败:', error)
    const msgs = getActiveMessages()
    if (msgs?.length && msgs[msgs.length - 1].type === 'system') msgs.pop()
    ElMessage.error('语音转文字失败，请重试')
  } finally {
    isProcessing.value = false
  }
}

const playAudio = () => {
  if (audioUrl.value) {
    const audio = new Audio(audioUrl.value)
    audio.play()
  }
}

const deleteAudio = () => {
  if (audioUrl.value) {
    URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
  }
}

const playTextAsSpeech = async () => {
  if (!inputText.value.trim()) return

  isTTSLoading.value = true

  try {
    const response = await textToSpeech(inputText.value, {
      voice: selectedVoice.value,
      speed: ttsSpeed.value
    })

    if (response) {
      const audioBlob = response
      const audioUrl = URL.createObjectURL(audioBlob)

      // 停止当前播放的音频
      if (currentAudio.value) {
        currentAudio.value.pause()
      }

      currentAudio.value = new Audio(audioUrl)
      currentAudio.value.play()
      isTTSPlaying.value = true

      currentAudio.value.onended = () => {
        isTTSPlaying.value = false
        URL.revokeObjectURL(audioUrl)
      }

      ElMessage.success('开始播放语音')
    }
  } catch (error) {
    console.error('文字转语音失败:', error)
    ElMessage.error('文字转语音失败，请重试')
  } finally {
    isTTSLoading.value = false
  }
}

const stopTTS = () => {
  if (currentAudio.value) {
    currentAudio.value.pause()
    currentAudio.value = null
    isTTSPlaying.value = false
  }
}

const handleTextInput = () => {
  // 文本输入处理
}

const clearText = () => {
  inputText.value = ''
  result.value = null
  enhancementData.value = null
  deleteAudio()
  stopTTS()
}

const clearChatHistory = () => {
  chatHistory.value = []
}

const clearAllConversations = () => {
  conversations.value = []
  currentConversationId.value = null
  chatHistory.value = []
  localStorage.removeItem(STORAGE_KEY)
}

const addTestChatItem = () => {
  const testItem = {
    text: '这是一条测试聊天记录',
    confidence: 0.95,
    timestamp: new Date(),
    type: 'test'
  }
  chatHistory.value.push(testItem)
  console.log('测试聊天记录已添加:', testItem)
  console.log('当前聊天记录数量:', chatHistory.value.length)
}

const sendTextMessage = async () => {
  if (!inputText.value.trim() || isProcessing.value) return

  const currentText = inputText.value
  const userMessage = {
    type: 'user',
    text: currentText,
    timestamp: new Date()
  }

  const msgs = ensureActiveConversation(currentText)
  if (msgs) {
    msgs.push(userMessage)
    const conv = currentConversation.value
    if (conv && conv.title === '新对话') conv.title = currentText.slice(0, 40) + (currentText.length > 40 ? '...' : '')
  }
  inputText.value = ''

  await sendToAI(userMessage)
}

const sendToAI = async (userMessage) => {
  isProcessing.value = true

  const msgs = ensureActiveConversation(userMessage.text)
  const aiMessage = {
    type: 'ai',
    text: '正在处理您的请求...',
    timestamp: new Date(),
    progress: {
      percentage: 0,
      status: '',
      text: '正在分析语音内容...'
    },
    serverLogs: []
  }
  if (msgs) msgs.push(aiMessage)
  scrollToBottom()

  try {
    const response = await sendVoiceToPRD({
      text: userMessage.text,
      audioContext: {
        timestamp: userMessage.timestamp.toISOString(),
        userAgent: navigator.userAgent,
        recordingDuration: recordingTime.value
      },
      userContext: {
        currentProject: getCurrentProjectContext(),
        lockedProject: getCurrentProjectContext(),
        userPreferences: getUserPreferences()
      }
    })

    if (response.success) {
      // 更新AI消息
      aiMessage.text = response.message || '处理完成'
      aiMessage.progress = {
        percentage: 100,
        status: 'success',
        text: '处理完成'
      }
      aiMessage.serverLogs = [
        {
          timestamp: new Date(),
          level: 'info',
          message: '语音识别增强完成'
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `置信度: ${(response.speechEnhancement.confidence * 100).toFixed(1)}%`
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `匹配项目: ${response.classification.matchedProject}`
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `匹配度: ${(response.classification.confidence * 100).toFixed(1)}%`
        }
      ]

      // 保存到store
      speechStore.addHistoryItem({
        id: Date.now(),
        originalText: response.speechEnhancement.originalText,
        enhancedText: response.speechEnhancement.enhancedText,
        confidence: response.speechEnhancement.confidence,
        classification: response.classification,
        timestamp: new Date()
      })

      ElMessage.success('语音内容已成功优化、分类并添加到PRD文档')
    } else {
      aiMessage.text = response.error || '处理失败'
      aiMessage.progress = {
        percentage: 0,
        status: 'exception',
        text: '处理失败'
      }
      aiMessage.serverLogs = [
        {
          timestamp: new Date(),
          level: 'error',
          message: response.error || '处理失败'
        }
      ]

      ElMessage.error(response.error || '处理失败')
    }
  } catch (error) {
    console.error('发送失败:', error)
    aiMessage.text = '网络错误，请检查连接后重试'
    aiMessage.progress = {
      percentage: 0,
      status: 'exception',
      text: '网络错误'
    }
    aiMessage.serverLogs = [
      {
        timestamp: new Date(),
        level: 'error',
        message: '网络错误，请检查连接后重试'
      }
    ]

    ElMessage.error('网络错误，请检查连接后重试')
  } finally {
    isProcessing.value = false
    scrollToBottom()
  }
}

const clearResult = () => {
  result.value = null
  enhancementData.value = null
}

const getCurrentProjectContext = () => {
  return currentConversation.value?.lockedProject ?? null
}

const getUserPreferences = () => {
  return {
    language: 'zh-CN',
    domain: 'medical',
    enhanceSpeech: true
  }
}



const getBeforeText = (index) => {
  if (index === 0) {
    return enhancementData.value?.originalText || '原始文本'
  }
  return enhancementData.value?.processingStages[index - 1]?.text || '上一步结果'
}

const getConfidenceColor = (confidence) => {
  if (confidence >= 0.8) return '#67c23a'
  if (confidence >= 0.6) return '#e6a23c'
  return '#f56c6c'
}

const getConfidenceLevel = (confidence) => {
  if (confidence >= 0.8) return '高'
  if (confidence >= 0.6) return '中'
  return '低'
}

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

const formatChatTime = (timestamp) => {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

// 获取处理阶段名称
const getStageName = (stage) => {
  const stageNames = {
    'original': '原始识别',
    'basic': '基础纠错',
    'medical': '专业术语优化',
    'context': '上下文优化',
    'validated': '语义验证'
  }
  return stageNames[stage] || stage
}

// 获取分类类型
const getClassificationType = (confidence) => {
  if (confidence >= 0.8) return 'success'
  if (confidence >= 0.6) return 'warning'
  return 'info'
}

const selectConversation = (convId) => {
  currentConversationId.value = convId
  sidebarVisible.value = false
  inputText.value = ''
}

const deleteConversation = async (convId) => {
  try {
    await ElMessageBox.confirm(
      '确定要删除这条对话吗？',
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    const idx = conversations.value.findIndex(c => c.id === convId)
    if (idx >= 0) {
      conversations.value.splice(idx, 1)
      if (currentConversationId.value === convId) {
        currentConversationId.value = conversations.value[0]?.id ?? null
      }
    }
  } catch {
    // 用户取消
  }
}

const formatConversationTime = (timestamp) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return date.toLocaleDateString('zh-CN')
}

const startNewConversation = () => {
  createNewConversation('新对话')
  inputText.value = ''
}

const scrollToBottom = () => {
  nextTick(() => {
    if (chatMessagesRef.value) {
      chatMessagesRef.value.scrollTop = chatMessagesRef.value.scrollHeight
    }
  })
}

const formatLogTime = (timestamp) => {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

const particleStyle = (i) => {
  const size = 2 + Math.random() * 3
  return {
    width: `${size}px`,
    height: `${size}px`,
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
    animationDelay: `${Math.random() * 6}s`,
    animationDuration: `${4 + Math.random() * 8}s`,
    opacity: 0.15 + Math.random() * 0.35,
  }
}
</script>

<style scoped>
/* ===== Page Layout ===== */
.chat-page {
  min-height: 100vh;
  background: var(--bg-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
  position: relative;
  overflow: hidden;
}

/* Background particles */
.bg-particles {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.particle {
  position: absolute;
  background: var(--accent-cyan);
  border-radius: 50%;
  animation: particle-float linear infinite;
}

@keyframes particle-float {
  0%, 100% { transform: translateY(0) translateX(0); opacity: 0; }
  10% { opacity: 1; }
  90% { opacity: 1; }
  50% { transform: translateY(-40px) translateX(20px); }
}

/* ===== Chat Container ===== */
.chat-container {
  background: var(--bg-glass);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xl);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  max-width: 1000px;
  width: 100%;
  height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  z-index: 1;
  box-shadow: var(--shadow-lg), 0 0 60px rgba(0, 212, 255, 0.03);
}

/* ===== Header ===== */
.chat-header {
  padding: 18px 28px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(10, 15, 30, 0.5);
  backdrop-filter: blur(10px);
}

.header-left {
  flex: 1;
}

.chat-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 22px;
  flex-shrink: 0;
  font-weight: 700;
  margin: 0 0 4px 0;
  font-family: 'Inter', sans-serif;
}

.title-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal));
  color: var(--bg-primary);
  border-radius: 8px;
  font-weight: 800;
  font-size: 16px;
  letter-spacing: -0.02em;
}

.chat-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
  letter-spacing: 0.06em;
  font-weight: 400;
}

.btn-ghost {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-subtle) !important;
  color: var(--text-secondary) !important;
  border-radius: var(--radius-sm) !important;
  font-size: 13px !important;
  transition: all var(--transition-normal) !important;
}

.btn-ghost :deep(.el-icon) {
  margin-right: 6px;
}

.btn-ghost:hover {
  border-color: var(--border-hover) !important;
  color: var(--text-primary) !important;
  background: var(--bg-card-hover) !important;
}

.btn-ghost-danger {
  background: transparent !important;
  border: 1px solid rgba(244, 63, 94, 0.2) !important;
  color: var(--accent-rose) !important;
  border-radius: var(--radius-sm) !important;
  font-size: 12px !important;
}

.btn-ghost-danger :deep(.el-icon) {
  margin-right: 6px;
}

.btn-ghost-danger:hover {
  background: rgba(244, 63, 94, 0.1) !important;
  border-color: rgba(244, 63, 94, 0.4) !important;
}

/* ===== Messages Area ===== */
.chat-messages {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 24px 24px;
  background: transparent;
}

/* ===== Welcome Screen（紧凑布局，首屏无需滚动） ===== */
.welcome-message {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  padding: 12px 24px 24px;
  text-align: center;
  box-sizing: border-box;
}

.welcome-content {
  animation: fadeIn 0.8s ease-out;
  width: 100%;
  max-width: 100%;
}

.welcome-badge {
  display: inline-block;
  padding: 4px 14px;
  border: 1px solid var(--border-accent);
  border-radius: 50px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--accent-cyan);
  margin-bottom: 16px;
  background: var(--accent-cyan-dim);
  white-space: nowrap;
}

.welcome-title {
  font-size: 42px;
  font-weight: 800;
  line-height: 1.15;
  margin-bottom: 12px;
  font-family: 'Inter', 'PingFang SC', sans-serif;
}

.gradient-text-hero {
  background: linear-gradient(135deg, var(--accent-cyan) 0%, var(--accent-teal) 40%, #fff 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.welcome-desc {
  color: var(--text-secondary);
  font-size: 14px;
  margin-bottom: 20px;
  line-height: 1.5;
  max-width: 420px;
  margin-left: auto;
  margin-right: auto;
}

.welcome-stats {
  display: flex;
  justify-content: center;
  gap: 32px;
  margin-bottom: 24px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-value {
  font-size: 26px;
  font-weight: 800;
  font-family: 'Inter', sans-serif;
}

.stat-value.cyan { color: var(--accent-cyan); }
.stat-value.green { color: var(--accent-emerald); }
.stat-value.purple { color: var(--accent-purple); }

.stat-label {
  font-size: 11px;
  color: var(--text-muted);
  letter-spacing: 0.04em;
}

.welcome-features {
  display: flex;
  gap: 16px;
  justify-content: center;
  flex-wrap: wrap;
}

.feature-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  transition: all var(--transition-normal);
  min-width: 100px;
}

.feature-item:hover {
  background: var(--bg-card-hover);
  border-color: var(--border-accent);
  transform: translateY(-2px);
}

.feature-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: var(--accent-cyan-dim);
}

.feature-icon .el-icon {
  font-size: 18px;
  color: var(--accent-cyan);
}

/* ===== Message Items ===== */
.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
  animation: fadeIn 0.3s ease-out;
}

.message-item.message-highlight {
  border-radius: var(--radius-md);
  animation: messageHighlight 2s ease-out;
}

@keyframes messageHighlight {
  0% { box-shadow: 0 0 0 2px rgba(0, 212, 255, 0.5); background: var(--accent-cyan-dim); }
  100% { box-shadow: none; background: transparent; }
}

.message-item.user {
  flex-direction: row-reverse;
}

.message-avatar {
  flex-shrink: 0;
}

.message-avatar :deep(.el-avatar) {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-subtle) !important;
  color: var(--accent-cyan) !important;
}

.message-item.user .message-avatar :deep(.el-avatar) {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  color: var(--bg-primary) !important;
  border: none !important;
}

.message-content {
  flex: 1;
  max-width: 72%;
}

.message-item.user .message-content {
  flex: 0 1 auto;
  width: fit-content;
  min-width: 120px;
  max-width: min(72%, 520px);
  text-align: right;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

.message-item.user .message-header {
  justify-content: flex-end;
}

.message-sender {
  font-weight: 600;
  color: var(--text-secondary);
}

.message-text {
  background: var(--bg-card);
  padding: 14px 18px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  word-wrap: break-word;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.6;
  text-align: left;
}

.message-item.user .message-text {
  background: linear-gradient(135deg, rgba(0, 212, 255, 0.15), rgba(0, 255, 213, 0.1));
  border-color: rgba(0, 212, 255, 0.2);
  color: var(--text-primary);
}

.audio-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.message-audio {
  width: 100%;
  height: 36px;
  border-radius: 6px;
  filter: invert(0.85) hue-rotate(180deg);
}

.audio-transcription {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.message-progress {
  margin-top: 12px;
  padding: 12px;
  background: var(--bg-card);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
}

.progress-text {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-muted);
}

/* AI Processing Stages */
.ai-processing {
  margin-top: 14px;
  padding: 14px;
  background: rgba(0, 212, 255, 0.04);
  border-radius: var(--radius-md);
  border: 1px solid rgba(0, 212, 255, 0.1);
}

.processing-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-weight: 600;
  color: var(--accent-cyan);
  font-size: 13px;
}

.processing-stages {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.processing-stage {
  padding: 10px 14px;
  background: var(--bg-card);
  border-radius: var(--radius-sm);
  border-left: 3px solid var(--accent-emerald);
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.stage-name {
  font-weight: 600;
  color: var(--accent-emerald);
  font-size: 13px;
}

.stage-icon {
  color: var(--accent-emerald);
  font-size: 14px;
}

.stage-text {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
  background: rgba(255, 255, 255, 0.02);
  padding: 8px;
  border-radius: 4px;
}

/* Medical Terms */
.medical-terms {
  margin-top: 14px;
  padding: 14px;
  background: rgba(16, 185, 129, 0.05);
  border-radius: var(--radius-md);
  border: 1px solid rgba(16, 185, 129, 0.15);
}

.terms-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-weight: 600;
  color: var(--accent-emerald);
  font-size: 13px;
}

.terms-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.terms-list :deep(.el-tag) {
  background: rgba(16, 185, 129, 0.1) !important;
  color: var(--accent-emerald) !important;
  border: 1px solid rgba(16, 185, 129, 0.2) !important;
}

/* Classification */
.classification {
  margin-top: 14px;
  padding: 14px;
  background: rgba(245, 158, 11, 0.05);
  border-radius: var(--radius-md);
  border: 1px solid rgba(245, 158, 11, 0.15);
}

.classification-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-weight: 600;
  color: var(--accent-amber);
  font-size: 13px;
}

.classification-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.confidence {
  font-size: 12px;
  color: var(--accent-amber);
  font-weight: 500;
}

/* Server Logs */
.server-logs {
  margin-top: 12px;
  border-top: 1px solid var(--border-subtle);
  padding-top: 12px;
}

.logs-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
}

.logs-content {
  background: var(--bg-tertiary);
  border-radius: 6px;
  padding: 8px;
  max-height: 120px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  gap: 8px;
  font-size: 11px;
  margin-bottom: 3px;
  padding: 3px 6px;
  border-radius: 3px;
  font-family: 'Menlo', 'Consolas', monospace;
}

.log-item.info { color: var(--accent-cyan); }
.log-item.error { color: var(--accent-rose); }
.log-item.warning { color: var(--accent-amber); }

.log-time {
  font-weight: 600;
  min-width: 60px;
  color: var(--text-muted);
}

/* ===== Input Area ===== */
.chat-input-area {
  padding: 18px 24px;
  border-top: 1px solid var(--border-subtle);
  background: rgba(10, 15, 30, 0.5);
  backdrop-filter: blur(10px);
}

.input-container {
  display: flex;
  gap: 12px;
  align-items: center;
}

.chat-input-with-send {
  flex: 1;
  min-width: 0;
}

.chat-input-with-send :deep(.el-input__wrapper) {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-subtle) !important;
  border-radius: var(--radius-sm) !important;
  box-shadow: none !important;
  padding: 8px 12px !important;
}

.chat-input-with-send :deep(.el-input__suffix) {
  align-items: center;
}

.chat-input-with-send :deep(.el-input__inner) {
  color: var(--text-primary) !important;
  font-size: 14px !important;
}

.chat-input-with-send :deep(.el-input__suffix .send-btn-inner) {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  border: none !important;
  color: var(--bg-primary) !important;
  margin-left: 4px;
}

.chat-input-with-send :deep(.el-input__suffix .send-btn-inner:hover:not(:disabled)) {
  box-shadow: 0 2px 8px rgba(0, 212, 255, 0.3) !important;
}

.chat-input-with-send :deep(.el-input__wrapper:hover),
.chat-input-with-send :deep(.el-input__wrapper.is-focus) {
  border-color: var(--accent-cyan) !important;
  box-shadow: 0 0 0 2px rgba(0, 212, 255, 0.08) !important;
}

.input-mic-btn {
  flex-shrink: 0;
}

.input-mic-btn.el-button--primary {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  border: none !important;
  color: var(--bg-primary) !important;
}

.input-mic-btn.el-button--danger {
  background: linear-gradient(135deg, var(--accent-rose), #e11d48) !important;
  border: none !important;
}

.recording-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 14px;
  background: rgba(244, 63, 94, 0.08);
  border: 1px solid rgba(244, 63, 94, 0.15);
  border-radius: var(--radius-sm);
  color: var(--accent-rose);
  font-size: 13px;
  flex-wrap: wrap;
}

.recording-cancel-btn {
  margin-left: auto;
}

.recording-icon {
  animation: pulse 1s infinite;
  color: var(--accent-rose);
}

.interim-text {
  display: block;
  width: 100%;
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-primary);
  background: var(--bg-card);
  padding: 8px 12px;
  border-radius: 6px;
  line-height: 1.5;
  border: 1px solid var(--border-subtle);
}

/* ===== Sidebar ===== */
.sidebar-content {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-secondary);
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-subtle);
}

.sidebar-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sidebar-close {
  color: var(--text-muted) !important;
  padding: 4px !important;
}

.sidebar-close:hover {
  color: var(--text-primary) !important;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 15px;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 700;
  background: var(--accent-cyan-dim);
  color: var(--accent-cyan);
  border-radius: 10px;
}

.sidebar-chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.sidebar-chat-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  margin-bottom: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.sidebar-chat-item:hover {
  background: var(--bg-card-hover);
  border-color: var(--border-hover);
}

.sidebar-chat-item.active {
  border-color: var(--border-accent);
  background: var(--accent-cyan-dim);
}

.chat-item-main {
  flex: 1;
  min-width: 0;
}

.chat-item-delete {
  flex-shrink: 0;
  padding: 4px;
  opacity: 0.5;
}

.chat-item-delete:hover {
  opacity: 1;
}

.chat-item-delete .el-icon {
  font-size: 14px;
}

.sidebar-chat-item .chat-time {
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.sidebar-chat-item .chat-text {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.chat-empty {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 36px;
  margin-bottom: 12px;
  opacity: 0.5;
}

.chat-role {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  margin-right: 6px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.sidebar-chat-item.user .chat-role {
  background: var(--accent-cyan-dim);
  color: var(--accent-cyan);
}

.sidebar-chat-item.ai .chat-role,
.sidebar-chat-item.workflow .chat-role {
  background: rgba(16, 185, 129, 0.12);
  color: var(--accent-emerald);
}

.sidebar-chat-item.system .chat-role {
  background: rgba(139, 92, 246, 0.12);
  color: var(--accent-purple);
}

/* ===== Workflow Panel ===== */
.workflow-inline-panel {
  padding: 4px 0;
}

.workflow-inline-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 14px;
}

.workflow-steps {
  display: flex;
  flex-direction: column;
  gap: 0;
  position: relative;
}

.workflow-step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  position: relative;
  transition: background var(--transition-fast);
}

.workflow-step:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 28px;
  top: 36px;
  bottom: -6px;
  width: 2px;
  background: var(--border-subtle);
}

.workflow-step.completed:not(:last-child)::after {
  background: var(--accent-emerald);
}

.workflow-step.running {
  background: rgba(0, 212, 255, 0.04);
}

.step-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
}

.icon-done { font-size: 16px; }
.icon-error { font-size: 16px; }
.icon-pending { font-size: 14px; opacity: 0.4; }

.spinner-sm {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid var(--border-subtle);
  border-top-color: var(--accent-cyan);
  border-radius: 50%;
  animation: spin-sm 0.8s linear infinite;
}

@keyframes spin-sm {
  to { transform: rotate(360deg); }
}

.step-content {
  flex: 1;
  min-width: 0;
}

.step-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.workflow-step.completed .step-label {
  color: var(--accent-emerald);
}

.workflow-step.error .step-label {
  color: var(--accent-rose);
}

.step-message {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-list-inline {
  margin-top: 8px;
  padding-left: 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.task-item-inline {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  gap: 6px;
}

.task-item-inline .task-num {
  color: var(--text-muted);
  flex-shrink: 0;
}

.task-item-inline .task-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* AI Output */
.workflow-ai-output {
  margin-top: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-tertiary);
  overflow: hidden;
}

.ai-output-header {
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid var(--border-subtle);
}

.ai-output-content {
  padding: 12px 14px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 11px;
  color: var(--text-secondary);
  line-height: 1.6;
  max-height: 160px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

/* Workflow Logs */
.workflow-logs {
  margin-top: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.workflow-logs-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 14px;
  background: var(--bg-card);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  user-select: none;
  transition: background var(--transition-fast);
}

.workflow-logs-toggle:hover {
  background: var(--bg-card-hover);
}

.workflow-logs-content {
  max-height: 200px;
  overflow-y: auto;
  padding: 8px 12px;
  background: var(--bg-tertiary);
}

.wf-log-item {
  display: flex;
  gap: 8px;
  font-size: 11px;
  padding: 3px 6px;
  border-radius: 3px;
  margin-bottom: 2px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
}

.wf-log-item.info { color: var(--accent-cyan); }
.wf-log-item.success { color: var(--accent-emerald); }
.wf-log-item.warn { color: var(--accent-amber); }
.wf-log-item.error { color: var(--accent-rose); }

.wf-log-item.clickable {
  cursor: pointer;
}

.wf-log-item.clickable:hover {
  background: var(--accent-cyan-dim);
}

.wf-log-item .open-icon {
  margin-left: 2px;
  font-size: 12px;
  vertical-align: middle;
  color: var(--accent-cyan);
}

.wf-log-time {
  flex-shrink: 0;
  color: var(--text-muted);
}

.wf-log-msg {
  word-break: break-all;
}

/* ===== Dev Server Panel ===== */
.dev-server-panel {
  margin-top: 14px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--bg-card);
}

.dev-server-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid var(--border-subtle);
}

.dev-server-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.dev-server-actions {
  display: flex;
  gap: 8px;
}

.dev-server-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 16px;
  color: var(--text-muted);
  font-size: 13px;
}

.dev-server-preview {
  border-top: 1px solid var(--border-subtle);
}

.preview-url-bar {
  padding: 8px 14px;
  background: var(--bg-tertiary);
  color: var(--text-muted);
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.preview-iframe {
  width: 100%;
  height: 480px;
  border: none;
  display: block;
  background: white;
}

.dev-server-output {
  border-top: 1px solid var(--border-subtle);
}

.dev-output-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 14px;
  background: var(--bg-card);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  user-select: none;
}

.dev-output-toggle:hover {
  background: var(--bg-card-hover);
}

.dev-output-content {
  padding: 12px 14px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 11px;
  color: var(--text-secondary);
  background: var(--bg-tertiary);
  line-height: 1.6;
  max-height: 200px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

/* ===== 右侧预览抽屉 ===== */
.preview-drawer :deep(.el-drawer) {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.preview-drawer-inner {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.preview-drawer-resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: ew-resize;
  z-index: 10;
  background: transparent;
  transition: background 0.15s;
}
.preview-drawer-resize-handle:hover,
.preview-drawer-resize-handle:active {
  background: rgba(99, 102, 241, 0.3);
}

.preview-drawer :deep(.el-drawer__header) {
  color: var(--text-primary);
  border-bottom: 1px solid var(--border-subtle);
  margin-bottom: 0;
  padding: 16px 20px;
  flex-shrink: 0;
}

.preview-drawer :deep(.el-drawer__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
  min-height: 0;
}

.preview-drawer-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

.preview-tabs {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.preview-tabs :deep(.el-tabs__header) {
  padding-left: 16px;
}

.preview-tabs :deep(.el-tabs__content) {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.preview-tabs :deep(.el-tabs__content-wrap) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.preview-tabs :deep(.el-tabs__content) {
  flex: 1;
  min-height: 0;
}

.preview-tabs :deep(.el-tab-pane) {
  height: 100%;
  overflow: auto;
  padding: 12px 0 24px 0;
}

.preview-tabs :deep(.tab-pane-dev) {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  position: relative;
  height: 100%;
}

/* 确保运行预览内的地址栏和内容正确展示，iframe 全高 */
.preview-tabs :deep(.tab-pane-dev) > div {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
}

/* 工作流与日志 tab */
.workflow-drawer-panel {
  height: 100%;
  overflow: auto;
  padding: 12px 16px 24px;
}

.workflow-drawer-empty {
  padding: 40px 20px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

.workflow-drawer-empty .hint {
  margin-top: 8px;
  font-size: 12px;
  opacity: 0.8;
}

.workflow-drawer-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.workflow-drawer-step {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-card);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
}

.workflow-drawer-step .step-icon {
  flex-shrink: 0;
}

.workflow-drawer-step .step-body {
  flex: 1;
  min-width: 0;
}

.workflow-drawer-step .step-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.workflow-drawer-step .step-msg {
  font-size: 12px;
  color: var(--text-muted);
}

.workflow-drawer-step .task-list {
  margin-top: 8px;
  padding-left: 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.workflow-drawer-step .task-item {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  gap: 6px;
}

.workflow-drawer-step .task-item .task-num {
  color: var(--text-muted);
  flex-shrink: 0;
}

.workflow-drawer-step .task-item .task-title {
  flex: 1;
}

.workflow-drawer-logs {
  margin-top: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.workflow-drawer-logs .logs-title {
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--bg-tertiary);
}

.workflow-drawer-logs .logs-list {
  max-height: 200px;
  overflow-y: auto;
  padding: 8px 12px;
}

.workflow-drawer-ai {
  margin-top: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.workflow-drawer-ai .ai-title {
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--bg-tertiary);
}

.workflow-drawer-ai .ai-content {
  padding: 12px 14px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 11px;
  color: var(--text-secondary);
  line-height: 1.6;
  max-height: 160px;
  overflow-y: auto;
  white-space: pre-wrap;
  margin: 0;
}

/* PRD 与任务 合并 tab */
.prd-tasks-panel {
  height: 100%;
  min-height: 300px;
  overflow: auto;
  padding: 12px 16px 24px 16px;
}

.prd-tasks-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 24px;
  color: var(--text-muted);
  font-size: 14px;
}

.prd-tasks-section {
  margin-bottom: 24px;
}

.prd-tasks-section:last-child {
  margin-bottom: 0;
}

.prd-tasks-section .section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-subtle);
}

.tasks-preview-panel {
  height: 100%;
  min-height: 300px;
  overflow: auto;
  padding: 12px 16px 24px 16px;
}

.tasks-loading,
.tasks-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: var(--text-muted);
  font-size: 14px;
}

.tasks-empty {
  padding: 16px;
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
}

.tasks-empty .hint {
  margin-top: 8px;
  font-size: 12px;
  opacity: 0.8;
}

.tasks-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tasks-metadata {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
  padding: 8px 12px;
  background: var(--bg-tertiary);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-secondary);
}

.tasks-metadata .meta-project {
  font-weight: 600;
  color: var(--text-primary);
}

.task-card {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.task-card:hover {
  border-color: rgba(0, 212, 255, 0.3);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.task-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.task-card-header .task-id {
  font-weight: 700;
  color: var(--accent-cyan);
  font-size: 13px;
}

.task-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.task-card-desc {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
  margin-bottom: 4px;
}

.task-card-deps {
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.task-card-details {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 6px;
}

.task-card-details summary {
  cursor: pointer;
  color: var(--text-secondary);
}

.task-card-details p {
  margin: 6px 0 0 0;
  padding: 8px;
  background: var(--bg-tertiary);
  border-radius: var(--radius-sm);
  line-height: 1.5;
}

.prd-preview-panel {
  height: 100%;
  min-height: 300px;
  overflow: auto;
  padding: 12px 16px 24px 16px;
}

.prd-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 24px;
  color: var(--text-muted);
  font-size: 14px;
}

/* PRD 卡片式布局 */
.prd-cards {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.prd-card {
  background: var(--bg-card);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.prd-card:hover {
  border-color: rgba(0, 212, 255, 0.3);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.prd-card.no-match {
  border-left: 3px solid var(--accent-amber);
}

.prd-card:not(.no-match) {
  border-left: 3px solid var(--accent-emerald);
}

.prd-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--bg-tertiary);
  border-bottom: 1px solid var(--border-subtle);
}

.prd-time {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-muted);
}

.prd-time .el-icon {
  font-size: 14px;
  opacity: 0.8;
}

.prd-status-tag {
  font-weight: 500;
}

.prd-project-info {
  padding: 16px;
  border-bottom: 1px solid var(--border-subtle);
}

.prd-project-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.prd-project-desc {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  margin-bottom: 10px;
}

.prd-project-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-muted);
}

.prd-project-meta .meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.prd-project-meta .el-icon {
  font-size: 12px;
  color: var(--accent-cyan);
}

.prd-no-match {
  padding: 16px;
  border-bottom: 1px solid var(--border-subtle);
}

.no-match-reason {
  font-size: 14px;
  color: var(--accent-amber);
  margin: 0 0 8px 0;
  font-weight: 500;
}

.no-match-suggestion {
  font-size: 12px;
  color: var(--text-muted);
  margin: 0 0 12px 0;
  line-height: 1.5;
}

.prd-project-list {
  margin-top: 12px;
}

.prd-project-list .list-label {
  font-size: 12px;
  color: var(--text-muted);
  margin-right: 8px;
}

.project-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.project-tag {
  font-size: 11px;
}

.prd-requirement {
  padding: 16px;
}

.requirement-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 8px;
}

.requirement-text {
  font-size: 14px;
  color: var(--text-primary);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.prd-classification {
  padding: 10px 16px;
  font-size: 12px;
  color: var(--text-muted);
  background: var(--bg-tertiary);
  border-top: 1px solid var(--border-subtle);
}

.prd-fallback {
  padding: 16px;
}

.prd-content {
  padding: 16px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
}

.prd-empty, .dev-empty {
  flex: 1;
  min-height: 60px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  color: var(--text-muted);
  text-align: center;
}

.prd-empty .hint, .dev-empty .hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-muted);
  opacity: 0.8;
}

.dev-preview-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dev-iframe-wrap {
  flex: 1;
  min-height: 600px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dev-url-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: var(--bg-tertiary);
  border-bottom: 1px solid var(--border-subtle);
  min-height: 44px;
}

.dev-url-input {
  flex: 1;
  min-width: 0;
}

.dev-url-input :deep(.el-input__wrapper) {
  background: var(--bg-card);
  box-shadow: 0 0 0 1px var(--border-subtle);
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 12px;
  color: var(--text-primary);
}

.dev-url-input :deep(.el-input__wrapper:hover),
.dev-url-input :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--accent-cyan);
}

.dev-preview-iframe {
  flex: 1 1 0;
  width: 100%;
  min-height: 400px;
  border: none;
  background: white;
  display: block;
}

/* ===== Animations ===== */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ===== Responsive ===== */
@media (max-width: 768px) {
  .chat-page {
    padding: 4px;
    padding-top: env(safe-area-inset-top, 0);
  }

  .chat-container {
    height: 100dvh;
    height: 100svh;
    max-height: -webkit-fill-available;
    border-radius: var(--radius-md);
  }

  .chat-header {
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
  }

  .header-left {
    flex: 1 1 100%;
    order: 1;
  }

  .header-right {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    order: 2;
    width: 100%;
    justify-content: flex-end;
  }

  .header-right .btn-ghost {
    padding: 8px 12px !important;
    font-size: 12px !important;
    min-height: 40px;
    min-width: 44px;
  }

  .header-right .btn-ghost :deep(.el-icon) {
    margin-right: 4px;
  }

  .chat-title {
    font-size: 18px;
  }

  .title-icon {
    width: 28px;
    height: 28px;
    font-size: 14px;
  }

  .chat-subtitle {
    font-size: 12px;
  }

  .chat-messages {
    padding: 12px 16px 16px;
  }

  .welcome-message {
    padding: 8px 16px 16px;
  }

  .welcome-title {
    font-size: 32px;
    margin-bottom: 8px;
  }

  .welcome-desc {
    font-size: 13px;
    margin-bottom: 16px;
    max-width: 100%;
  }

  .welcome-stats {
    gap: 16px;
    margin-bottom: 20px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .stat-item {
    min-width: 0;
    flex: 1 1 80px;
  }

  .stat-value {
    font-size: 20px;
  }

  .stat-label {
    font-size: 10px;
  }

  .welcome-features {
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .feature-item {
    min-width: 80px;
    padding: 10px 14px;
    font-size: 11px;
    gap: 6px;
  }

  .feature-icon {
    width: 32px;
    height: 32px;
  }

  .feature-icon .el-icon {
    font-size: 16px;
  }

  .message-content {
    max-width: 85%;
  }

  .chat-input-area {
    padding: 12px 16px;
    padding-bottom: calc(12px + env(safe-area-inset-bottom, 0));
  }

  .input-container {
    flex-direction: row;
    align-items: center;
    flex-wrap: nowrap;
  }

  .chat-input-with-send {
    flex: 1;
    min-width: 0;
  }

  .input-mic-btn {
    flex-shrink: 0;
    min-width: 44px;
    min-height: 44px;
  }
}

/* 小屏手机（<480px） */
@media (max-width: 480px) {
  .chat-page {
    padding: 0;
  }

  .chat-container {
    border-radius: 0;
    border: none;
  }

  .chat-header {
    padding: 10px 12px;
  }

  .header-right .btn-ghost {
    padding: 6px 10px !important;
    font-size: 11px !important;
  }

  .header-right .btn-ghost span:not(.el-icon) {
    display: none;
  }

  .header-right .btn-ghost :deep(.el-icon) {
    margin-right: 0;
  }

  .welcome-title {
    font-size: 28px;
  }

  .welcome-stats {
    gap: 12px;
  }

  .stat-value {
    font-size: 18px;
  }

  .stat-label {
    font-size: 9px;
  }

  .feature-item {
    min-width: 70px;
    padding: 8px 10px;
    font-size: 10px;
  }

  /* 预览抽屉小屏：右侧抽屉时全宽 */
  .preview-drawer:not(.preview-drawer--mobile) :deep(.el-drawer) {
    width: 100% !important;
    max-width: 100%;
  }
}

/* 移动端：预览抽屉从下方弹出 */
.preview-drawer--mobile :deep(.el-drawer) {
  width: 100% !important;
  max-width: 100%;
  border-radius: 16px 16px 0 0;
  max-height: 85vh;
}

.preview-drawer--mobile .preview-drawer-inner {
  padding-bottom: env(safe-area-inset-bottom, 0);
}
</style>