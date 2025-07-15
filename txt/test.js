import { spawn } from 'child_process';

// 要执行的命令
const command = 'gemini';
const args = ['-y', '-p', '现在帮我给这个html添加一些简单的js代码'];

console.log('开始执行命令:', command, args.join(' '));

// 创建子进程
const child = spawn(command, args, {
    stdio: ['inherit', 'pipe', 'pipe']
});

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
    }
    
    console.log('\n=== 程序结束 ===');
});

// 监听进程错误
child.on('error', (err) => {
    console.error('❌ 启动进程时发生错误:', err.message);
    console.log('\n=== 程序异常结束 ===');
});