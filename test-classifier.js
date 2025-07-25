import ProjectClassifier from './server/project-classifier.js';
import PRDEnhancer from './server/prd-enhancer.js';

// 初始化分类器和增强器
const classifier = new ProjectClassifier();
const enhancer = new PRDEnhancer();

// 测试需求列表
const testRequirements = [
    "需要为血管介入项目添加智能问答功能，支持多轮对话",
    "医疗健康管理平台需要增加微信登录功能",
    "颈动脉彩超系统需要优化图像分析算法",
    "医疗数据库随访系统需要添加数据导出功能",
    "语音输入应用需要支持更多语言",
    "需要开发一个新的用户管理系统",
    "为agent项目添加会议管理功能",
    "allinone平台需要增加健康数据可视化",
    "ultras系统需要集成RF数据分析",
    "webfront需要支持多中心数据录入"
];

console.log('🧪 开始测试项目分类功能...\n');

// 测试项目分类
console.log('📋 测试需求分类:');
console.log('='.repeat(80));

testRequirements.forEach((requirement, index) => {
    console.log(`\n${index + 1}. 需求: ${requirement}`);
    
    const classification = classifier.classifyRequirement(requirement);
    
    if (classification.matchedProject) {
        console.log(`   ✅ 匹配项目: ${classification.matchedProject.displayName}`);
        console.log(`   📊 匹配度: ${(classification.confidence * 100).toFixed(1)}%`);
        console.log(`   🔍 匹配原因: ${classification.reason}`);
    } else {
        console.log(`   ❌ 未找到匹配项目`);
        console.log(`   📊 匹配度: ${(classification.confidence * 100).toFixed(1)}%`);
        console.log(`   🔍 原因: ${classification.reason}`);
    }
});

// 测试PRD增强功能
console.log('\n\n📝 测试PRD增强功能:');
console.log('='.repeat(80));

const testRequirement = "需要为血管介入项目添加智能问答功能，支持多轮对话和上下文理解";
console.log(`测试需求: ${testRequirement}`);

const enhancementResult = enhancer.enhanceRequirement(testRequirement);

if (enhancementResult.success) {
    console.log('✅ PRD增强成功');
    console.log(`📊 匹配度: ${(enhancementResult.classification.confidence * 100).toFixed(1)}%`);
    console.log(`🎯 匹配项目: ${enhancementResult.classification.matchedProject?.displayName || '无匹配'}`);
    console.log(`📁 保存路径: ${enhancementResult.saveResult.filePath}`);
} else {
    console.log('❌ PRD增强失败');
    console.log(`错误: ${enhancementResult.error}`);
}

// 测试获取所有项目
console.log('\n\n📋 所有可用项目:');
console.log('='.repeat(80));

const allProjects = classifier.getAllProjects();
allProjects.forEach((project, index) => {
    console.log(`${index + 1}. ${project.displayName} (${project.name})`);
    console.log(`   描述: ${project.description}`);
    console.log(`   端口: ${project.port}${project.apiPort ? ` / ${project.apiPort}` : ''}`);
    console.log('');
});

// 测试PRD统计信息
console.log('\n📊 PRD统计信息:');
console.log('='.repeat(80));

const stats = enhancer.getPRDStats();
if (stats.success) {
    console.log(`文件大小: ${stats.stats.fileSize} 字节`);
    console.log(`行数: ${stats.stats.lineCount}`);
    console.log(`需求数量: ${stats.stats.requirementCount}`);
    console.log(`最后修改: ${stats.stats.lastModified}`);
} else {
    console.log(`获取统计信息失败: ${stats.error}`);
}

console.log('\n✅ 测试完成！'); 