// 微信JS-SDK配置
const wechatConfig = {
    // 微信JS-SDK配置
    debug: false,
    appId: '', // 需要填入您的微信公众号AppID
    timestamp: Math.floor(Date.now() / 1000),
    nonceStr: Math.random().toString(36).substr(2, 15),
    signature: '', // 需要从服务器获取签名
    jsApiList: [
        'startRecord',
        'stopRecord',
        'translateVoice',
        'onVoiceRecordEnd'
    ]
};

// 初始化微信JS-SDK
function initWeChatSDK() {
    if (typeof wx !== 'undefined') {
        wx.config(wechatConfig);
        
        wx.ready(() => {
            console.log('微信JS-SDK初始化成功');
            // 监听录音结束事件
            wx.onVoiceRecordEnd({
                complete: (res) => {
                    console.log('录音结束:', res);
                }
            });
        });
        
        wx.error((res) => {
            console.error('微信JS-SDK初始化失败:', res);
        });
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', initWeChatSDK);

export { wechatConfig, initWeChatSDK };
