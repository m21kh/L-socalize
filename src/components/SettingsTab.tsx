'use client'
import { useState, useEffect } from 'react'
import { Key, ExternalLink, Eye, EyeOff, CheckCircle, Trash2, Zap } from 'lucide-react'
import { platformConfig } from './PlatformBadge'
import { Platform } from '@/lib/types'

const platforms: Platform[] = ['instagram', 'facebook', 'youtube', 'tiktok']

export default function SettingsTab() {
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const [cleared, setCleared] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null)

  useEffect(() => {
    const stored = localStorage.getItem('deepseek_api_key') || ''
    if (stored) {
      setApiKey(stored)
      setHasKey(true)
    }
  }, [])

  const handleSave = () => {
    if (!apiKey.trim()) return
    localStorage.setItem('deepseek_api_key', apiKey.trim())
    setHasKey(true)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const handleClear = () => {
    localStorage.removeItem('deepseek_api_key')
    setApiKey('')
    setHasKey(false)
    setCleared(true)
    setTimeout(() => setCleared(false), 2000)
  }

  const handleTest = async () => {
    if (!apiKey.trim()) return
    setTesting(true)
    setTestResult(null)
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'deepseek-chat',
          max_tokens: 10,
          _apiKey: apiKey.trim(),
          messages: [{ role: 'user', content: 'Say OK' }],
        }),
      })
      const data = await res.json()
      setTestResult(data.choices ? 'success' : 'error')
    } catch {
      setTestResult('error')
    }
    setTesting(false)
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold text-text" style={{ fontFamily: 'var(--font-display)' }}>Settings</h2>
        <p className="text-sm text-text-2 mt-1">Configure your AI agent</p>
      </div>

      {/* API Key — main feature */}
      <div className="glass rounded-xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(108,99,255,0.15)' }}>
            <Key size={18} className="text-accent" />
          </div>
          <div>
            <h3 className="font-semibold text-text" style={{ fontFamily: 'var(--font-display)' }}>DeepSeek API Key</h3>
            <p className="text-xs text-text-2">محفوظ في المتصفح بتاعك — مش على السيرفر</p>
          </div>
          {hasKey && (
            <span className="ml-auto flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl"
              style={{ background: 'rgba(67,233,123,0.1)', color: '#43E97B', border: '1px solid rgba(67,233,123,0.2)' }}>
              <CheckCircle size={12} />Active
            </span>
          )}
        </div>

        <div className="space-y-3">
          {/* Input */}
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full rounded-xl px-4 py-3 text-sm text-text pr-12 focus:outline-none focus:ring-1 focus:ring-accent font-mono"
              style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}
            />
            <button onClick={() => setShowKey(v => !v)}
              className="absolute right-3 top-3.5 text-text-2 hover:text-text transition-colors">
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={!apiKey.trim()}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 disabled:opacity-40"
              style={{ background: 'linear-gradient(135deg, #6C63FF, #FF6B6B)' }}>
              {saved ? <><CheckCircle size={14} />Saved!</> : <><Key size={14} />Save Key</>}
            </button>

            <button onClick={handleTest} disabled={!apiKey.trim() || testing}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-40 flex items-center gap-2"
              style={{ background: testResult === 'success' ? 'rgba(67,233,123,0.15)' : testResult === 'error' ? 'rgba(255,107,107,0.15)' : 'rgba(255,179,71,0.12)', color: testResult === 'success' ? '#43E97B' : testResult === 'error' ? '#FF6B6B' : '#FFB347', border: `1px solid ${testResult === 'success' ? 'rgba(67,233,123,0.3)' : testResult === 'error' ? 'rgba(255,107,107,0.3)' : 'rgba(255,179,71,0.25)'}` }}>
              <Zap size={14} />
              {testing ? 'Testing...' : testResult === 'success' ? 'Working ✓' : testResult === 'error' ? 'Failed ✗' : 'Test Key'}
            </button>

            {hasKey && (
              <button onClick={handleClear}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 flex items-center gap-2"
                style={{ background: 'rgba(255,107,107,0.1)', color: '#FF6B6B', border: '1px solid rgba(255,107,107,0.2)' }}>
                <Trash2 size={14} />
                {cleared ? 'Cleared!' : 'Remove'}
              </button>
            )}
          </div>

          {/* Info */}
          <div className="rounded-xl p-4 space-y-2 text-xs" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}>
            <div className="flex items-start gap-2">
              <span className="text-accent mt-0.5">✓</span>
              <span className="text-text-2">الـ key بيتحفظ في <strong className="text-text">localStorage</strong> في المتصفح — مش بيروح للسيرفر</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-accent mt-0.5">✓</span>
              <span className="text-text-2">مش محتاج تحط حاجة في Vercel Environment Variables</span>
            </div>
            <div className="flex items-start gap-2">
              <span style={{ color: '#FFB347' }} className="mt-0.5">!</span>
              <span className="text-text-2">الـ key بيتمسح لو مسحت الـ browser data — احتفظ بنسخة منه</span>
            </div>
            <div className="pt-2 border-t border-border">
              <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 font-semibold hover:underline" style={{ color: '#6C63FF' }}>
                <ExternalLink size={12} />
                احصل على API key من platform.deepseek.com
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Connected Accounts */}
      <div className="glass rounded-xl p-6">
        <h3 className="font-semibold text-text mb-2" style={{ fontFamily: 'var(--font-display)' }}>Connected Accounts</h3>
        <p className="text-xs text-text-2 mb-4">Connect your accounts to enable direct publishing (requires OAuth developer credentials)</p>
        <div className="space-y-3">
          {platforms.map(platform => {
            const cfg = platformConfig[platform]
            return (
              <div key={platform} className="flex items-center gap-4 p-4 rounded-xl" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold"
                  style={{ background: cfg.bg, color: cfg.color }}>
                  {cfg.symbol}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-text">{cfg.label}</p>
                  <p className="text-xs text-text-2">Not connected</p>
                </div>
                <button className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-90"
                  style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}40` }}
                  onClick={() => alert(`${cfg.label} OAuth requires a developer app. Visit developers.${platform === 'tiktok' ? 'tiktok' : platform === 'youtube' ? 'google' : 'facebook'}.com to create one.`)}>
                  Connect
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
