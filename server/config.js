// 统一配置文件
export const CONFIG = {
  // 通义大模型API配置
  TONGYI_API_KEY: process.env.TONGYI_API_KEY || 'sk-94f7879f91794dc38fbb0d63f6456de9',
  TONGYI_STT_URL: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/speech-translation/transcription',
  TONGYI_TTS_URL: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2audio/speech-sambert-hifigan',
  
  // 服务器配置
  PORT: process.env.PORT || 8081,
  HOST: process.env.HOST || 'localhost',
  
  // 微信配置
  WECHAT_APP_ID: process.env.WECHAT_APP_ID || 'wx7a339130c3ff4961',
  WECHAT_APP_SECRET: process.env.WECHAT_APP_SECRET || 'fab5faee1818851ee8bd465b72245bba',
  
  // 开发模式配置
  DEV_MODE: process.env.NODE_ENV !== 'production',
  
  // 日志配置
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  
  // 文件上传配置
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_AUDIO_TYPES: ['audio/wav', 'audio/mp3', 'audio/webm', 'audio/ogg'],
  
  // 语音语义增强配置
  MEDICAL_DOMAIN: 'medical',
  DEFAULT_LANGUAGE: 'zh-CN',
  DEFAULT_CONFIDENCE: 0.8,
  
  // 项目分类配置
  CLASSIFICATION_THRESHOLD: 0.6,

  // 未匹配项目时，新建项目根目录（在此目录下创建新项目文件夹）
  NEW_PROJECT_BASE_PATH: process.env.NEW_PROJECT_BASE_PATH || '/Users/albert/workspace/geminicli',
  
  // 缓存配置
  CACHE_TTL: 3600, // 1小时
};

// 检查配置是否有效
export function validateConfig() {
  const errors = [];
  
  if (!CONFIG.TONGYI_API_KEY) {
    errors.push('TONGYI_API_KEY 未配置 - 请在环境变量中设置真实的API密钥');
  }
  
  if (!CONFIG.WECHAT_APP_ID) {
    errors.push('WECHAT_APP_ID 未配置 - 请在环境变量中设置微信AppId');
  }
  
  if (!CONFIG.WECHAT_APP_SECRET) {
    errors.push('WECHAT_APP_SECRET 未配置 - 请在环境变量中设置微信AppSecret');
  }
  
  if (CONFIG.DEV_MODE) {
    console.log('🔧 开发模式已启用');
  }
  
  if (errors.length > 0) {
    console.error('❌ 配置错误:', errors.join(', '));
    console.error('💡 请设置环境变量:');
    console.error('   TONGYI_API_KEY=your_actual_api_key');
    console.error('   WECHAT_APP_ID=your_wechat_app_id');
    console.error('   WECHAT_APP_SECRET=your_wechat_app_secret');
  }
  
  return errors.length === 0;
}

// 获取API密钥（带验证）
export function getApiKey() {
  if (!CONFIG.TONGYI_API_KEY) {
    throw new Error('TONGYI_API_KEY 未配置，请在环境变量中设置真实的API密钥');
  }
  return CONFIG.TONGYI_API_KEY;
}

// 获取微信AppId（带验证）
export function getWechatAppId() {
  if (!CONFIG.WECHAT_APP_ID) {
    throw new Error('WECHAT_APP_ID 未配置，请在环境变量中设置微信AppId');
  }
  return CONFIG.WECHAT_APP_ID;
}

// 获取微信AppSecret（带验证）
export function getWechatAppSecret() {
  if (!CONFIG.WECHAT_APP_SECRET) {
    throw new Error('WECHAT_APP_SECRET 未配置，请在环境变量中设置微信AppSecret');
  }
  return CONFIG.WECHAT_APP_SECRET;
}

// 获取微信配置（带验证）
export function getWechatConfig() {
  return {
    appId: getWechatAppId(),
    appSecret: getWechatAppSecret()
  };
}

// 检查是否为开发模式
export function isDevMode() {
  return CONFIG.DEV_MODE;
}

export default CONFIG; 