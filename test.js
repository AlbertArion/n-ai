import { spawn } from 'child_process';
import os from 'os';
import { windowsConfig } from './config.js';
// 检测操作系统
const isWindows = os.platform() === 'win32';

console.log('检测到操作系统:', isWindows ? 'Windows' : '其他系统');

// 准备命令和参数
let command, args, spawnOptions;

if (isWindows) {
    console.log('使用 PowerShell 执行命令...');

    // 使用 -NoExit 可选：如果你想保留 shell 窗口
    // 使用 '&' 调用命令更稳妥
    const powershellCommand = 
`
$env:http_proxy="http://127.0.0.1:62424";
$env:https_proxy="http://127.0.0.1:62424";
$env:GOOGLE_CLOUD_PROJECT="focal-maker-466005-r8"
gemini -y -p "请你打开目录里new文件夹，目录中有个task.json文件，和prd文件，这是我想要实现的任务，task.json是我已经把任务给你拆分，现在帮我完善这个功能，并生成代码，首先你需要在这个目录下按照任务生成代码，并且检查代码是否有报错，且是否符合前端代码规范和项目要求。"`;

    command = 'powershell.exe';
    args = ['-NoLogo', '-NoProfile', '-Command', powershellCommand];
    spawnOptions = {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env }, // 保留原有环境变量
    };
}else {
    // 非Windows系统的原有逻辑
    command = 'gemini';
    args = ['-y', '-p', '现在帮我给这个html添加一些简单的js代码'];
    spawnOptions = {
        stdio: ['inherit', 'pipe', 'pipe'],
        env: process.env
    };
}

console.log('开始执行命令:', command);
// console.log('开始执行命令:', command, args.join(' '));

// 创建子进程
const child = spawn(command, args, spawnOptions);

let output = '';
let errorOutput = '';

// 监听标准输出
child.stdout.on('data', (data) => {
    const text = data.toString();
    console.log('输出:', text);
    output += text;
});

// 监听标准错误
child.stderr.on('data', (data) => {
    const text = data.toString();
    console.error('错误:', text);
    errorOutput += text;
});

// 监听进程退出
child.on('close', (code) => {
    console.log('\n=== 进程退出信息 ===');
    console.log('退出码:', code);
    console.log('退出时间:', new Date().toLocaleString());
    
    if (code === 0) {
        console.log('✅ 命令执行成功');
        console.log('\n=== 完整输出内容 ===');
        console.log(output);
    } else {
        console.log('❌ 命令执行失败');
        if (errorOutput) {
            console.log('\n=== 错误输出 ===');
            console.log(errorOutput);
        }
        
        // 如果是Windows且gemini命令找不到，提供帮助信息
        if (isWindows && (errorOutput.includes('ENOENT') || errorOutput.includes('not recognized'))) {
            console.log('\n💡 可能的解决方案:');
            console.log('1. 确保gemini已正确安装并在PATH中');
            console.log('2. 尝试使用完整路径，如: C:\\path\\to\\gemini.exe');
            console.log('3. 检查gemini命令在PowerShell中是否可用');
        }
    }
    
    console.log('\n=== 程序结束 ===');
});

// 监听进程错误
child.on('error', (err) => {
    console.error('❌ 启动进程时发生错误:', err.message);
    
    if (isWindows) {
        console.log('\n💡 Windows系统调试信息:');
        console.log('- 错误类型:', err.code);
        console.log('- 命令路径:', command);
        console.log('- 参数:', args);
        
        if (err.code === 'ENOENT') {
            console.log('\n🔍 可能的原因:');
            console.log('1. PowerShell路径不正确');
            console.log('2. gemini命令未安装或不在PATH中');
            console.log('3. 权限问题');
        }
    }
    
    console.log('\n=== 程序异常结束 ===');
});