#!/bin/bash

echo "🌐 启动语音服务器..."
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

# 检查端口3001是否被占用
if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null ; then
    echo "⚠️  警告: 端口3001已被占用"
    echo "正在停止占用端口的进程..."
    lsof -ti:3001 | xargs kill -9 2>/dev/null || true
    sleep 2
fi

echo "🚀 启动语音服务器..."
echo "📱 访问地址: http://localhost:3001"
echo "🔗 API服务器: http://localhost:3001 (需要单独启动)"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

# 启动语音服务器
node server/voice-server.js
