import axios from 'axios';
import CryptoJS from 'crypto-js';

/**
 * 微信TTS API工具类
 * 用于在微信环境下调用微信官方的TTS服务
 */
class WeChatTTS {
    constructor() {
        this.appId = process.env.WECHAT_APP_ID;
        this.appSecret = process.env.WECHAT_APP_SECRET;
        this.accessToken = null;
        this.tokenExpireTime = 0;
    }

    /**
     * 获取微信访问令牌
     */
    async getAccessToken() {
        // 如果令牌未过期，直接返回
        if (this.accessToken && Date.now() < this.tokenExpireTime) {
            return this.accessToken;
        }

        try {
            const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${this.appId}&secret=${this.appSecret}`;
            
            const response = await axios.get(url);
            
            if (response.data.access_token) {
                this.accessToken = response.data.access_token;
                // 令牌有效期7200秒，提前5分钟过期
                this.tokenExpireTime = Date.now() + (response.data.expires_in - 300) * 1000;
                return this.accessToken;
            } else {
                throw new Error(`获取微信访问令牌失败: ${response.data.errmsg || '未知错误'}`);
            }
        } catch (error) {
            console.error('获取微信访问令牌失败:', error);
            throw new Error('获取微信访问令牌失败');
        }
    }

    /**
     * 文字转语音
     * @param {string} text - 要转换的文字
     * @param {object} options - 转换选项
     * @returns {Promise<object>} 返回音频数据
     */
    async textToSpeech(text, options = {}) {
        try {
            const accessToken = await this.getAccessToken();
            
            // 微信TTS API参数
            const params = {
                text: text,
                lang: options.lang || 'zh_CN',
                speed: options.speed || 1.0,
                volume: options.volume || 1.0,
                pitch: options.pitch || 1.0,
                voice: options.voice || 1, // 1: 女声, 2: 男声
                format: options.format || 'mp3'
            };

            // 调用微信TTS API
            const url = `https://api.weixin.qq.com/cgi-bin/media/voice/addvoicetorecofortext?access_token=${accessToken}`;
            
            const response = await axios.post(url, params, {
                responseType: 'arraybuffer',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            // 检查响应状态
            if (response.status === 200) {
                return {
                    success: true,
                    audioBuffer: Buffer.from(response.data),
                    format: params.format,
                    text: text
                };
            } else {
                throw new Error(`微信TTS API调用失败: ${response.status}`);
            }

        } catch (error) {
            console.error('微信TTS转换失败:', error);
            return {
                success: false,
                error: `微信TTS转换失败: ${error.message}`
            };
        }
    }

    /**
     * 语音转文字（使用微信语音识别）
     * @param {Buffer} audioBuffer - 音频数据
     * @param {object} options - 识别选项
     * @returns {Promise<object>} 返回识别结果
     */
    async speechToText(audioBuffer, options = {}) {
        try {
            const accessToken = await this.getAccessToken();
            
            // 微信语音识别API参数
            const params = {
                format: options.format || 'wav',
                rate: options.rate || 16000,
                channel: options.channel || 1,
                lang: options.lang || 'zh_CN'
            };

            // 调用微信语音识别API
            const url = `https://api.weixin.qq.com/cgi-bin/media/voice/translatecontent?access_token=${accessToken}`;
            
            const formData = new FormData();
            formData.append('voice', audioBuffer, 'audio.wav');
            formData.append('format', params.format);
            formData.append('rate', params.rate);
            formData.append('channel', params.channel);
            formData.append('lang', params.lang);

            const response = await axios.post(url, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });

            if (response.data.errcode === 0) {
                return {
                    success: true,
                    transcription: response.data.result,
                    confidence: response.data.confidence || 0.8,
                    language: params.lang
                };
            } else {
                throw new Error(`微信语音识别失败: ${response.data.errmsg}`);
            }

        } catch (error) {
            console.error('微信语音识别失败:', error);
            return {
                success: false,
                error: `微信语音识别失败: ${error.message}`
            };
        }
    }

    /**
     * 验证配置
     */
    validateConfig() {
        if (!this.appId) {
            throw new Error('未配置微信APP_ID');
        }
        if (!this.appSecret) {
            throw new Error('未配置微信APP_SECRET');
        }
        return true;
    }

    /**
     * 获取支持的语音列表
     */
    getSupportedVoices() {
        return [
            { label: '女声1', value: 1, lang: 'zh_CN' },
            { label: '男声1', value: 2, lang: 'zh_CN' },
            { label: '女声2', value: 3, lang: 'zh_CN' },
            { label: '男声2', value: 4, lang: 'zh_CN' }
        ];
    }

    /**
     * 获取支持的参数范围
     */
    getSupportedOptions() {
        return {
            speed: { min: 0.5, max: 2.0, default: 1.0 },
            volume: { min: 0.0, max: 1.0, default: 1.0 },
            pitch: { min: 0.5, max: 2.0, default: 1.0 },
            format: ['mp3', 'wav', 'amr'],
            lang: ['zh_CN', 'en_US', 'ja_JP']
        };
    }
}

// 创建单例实例
const wechatTTS = new WeChatTTS();

export default wechatTTS; 