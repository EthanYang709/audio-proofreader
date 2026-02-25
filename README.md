# Audio Script Proofreader

AI 驱动的音频节目文稿校对工具，自动比对音频与文稿，精准定位错误。

## 功能特性

- 🎙️ **音频转录** - 使用 Whisper 自动识别语音内容
- 📝 **文稿比对** - AI 智能比对文稿与音频转录
- 🔍 **错误检测** - 自动识别人名、公司、地名、术语等专有名词错误
- 📊 **分级报告** - 严重/明显/轻微三级分类，优先处理关键问题
- 💾 **导出分享** - 支持复制、下载 Markdown 报告

## 技术栈

- **前端**: React + TypeScript + Tailwind CSS
- **后端**: FastAPI + Whisper + Kimi AI
- **部署**: Docker + Railway

## 快速部署

### 需要准备

1. [Railway](https://railway.app/) 账号（可用 GitHub 登录）
2. [Moonshot AI](https://platform.moonshot.cn/) API Key

### 部署步骤

#### 1. 部署后端

```bash
cd backend

# 安装 Railway CLI
npm install -g @railway/cli

# 登录
railway login

# 创建项目
railway init

# 设置环境变量
railway variables set KIMI_API_KEY=你的API密钥
railway variables set WHISPER_MODEL=base

# 部署
railway up
```

记下后端 URL（如 `https://audio-proofreader-api.up.railway.app`）

#### 2. 部署前端

```bash
cd ../frontend

# 创建项目
railway init

# 设置 API 地址
railway variables set VITE_API_URL=https://你的后端地址/api

# 部署
railway up
```

前端 URL 就是可分享的公网链接！

### 一键部署（推荐）

使用 Railway 模板（即将发布）：

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/placeholder)

## 本地开发

```bash
# 启动后端
cd backend
pip install -r requirements.txt
python main.py

# 启动前端
cd frontend
npm install
npm run dev
```

访问 http://localhost:3000

## 使用说明

1. 粘贴节目文稿到文本框
2. 上传音频文件（MP3/WAV/M4A，最大 500MB）
3. 点击"开始校对"
4. 等待 AI 分析完成（通常 1-5 分钟）
5. 查看报告，导出或分享

## 截图

[待添加]

## License

MIT
