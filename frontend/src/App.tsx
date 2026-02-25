import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import { 
  Upload, FileAudio, CheckCircle, AlertCircle, 
  X, Download, Copy, Loader2, Mic, FileText,
  ChevronRight, ChevronDown, AlertTriangle
} from 'lucide-react'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

interface Report {
  summary: {
    critical_count: number
    major_count: number
    minor_count: number
    total_count: number
  }
  proper_nouns: Array<{
    category: string
    script: string
    audio: string
    assessment: string
    severity: string
  }}
  discrepancies: Array<{
    location: string
    script_text: string
    audio_text: string
    issue_type: string
    severity: string
    description: string
  }}
  recommendations: {
    critical: string[]
    major: string[]
    minor: string[]
  }
  full_report: string
}

function App() {
  const [script, setScript] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'transcribing' | 'comparing' | 'completed' | 'error'>('idle')
  const [progress, setProgress] = useState(0)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'details' | 'raw'>('overview')
  const [expandedIssues, setExpandedIssues] = useState<Set<number>>(new Set())

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0])
      setError(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'audio/*': ['.mp3', '.wav', '.m4a', '.ogg', '.webm']
    },
    maxSize: 500 * 1024 * 1024, // 500MB
    multiple: false
  })

  const handleStart = async () => {
    if (!script.trim()) {
      setError('请输入文稿内容')
      return
    }
    if (!file) {
      setError('请上传音频文件')
      return
    }

    setStatus('uploading')
    setProgress(10)
    setError(null)

    try {
      // Step 1: Upload audio
      const formData = new FormData()
      formData.append('file', file)
      
      const uploadRes = await axios.post(`${API_BASE_URL}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      
      const newJobId = uploadRes.data.job_id
      setJobId(newJobId)
      setProgress(25)

      // Step 2: Transcribe
      setStatus('transcribing')
      const transcribeForm = new FormData()
      transcribeForm.append('job_id', newJobId)
      
      await axios.post(`${API_BASE_URL}/transcribe`, transcribeForm)
      
      // Poll for transcription completion
      let attempts = 0
      const maxAttempts = 60 // 5 minutes max
      
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 5000))
        const statusRes = await axios.get(`${API_BASE_URL}/transcription/${newJobId}`)
        
        if (statusRes.data.status === 'transcribed') {
          setProgress(60)
          break
        } else if (statusRes.data.status === 'error') {
          throw new Error('Transcription failed')
        }
        
        attempts++
        setProgress(25 + (attempts / maxAttempts) * 35)
      }

      // Step 3: Compare
      setStatus('comparing')
      await axios.post(`${API_BASE_URL}/compare`, {
        job_id: newJobId,
        script: script
      })
      
      // Poll for comparison completion
      attempts = 0
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 5000))
        const reportRes = await axios.get(`${API_BASE_URL}/report/${newJobId}`)
        
        if (reportRes.data.status === 'completed') {
          setReport(reportRes.data.report)
          setStatus('completed')
          setProgress(100)
          break
        } else if (reportRes.data.status === 'error') {
          throw new Error(reportRes.data.message || 'Comparison failed')
        }
        
        attempts++
        setProgress(60 + (attempts / maxAttempts) * 40)
      }

    } catch (err: any) {
      setStatus('error')
      setError(err.message || '处理过程中出现错误')
      setProgress(0)
    }
  }

  const handleCopyReport = () => {
    if (report?.full_report) {
      navigator.clipboard.writeText(report.full_report)
    }
  }

  const handleDownload = async () => {
    if (jobId) {
      window.open(`${API_BASE_URL}/download/${jobId}`, '_blank')
    }
  }

  const toggleIssue = (index: number) => {
    const newExpanded = new Set(expandedIssues)
    if (newExpanded.has(index)) {
      newExpanded.delete(index)
    } else {
      newExpanded.add(index)
    }
    setExpandedIssues(newExpanded)
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300'
      case 'major': return 'bg-orange-100 text-orange-800 border-orange-300'
      case 'minor': return 'bg-blue-100 text-blue-800 border-blue-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'critical': return '严重'
      case 'major': return '明显'
      case 'minor': return '轻微'
      default: return '其他'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 text-white">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Mic className="w-10 h-10" />
            <h1 className="text-4xl font-bold">音频文稿校对工具</h1>
          </div>
          <p className="text-lg opacity-90">AI 驱动的音频节目校对服务，精准定位文稿与音频的差异</p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Input Section */}
          <div className="p-8">
            {/* Script Input */}
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                📄 节目文稿
              </label>
              <p className="text-sm text-gray-500 mb-3">粘贴完整的节目文字稿，包括开场、正文、过渡音效标记等</p>
              <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="请在此粘贴文稿内容..."
                className="w-full h-48 p-4 border-2 border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none resize-y text-sm leading-relaxed"
                disabled={status !== 'idle' && status !== 'error'}
              />
            </div>

            {/* Audio Upload */}
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                🎵 音频文件
              </label>
              <p className="text-sm text-gray-500 mb-3">支持 MP3、WAV、M4A 格式，最大 500MB</p>
              
              {!file ? (
                <div
                  {...getRootProps()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                    isDragActive 
                      ? 'border-indigo-500 bg-indigo-50' 
                      : 'border-gray-300 hover:border-indigo-400 hover:bg-gray-50'
                  }`}
                >
                  <input {...getInputProps()} />
                  <Upload className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="text-gray-600">
                    {isDragActive ? '松开以上传文件' : (
                      <>
                        <span className="text-indigo-600 font-medium">点击上传</span> 或拖拽音频文件到此处
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-4 bg-indigo-50 rounded-xl">
                  <FileAudio className="w-10 h-10 text-indigo-600" />
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">{file.name}</p>
                    <p className="text-sm text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button
                    onClick={() => setFile(null)}
                    className="p-2 hover:bg-red-100 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                    disabled={status !== 'idle' && status !== 'error'}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                <p className="text-red-700">{error}</p>
              </div>
            )}

            {/* Progress Bar */}
            {status !== 'idle' && status !== 'error' && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    {status === 'uploading' && '正在上传音频...'}
                    {status === 'transcribing' && '正在识别语音...'}
                    {status === 'comparing' && '正在分析差异...'}
                    {status === 'completed' && '校对完成!'}
                  </span>
                  <span className="text-sm text-gray-500">{Math.round(progress)}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Start Button */}
            <button
              onClick={handleStart}
              disabled={status !== 'idle' && status !== 'error'}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            >
              {status === 'idle' || status === 'error' ? (
                <>Start校对 />
              ) : (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  处理中...
                </>
              )}
            </button>
          </div>

          {/* Results Section */}
          {report && (
            <div className="border-t border-gray-200">
              {/* Results Header */}
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">📊 校对报告</h2>
                <div className="flex gap-3">
                  <button
                    onClick={handleCopyReport}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                    复制报告
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    下载 Markdown
                  </button>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-4 gap-4 p-6 border-b border-gray-200">
                <div className="text-center p-4 bg-red-50 rounded-xl">
                  <p className="text-3xl font-bold text-red-600">{report.summary.critical_count}</p>
                  <p className="text-sm text-gray-600 mt-1">严重错误</p>
                </div>
                <div className="text-center p-4 bg-orange-50 rounded-xl">
                  <p className="text-3xl font-bold text-orange-600">{report.summary.major_count}</p>
                  <p className="text-sm text-gray-600 mt-1">明显口误</p>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-xl">
                  <p className="text-3xl font-bold text-blue-600">{report.summary.minor_count}</p>
                  <p className="text-sm text-gray-600 mt-1">轻微差异</p>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-xl">
                  <p className="text-3xl font-bold text-gray-700">{report.summary.total_count}</p>
                  <p className="text-sm text-gray-600 mt-1">总计问题</p>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-gray-200">
                {(['overview', 'details', 'raw'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-6 py-3 font-medium transition-colors ${
                      activeTab === tab
                        ? 'text-indigo-600 border-b-2 border-indigo-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {tab === 'overview' && '概览'}
                    {tab === 'details' && '详细列表'}
                    {tab === 'raw' && '原始报告'}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    {/* Summary */}
                    <div className="bg-gray-50 rounded-xl p-6">
                      <h3 className="font-semibold text-gray-800 mb-4">校对摘要</h3>
                      <p className="text-gray-600 leading-relaxed">
                        共发现 <span className="font-bold text-red-600">{report.summary.critical_count}</span> 处严重错误、
                        <span className="font-bold text-orange-600">{report.summary.major_count}</span> 处明显口误、
                        <span className="font-bold text-blue-600">{report.summary.minor_count}</span> 处轻微差异。
                      </p>
                      <p className="text-gray-600 mt-3">
                        建议优先修正<strong>严重错误</strong>，确保新闻准确性。
                      </p>
                    </div>

                    {/* Recommendations */}
                    {report.recommendations.critical.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                          <AlertTriangle className="w-5 h-5 text-red-600" />
                          <h3 className="font-semibold text-red-800">需立即修正的严重错误</h3>
                        </div>
                        <ul className="space-y-2">
                          {report.recommendations.critical.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-red-700">
                              <span className="text-red-400 mt-1">•</span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {report.recommendations.major.length > 0 && (
                      <div className="bg-orange-50 border border-orange-200 rounded-xl p-6">
                        <h3 className="font-semibold text-orange-800 mb-4">建议修正的明显口误</h3>
                        <ul className="space-y-2">
                          {report.recommendations.major.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-orange-700">
                              <span className="text-orange-400 mt-1">•</span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'details' && (
                  <div className="space-y-4">
                    {/* Proper Nouns */}
                    {report.proper_nouns.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-semibold text-gray-800 mb-4">专有名词核查</h3>
                        <div className="space-y-3">
                          {report.proper_nouns.map((item, i) => (
                            <div key={i} className={`border-l-4 rounded-r-xl p-4 ${getSeverityColor(item.severity)}`}>
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs font-bold uppercase px-2 py-1 rounded">
                                  {getSeverityLabel(item.severity)}
                                </span>
                                <span className="text-sm opacity-75">{item.category}</span>
                              </div>
                              <div className="grid grid-cols-2 gap-4 mt-3">
                                <div className="bg-white/50 rounded-lg p-3">
                                  <p className="text-xs opacity-60 mb-1">文稿</p>
                                  <p className="font-medium">{item.script}</p>
                                </div>
                                <div className="bg-white/50 rounded-lg p-3">
                                  <p className="text-xs opacity-60 mb-1">音频</p>
                                  <p className="font-medium line-through opacity-70">{item.audio}</p>
                                </div>
                              </div>
                              <p className="mt-3 text-sm opacity-80">{item.assessment}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Discrepancies */}
                    {report.discrepancies.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-gray-800 mb-4">内容差异</h3>
                        <div className="space-y-3">
                          {report.discrepancies.map((item, i) => (
                            <div key={i} className={`border-l-4 rounded-r-xl p-4 ${getSeverityColor(item.severity)}`}>
                              <button
                                onClick={() => toggleIssue(i)}
                                className="w-full flex items-center justify-between"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="text-xs font-bold uppercase px-2 py-1 rounded">
                                    {getSeverityLabel(item.severity)}
                                  </span>
                                  <span className="text-sm">{item.location}</span>
                                </div>
                                {expandedIssues.has(i) ? (
                                  <ChevronDown className="w-5 h-5" />
                                ) : (
                                  <ChevronRight className="w-5 h-5" />
                                )}
                              </button>
                              
                              {expandedIssues.has(i) && (
                                <div className="mt-4 pt-4 border-t border-current border-opacity-20">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-white/50 rounded-lg p-3">
                                      <p className="text-xs opacity-60 mb-1">文稿原文</p>
                                      <p className="font-medium">{item.script_text}</p>
                                    </div>
                                    <div className="bg-white/50 rounded-lg p-3">
                                      <p className="text-xs opacity-60 mb-1">音频内容</p>
                                      <p className="font-medium line-through opacity-70">{item.audio_text}</p>
                                    </div>
                                  </div>
                                  <p className="mt-3 text-sm opacity-80">{item.description}</p>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'raw' && (
                  <div className="bg-gray-900 rounded-xl p-6 overflow-auto max-h-[600px]">
                    <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                      {report.full_report}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-white/60 text-sm mt-8">
          <p>音频文稿校对工具 · Powered by Whisper & Kimi AI</p>
        </div>
      </div>
    </div>
  )
}

export default App
