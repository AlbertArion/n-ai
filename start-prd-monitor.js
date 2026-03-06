#!/usr/bin/env node
import 'dotenv/config'; // 最先加载 .env，供后续 config/API 使用
import PRDMonitorService from './server/prd-monitor-service.js';
import { log } from './server/utils.js';

console.log('🚀 启动PRD监控和AI编码服务...');

try {
    const service = new PRDMonitorService();
    service.start();
    
    console.log('✅ 服务启动成功！');
    console.log('📊 HTTP服务: http://localhost:3002');
    console.log('🔌 WebSocket服务: ws://localhost:4001');
    console.log('🏥 健康检查: http://localhost:3002/health');
    console.log('📝 PRD监控: new/prd.txt');
    console.log('🎯 项目映射: project-mapping.json');
    console.log('🤖 AI编码: 自动调用qwen生成代码');
    
    console.log('\n📋 可用API接口:');
    console.log('  GET  /health - 健康检查');
    console.log('  GET  /api/prd - 获取PRD内容');
    console.log('  POST /api/process-prd - 手动处理PRD');
    console.log('  GET  /api/projects - 获取项目信息');
    
    console.log('\n🔗 WebSocket消息:');
    console.log('  get_prd - 获取PRD内容');
    console.log('  clear_prd - 清空PRD文件');
    console.log('  process_prd - 处理PRD更新');
    
    console.log('\n💡 使用说明:');
    console.log('1. 在 new/prd.txt 中添加需求描述');
    console.log('2. 系统会自动检测并处理更新');
    console.log('3. 自动匹配项目并生成代码');
    console.log('4. 查看生成结果和验证报告');
    
} catch (error) {
    console.error('❌ 服务启动失败:', error.message);
    console.error('错误详情:', error.stack);
    process.exit(1);
} 