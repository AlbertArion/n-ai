#!/bin/bash

# Niuma 语音系统启动脚本
# 同时启动前端和后端服务

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
}

info() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] INFO: $1${NC}"
}

# 检查依赖
check_dependencies() {
    log "检查系统依赖..."
    
    if ! command -v node &> /dev/null; then
        error "Node.js 未安装，请先安装 Node.js"
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        error "npm 未安装，请先安装 npm"
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 16 ]; then
        error "Node.js 版本过低，需要 16.0 或更高版本"
        exit 1
    fi
    
    log "依赖检查通过"
}

# 安装依赖
install_dependencies() {
    log "安装项目依赖..."
    
    # 安装前端依赖
    if [ ! -d "frontend/node_modules" ]; then
        log "安装前端依赖..."
        cd frontend
        npm install
        cd ..
    fi
    
    # 安装后端依赖
    if [ ! -d "server/node_modules" ]; then
        log "安装后端依赖..."
        cd server
        npm install
        cd ..
    fi
    
    log "依赖安装完成"
}

# 检查端口占用
check_ports() {
    log "检查端口占用..."
    
    if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
        warn "端口 3000 已被占用，前端服务可能无法启动"
    fi
    
    if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null ; then
        warn "端口 3001 已被占用，后端服务可能无法启动"
    fi
}

# 启动后端服务
start_backend() {
    log "启动后端服务 (端口 3001)..."
    cd server
    nohup node voice-server.js > ../logs/backend.log 2>&1 &
    BACKEND_PID=$!
    cd ..
    
    # 等待后端启动
    sleep 3
    
    # 检查后端是否启动成功
    if curl -s http://localhost:3001/api/health > /dev/null; then
        log "后端服务启动成功 (PID: $BACKEND_PID)"
    else
        error "后端服务启动失败"
        exit 1
    fi
}

# 启动前端服务
start_frontend() {
    log "启动前端服务 (端口 3000)..."
    cd frontend
    nohup npm run dev > ../logs/frontend.log 2>&1 &
    FRONTEND_PID=$!
    cd ..
    
    # 等待前端启动
    sleep 5
    
    # 检查前端是否启动成功
    if curl -s http://localhost:3000 > /dev/null; then
        log "前端服务启动成功 (PID: $FRONTEND_PID)"
    else
        error "前端服务启动失败"
        exit 1
    fi
}

# 显示服务状态
show_status() {
    log "服务启动完成！"
    echo
    echo "🌐 前端服务: http://localhost:3000"
    echo "🔧 后端服务: http://localhost:3001"
    echo "📊 健康检查: http://localhost:3001/api/health"
    echo
    echo "📝 日志文件:"
    echo "  前端日志: logs/frontend.log"
    echo "  后端日志: logs/backend.log"
    echo
    echo "🛑 停止服务: ./stop_voice_input.sh"
    echo "🧪 运行测试: node test-voice-system.js"
    echo
}

# 清理函数
cleanup() {
    log "正在停止服务..."
    
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null || true
        log "后端服务已停止"
    fi
    
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null || true
        log "前端服务已停止"
    fi
}

# 信号处理
trap cleanup EXIT INT TERM

# 主函数
main() {
    echo "🚀 Niuma 语音系统启动脚本"
    echo "=================================================="
    
    # 创建日志目录
    mkdir -p logs
    
    # 检查依赖
    check_dependencies
    
    # 安装依赖
    install_dependencies
    
    # 检查端口
    check_ports
    
    # 启动服务
    start_backend
    start_frontend
    
    # 显示状态
    show_status
    
    # 保持脚本运行
    log "按 Ctrl+C 停止服务"
    wait
}

# 运行主函数
main "$@" 