# Gemeni CLI 自动化执行器

这个工具允许您通过 Node.js 自动执行 gemeni-cli，并预设输入内容，同时将所有输出保存到文件中。

## 功能特性

- 🚀 自动启动 gemeni-cli 进程
- 📝 预设输入内容："请按照文件夹里task.json的prd来帮我完成内容"
- 📄 自动将所有输出保存到文件
- ⏰ 带时间戳的详细日志记录
- 🛑 支持优雅的进程中断
- ✅ 完整的错误处理和状态监控

## 文件说明

- `test.js` - 基础版本的执行脚本
- `run-gemeni.js` - 增强版本，包含类结构和更好的日志记录
- `gemeni_output.txt` - 自动生成的输出文件

## 使用方法

### 方法 1: 直接执行 (推荐)

```bash
# 进入 txt 目录
cd txt

# 执行增强版脚本
node run-gemeni.js
```

### 方法 2: 执行基础版本

```bash
# 进入 txt 目录
cd txt

# 执行基础版本
node test.js
```

### 方法 3: 使用 npm 脚本 (最便捷)

```bash
# 在项目根目录执行
npm run gemeni
```

## 输出文件格式

执行完成后，会在 `txt/` 目录下生成 `gemeni_output.txt` 文件，包含：

```
=== Gemeni CLI 执行结果 ===
执行时间: 2024-01-01T12:00:00.000Z
工作目录: /path/to/txt
预设输入: 请按照文件夹里task.json的prd来帮我完成内容
==========================

[2024-01-01T12:00:01.000Z] [INPUT] 输入: 请按照文件夹里task.json的prd来帮我完成内容
[2024-01-01T12:00:02.000Z] [STDOUT] gemeni-cli 的输出内容...
[2024-01-01T12:00:10.000Z] [STDERR] 如果有错误输出...

=== 执行结束 ===
退出码: 0
结束时间: 2024-01-01T12:00:15.000Z
```

## 前置条件

1. **确保 gemeni-cli 已安装**
   ```bash
   # 检查是否安装
   which gemeni-cli
   
   # 如果未安装，请先安装 gemeni-cli
   npm install -g gemeni-cli
   # 或者按照 gemeni-cli 的官方安装说明
   ```

2. **确保在正确的目录**
   - 脚本会在 `txt/` 目录下执行
   - 确保 `tasks.json` 文件存在于该目录

## 错误处理

如果遇到以下错误：

### `ENOENT: no such file or directory, spawn gemeni-cli`
- **原因**: gemeni-cli 未安装或不在 PATH 中
- **解决**: 安装 gemeni-cli 或检查 PATH 配置

### `tasks.json 文件不存在`
- **原因**: 当前目录缺少 tasks.json 文件
- **解决**: 确保在正确的目录下执行，或创建 tasks.json 文件

## 自定义配置

如果需要修改预设输入内容，编辑脚本中的 `predefinedInput` 变量：

```javascript
// 在 run-gemeni.js 中修改这一行
this.predefinedInput = "您的自定义输入内容";
```

## 进程控制

- **启动**: 执行脚本后自动启动
- **停止**: 按 `Ctrl+C` 优雅停止进程
- **状态**: 通过控制台日志和输出文件监控执行状态

## 故障排除

1. **权限问题**: 确保脚本有执行权限
2. **路径问题**: 确保在正确的目录下执行
3. **依赖问题**: 检查 Node.js 版本 (建议 v14 或更高)
4. **gemeni-cli 问题**: 验证 gemeni-cli 可以单独正常运行 