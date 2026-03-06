import { getApiKey, getWechatConfig } from './config.js';

// TTS配置文件
export const TTS_CONFIG = {
    // 通义大模型配置
    tongyi: {
        apiKey: getApiKey(),
        apiUrl: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2audio/speech-sambert-hifigan',
        speechRecognitionUrl: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/speech-recognition/transcription',
        voices: [
            { label: '小冰 (女声)', value: 'zh-CN-XiaoxiaoNeural' },
            { label: '云扬 (男声)', value: 'zh-CN-YunyangNeural' },
            { label: '晓伊 (女声)', value: 'zh-CN-XiaoyiNeural' },
            { label: '云枫 (男声)', value: 'zh-CN-YunfengNeural' },
            { label: '云泽 (男声)', value: 'zh-CN-YunzeNeural' },
            { label: '晓晓 (女声)', value: 'zh-CN-XiaoxuanNeural' }
        ]
    },
    
    // 微信TTS配置
    wechat: {
        ...getWechatConfig(),
        voices: [
            { label: '微信女声', value: 'wechat_female' },
            { label: '微信男声', value: 'wechat_male' }
        ]
    },
    
    // 默认配置
    default: {
        language: 'zh-CN',
        voice: 'zh-CN-XiaoxiaoNeural',
        speed: 1.0,
        pitch: 1.0
    }
};

// 检测环境
export function detectEnvironment(userAgent = '') {
    const isWeChat = /MicroMessenger/i.test(userAgent);
    return isWeChat ? 'wechat' : 'web';
}

// 获取TTS配置
export function getTTSConfig(environment) {
    return TTS_CONFIG[environment] || TTS_CONFIG.default;
}

// 验证配置
export function validateConfig(environment) {
    const config = getTTSConfig(environment);
    
    if (environment === 'tongyi' && !config.apiKey) {
        throw new Error('未配置通义大模型API密钥 (TONGYI_API_KEY)');
    }
    
    if (environment === 'wechat' && (!config.appId || !config.appSecret)) {
        throw new Error('未配置微信应用ID和密钥 (WECHAT_APP_ID, WECHAT_APP_SECRET)');
    }
    
    return true;
} 