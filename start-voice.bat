@echo off
chcp 65001 >nul
echo 🎤 启动语音输入转文字服务...
echo.

REM 检查Node.js是否安装
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误: 未找到Node.js，请先安装Node.js
    pause
    exit /b 1
)

REM 检查npm是否安装
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误: 未找到npm，请先安装npm
    pause
    exit /b 1
)

REM 检查依赖是否安装
if not exist "node_modules" (
    echo 📦 正在安装依赖...
    npm install
)

REM 检查Express是否安装
npm list express >nul 2>&1
if errorlevel 1 (
    echo 📦 正在安装Express...
    npm install express
)

echo 🚀 启动前后端服务器...
echo 📱 前端地址: http://localhost:3000
echo 🔗 API地址: http://localhost:3001
echo 🎤 语音输入页面: http://localhost:3000/voice-input.html
echo.
echo 按 Ctrl+C 停止服务器
echo.

REM 启动前后端服务器
npm run dev

pause 