#!/bin/bash

echo "🎤 启动语音输入转文字服务..."
echo ""

# 检查Node.js是否安装
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

# 检查npm是否安装
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm，请先安装npm"
    exit 1
fi

# 检查依赖是否安装
if [ ! -d "node_modules" ]; then
    echo "📦 正在安装依赖..."
    npm install
fi

# 检查Express是否安装
if ! npm list express &> /dev/null; then
    echo "📦 正在安装Express..."
    npm install express
fi

echo "🚀 启动前后端服务器..."
echo "📱 前端地址: http://localhost:3000"
echo "🔗 API地址: http://localhost:3001"
echo "🎤 语音输入页面: http://localhost:3000/voice-input.html"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

# 启动前后端服务器
npm run dev 