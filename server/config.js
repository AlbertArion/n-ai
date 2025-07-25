// 日志级别配置
const LOG_LEVELS = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
};

// 当前日志级别
const LOG_LEVEL = process.env.LOG_LEVEL ? LOG_LEVELS[process.env.LOG_LEVEL.toLowerCase()] : LOG_LEVELS.info;

// 主配置对象
const CONFIG = {
    // 项目信息
    projectName: process.env.PROJECT_NAME || 'AI-Niuma',
    projectVersion: process.env.PROJECT_VERSION || '1.0.0',
    
    // AI模型配置
    model: process.env.MODEL || 'qwen3-coder-max',
    maxTokens: parseInt(process.env.MAX_TOKENS || '4000'),
    temperature: parseFloat(process.env.TEMPERATURE || '0.7'),
    
    // 功能配置
    useChinese: process.env.USE_CHINESE === 'true' || true,
    debug: process.env.DEBUG === 'true' || false,
    
    // 任务配置
    defaultSubtasks: parseInt(process.env.DEFAULT_SUBTASKS || '3'),
    defaultPriority: process.env.DEFAULT_PRIORITY || 'medium',
    
    // 日志配置
    logLevel: process.env.LOG_LEVEL || 'info',
    
    // API配置
    geminiBaseUrl: process.env.GEMINI_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1'
};

export { CONFIG, LOG_LEVELS, LOG_LEVEL }; 