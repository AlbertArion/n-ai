#!/bin/bash

# Niuma 语音系统停止脚本
# 停止前端和后端服务

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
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

echo "🛑 Niuma 语音系统停止脚本"
echo "=================================================="

# 停止前端服务 (端口3000)
log "停止前端服务..."
FRONTEND_PIDS=$(lsof -ti:3000 2>/dev/null || true)
if [ ! -z "$FRONTEND_PIDS" ]; then
    echo "$FRONTEND_PIDS" | xargs kill -9
    log "前端服务已停止"
else
    warn "前端服务未运行"
fi

# 停止后端服务 (端口3001)
log "停止后端服务..."
BACKEND_PIDS=$(lsof -ti:3001 2>/dev/null || true)
if [ ! -z "$BACKEND_PIDS" ]; then
    echo "$BACKEND_PIDS" | xargs kill -9
    log "后端服务已停止"
else
    warn "后端服务未运行"
fi

# 停止其他相关进程
log "清理相关进程..."
VITE_PIDS=$(ps aux | grep -E "vite|node.*voice-server" | grep -v grep | awk '{print $2}' || true)
if [ ! -z "$VITE_PIDS" ]; then
    echo "$VITE_PIDS" | xargs kill -9 2>/dev/null || true
    log "相关进程已清理"
fi

log "所有服务已停止"
echo
echo "📝 日志文件位置:"
echo "  前端日志: logs/frontend.log"
echo "  后端日志: logs/backend.log"
echo
echo "🚀 重新启动: ./start_voice_input.sh" 