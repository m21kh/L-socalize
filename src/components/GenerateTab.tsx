'use client'
import { useState, useRef } from 'react'
import { Sparkles, Wand2, Copy, RefreshCw, Hash, ChevronDown, Upload, FileSpreadsheet, Lightbulb, Check, AlertCircle, Calendar, Video, Clock, Settings2, ChevronLeft, ChevronRight, Zap } from 'lucide-react'
import { Platform } from '@/lib/types'
import { generatePost, enhanceWithProduct, suggestVideoTitles, improvePost, generateHashtags } from '@/lib/claude'
import { PlatformToggle, platformConfig } from './PlatformBadge'

const tones = ['Professional', 'Casual', 'Humorous', 'Inspirational', 'Educational', 'Promotional']
const contentTypes = ['Post', 'Story Caption', 'Video Description', 'Reel Caption', 'Ad Copy', 'TikTok Script']
const allPlatforms: Platform[] = ['instagram', 'facebook', 'youtube', 'tiktok']
type TabMode = 'single' | 'excel' | 'schedule'

interface ProductInfo { name: string; link: string; price: string; cta: string; description: string }
interface M2BRow {
  videoNum: string; category: string
  igTitle: string; igBio: string; igHashtags: string
  tkTitle: string; tkBio: string; tkHashtags: string
  ytTitle: string; ytDesc: string; ytTags: string
  fbTitle: string; fbBio: string; fbHashtags: string
  publishDate: string; week: string; status: string
}

export default function GenerateTab() {
  const [mode, setMode] = useState<TabMode>('excel')

  // Product info
  const [product, setProduct] = useState<ProductInfo>({ name: '', link: '', price: '', cta: 'Get it now', description: '' })
  const [showProductEdit, setShowProductEdit] = useState(false)
  const [productSaved, setProductSaved] = useState(false)

  // Single mode
  const [topic, setTopic] = useState('')
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>(['instagram'])
  const [tone, setTone] = useState('Casual')
  const [contentType, setContentType] = useState('Post')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<Record<string, string>>({})
  const [activePlatform, setActivePlatform] = useState<Platform | null>(null)
  const [improving, setImproving] = useState<string | null>(null)
  const [hashtagsLoading, setHashtagsLoading] = useState<string | null>(null)
  const [apiKeyMissing, setApiKeyMissing] = useState(false)
  const [titlesLoading, setTitlesLoading] = useState(false)
  const [videoTitles, setVideoTitles] = useState<string[]>([])
  const [titlesPlatform, setTitlesPlatform] = useState<'youtube' | 'tiktok'>('youtube')

  // Excel mode
  const [excelFileName, setExcelFileName] = useState('')
  const [m2bRows, setM2bRows] = useState<M2BRow[]>([])
  const [activeIdx, setActiveIdx] = useState(0)
  const [copied, setCopied] = useState<string | null>(null)
  const [enhancing, setEnhancing] = useState<string | null>(null)
  // Store enhanced versions per video+platform
  const [enhanced, setEnhanced] = useState<Record<string, Record<string, string>>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Schedule mode
  const [videoFiles, setVideoFiles] = useState<{ name: string; size: string }[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleItems, setScheduleItems] = useState<{ id: string; videoName: string; platform: Platform; caption: string; scheduledTime: string }[]>([])
  const [schedulePlatforms, setSchedulePlatforms] = useState<Platform[]>(['instagram'])
  const videoInputRef = useRef<HTMLInputElement>(null)

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(key); setTimeout(() => setCopied(null), 2000)
  }

  const togglePlatform = (p: Platform) => setSelectedPlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  const toggleSchedulePlatform = (p: Platform) => setSchedulePlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])

  const saveProduct = () => { setProductSaved(true); setShowProductEdit(false); setTimeout(() => setProductSaved(false), 2000) }
  const hasProduct = product.name && product.link

  // AI enhance one platform's bio with product info
  const handleEnhance = async (videoIdx: number, platformKey: string, platform: Platform, originalBio: string) => {
    if (!hasProduct) { setShowProductEdit(true); return }
    const key = `${videoIdx}-${platformKey}`
    setEnhancing(key)
    try {
      const improved = await enhanceWithProduct(originalBio, platform, product)
      setEnhanced(prev => ({
        ...prev,
        [videoIdx]: { ...(prev[videoIdx] || {}), [platformKey]: improved }
      }))
    } catch {}
    setEnhancing(null)
  }

  // Single generate
  const handleGenerate = async () => {
    if (!topic.trim() || !selectedPlatforms.length) return
    setLoading(true); setResults({}); setActivePlatform(selectedPlatforms[0])
    try {
      setResults(await generatePost(topic, selectedPlatforms, tone, contentType))
      setApiKeyMissing(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('401') || msg.includes('API')) setApiKeyMissing(true)
    }
    setLoading(false)
  }

  const handleSuggestTitles = async () => {
    if (!topic.trim()) return
    setTitlesLoading(true); setVideoTitles([])
    try { setVideoTitles(await suggestVideoTitles(topic, titlesPlatform)) } catch {}
    setTitlesLoading(false)
  }

  const handleImprove = async (p: Platform) => {
    setImproving(p)
    const improved = await improvePost(results[p], p)
    setResults(prev => ({ ...prev, [p]: improved })); setImproving(null)
  }

  const handleHashtags = async (p: Platform) => {
    setHashtagsLoading(p)
    const tags = await generateHashtags(topic, p)
    setResults(prev => ({ ...prev, [p]: prev[p] + '\n\n' + tags })); setHashtagsLoading(null)
  }

  // Excel upload
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setExcelFileName(file.name); setActiveIdx(0); setEnhanced({})
    const XLSX = await import('xlsx')
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    const sheetName = wb.SheetNames.find(s => s.includes('Elite Content') || s.includes('Content Calendar')) || wb.SheetNames[0]
    const raw = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[sheetName], { defval: '' })
    setM2bRows(raw.filter(r => r['Video #']).map(r => ({
      videoNum: r['Video #'], category: r['Category'],
      igTitle: r['Instagram Title'], igBio: r['Instagram Bio'], igHashtags: r['Instagram Hashtags'],
      tkTitle: r['TikTok Title'], tkBio: r['TikTok Bio'], tkHashtags: r['TikTok Hashtags'],
      ytTitle: r['YouTube Title'], ytDesc: r['YouTube Description'], ytTags: r['YouTube Tags'],
      fbTitle: r['Facebook Title'], fbBio: r['Facebook Bio'], fbHashtags: r['Facebook Hashtags'],
      publishDate: r['Publish Date'], week: String(r['Week #']), status: r['Status'],
    })))
  }

  // Schedule
  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
    setVideoFiles(Array.from(e.target.files || []).map(f => ({ name: f.name, size: (f.size / 1024 / 1024).toFixed(1) + ' MB' })))

  const handleAISchedule = async () => {
    if (!videoFiles.length || !schedulePlatforms.length) return
    setScheduleLoading(true)
    const items: typeof scheduleItems = []
    const now = new Date()
    for (let i = 0; i < videoFiles.length; i++) {
      const topicGuess = videoFiles[i].name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ')
      const date = new Date(now); date.setDate(now.getDate() + i); date.setHours(9, 0, 0, 0)
      for (const platform of schedulePlatforms) {
        try {
          const res = await generatePost(topicGuess, [platform], 'Casual', platform === 'youtube' ? 'Video Description' : 'Reel Caption')
          let caption = res[platform] || ''
          if (hasProduct) caption += `\n\n🔗 ${product.cta}: ${product.link}`
          items.push({ id: `${i}-${platform}`, videoName: videoFiles[i].name, platform, caption, scheduledTime: date.toISOString().slice(0, 16) })
        } catch {}
      }
    }
    setScheduleItems(items); setScheduleLoading(false)
  }

  const charLimits: Record<Platform, number> = { instagram: 2200, facebook: 63206, youtube: 5000, tiktok: 150 }
  const hasResults = Object.keys(results).length > 0
  const m2b = m2bRows[activeIdx]

  const platforms_m2b = m2b ? [
    { key: 'ig', label: 'Instagram', sym: '📸', color: '#E1306C', platform: 'instagram' as Platform, title: m2b.igTitle, bio: m2b.igBio, tags: m2b.igHashtags },
    { key: 'tk', label: 'TikTok',    sym: '♪',  color: '#69C9D0', platform: 'tiktok' as Platform,    title: m2b.tkTitle, bio: m2b.tkBio, tags: m2b.tkHashtags },
    { key: 'yt', label: 'YouTube',   sym: '▶',  color: '#FF0000', platform: 'youtube' as Platform,   title: m2b.ytTitle, bio: m2b.ytDesc, tags: m2b.ytTags },
    { key: 'fb', label: 'Facebook',  sym: 'f',  color: '#1877F2', platform: 'facebook' as Platform,  title: m2b.fbTitle, bio: m2b.fbBio, tags: m2b.fbHashtags },
  ] : []

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-text" style={{ fontFamily: 'var(--font-display)' }}>AI Content Generator</h2>
          <p className="text-sm text-text-2 mt-0.5">Generate & enhance your social media content</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Product badge */}
          <button onClick={() => setShowProductEdit(v => !v)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all"
            style={{ background: hasProduct ? 'rgba(67,233,123,0.1)' : '#12121A', color: hasProduct ? '#43E97B' : '#8888AA', border: `1px solid ${hasProduct ? 'rgba(67,233,123,0.3)' : '#1E1E2E'}` }}>
            <Settings2 size={13} />
            {hasProduct ? `🛍️ ${product.name}` : 'Add Product Info'}
          </button>
          {/* Mode tabs */}
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#12121A', border: '1px solid #1E1E2E' }}>
            {([['excel', '📊 Excel'], ['single', '✏️ Single'], ['schedule', '📅 Schedule']] as const).map(([m, label]) => (
              <button key={m} onClick={() => setMode(m)} className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                style={{ background: mode === m ? 'rgba(108,99,255,0.2)' : 'transparent', color: mode === m ? '#6C63FF' : '#8888AA' }}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product panel */}
      {showProductEdit && (
        <div className="glass rounded-xl p-5 animate-slide-up">
          <h3 className="text-sm font-bold text-text mb-1" style={{ fontFamily: 'var(--font-display)' }}>🛍️ Product Info</h3>
          <p className="text-xs text-text-2 mb-4">AI هيستبدل "LINK IN BIO" و "BIO LINK" بمعلومات منتجك الحقيقية</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Product Name', key: 'name', placeholder: 'e.g. M2B Trading Course' },
              { label: 'Product Link', key: 'link', placeholder: 'https://your-link.com' },
              { label: 'Price', key: 'price', placeholder: 'e.g. $97' },
              { label: 'Call to Action', key: 'cta', placeholder: 'e.g. Join now, Get instant access' },
            ].map(f => (
              <div key={f.key}>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-1.5">{f.label}</label>
                <input value={product[f.key as keyof ProductInfo]} onChange={e => setProduct(prev => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder} className="w-full bg-transparent rounded-xl px-3 py-2.5 text-sm text-text placeholder-text-2 focus:outline-none focus:ring-1 focus:ring-accent"
                  style={{ border: '1px solid #1E1E2E' }} />
              </div>
            ))}
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-1.5">Product Description (optional)</label>
              <input value={product.description} onChange={e => setProduct(prev => ({ ...prev, description: e.target.value }))}
                placeholder="e.g. Trading course that teaches forex & crypto strategies"
                className="w-full bg-transparent rounded-xl px-3 py-2.5 text-sm text-text placeholder-text-2 focus:outline-none focus:ring-1 focus:ring-accent"
                style={{ border: '1px solid #1E1E2E' }} />
            </div>
          </div>
          <button onClick={saveProduct} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #6C63FF, #FF6B6B)' }}>
            {productSaved ? '✓ Saved!' : 'Save Product Info'}
          </button>
        </div>
      )}

      {/* ══════════ EXCEL MODE ══════════ */}
      {mode === 'excel' && (
        <div className="space-y-4">

          {/* Upload bar */}
          <div className="glass rounded-xl p-4">
            <div className="flex items-center gap-4">
              <div onClick={() => fileInputRef.current?.click()}
                className="flex-1 rounded-xl p-3 flex items-center gap-3 cursor-pointer transition-all hover:opacity-80"
                style={{ border: '2px dashed #1E1E2E', background: excelFileName ? 'rgba(67,233,123,0.05)' : '#0A0A0F' }}>
                <FileSpreadsheet size={22} className={excelFileName ? 'text-accent-3 shrink-0' : 'text-text-2 shrink-0'} />
                {excelFileName
                  ? <div><p className="text-xs font-semibold text-accent-3">{excelFileName}</p><p className="text-xs text-text-2">{m2bRows.length} videos loaded ✓</p></div>
                  : <div><p className="text-sm text-text">Upload M2B_Content_Calendar.xlsx</p><p className="text-xs text-text-2">AI هيضيف معلومات منتجك على كل الـ content</p></div>}
              </div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleExcelUpload} />
              {excelFileName && (
                <button onClick={() => { setExcelFileName(''); setM2bRows([]); setEnhanced({}) }}
                  className="px-3 py-2 rounded-lg text-xs text-text-2 hover:text-text transition-all shrink-0" style={{ background: '#12121A', border: '1px solid #1E1E2E' }}>
                  Change
                </button>
              )}
            </div>
          </div>

          {/* Empty state */}
          {!excelFileName && (
            <div className="glass rounded-xl p-16 flex flex-col items-center justify-center text-center">
              <FileSpreadsheet size={40} className="text-muted mb-4" />
              <h3 className="font-semibold text-text mb-2" style={{ fontFamily: 'var(--font-display)' }}>ارفع Excel بتاعك</h3>
              <p className="text-sm text-text-2 mb-2">هيعرض الـ content لكل فيديو على كل منصة</p>
              <p className="text-xs text-accent">+ AI يضيف معلومات منتجك ويبدل LINK IN BIO بالرابط الحقيقي</p>
              {!hasProduct && (
                <button onClick={() => setShowProductEdit(true)} className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all hover:opacity-90"
                  style={{ background: 'rgba(108,99,255,0.15)', color: '#6C63FF', border: '1px solid rgba(108,99,255,0.3)' }}>
                  <Settings2 size={13} />ابدأ بإضافة معلومات منتجك
                </button>
              )}
            </div>
          )}

          {/* M2B view */}
          {m2bRows.length > 0 && m2b && (
            <div className="space-y-4">
              {/* Navigator */}
              <div className="glass rounded-xl p-4 flex items-center gap-4">
                <button onClick={() => setActiveIdx(i => Math.max(0, i - 1))} disabled={activeIdx === 0}
                  className="p-2 rounded-lg transition-all disabled:opacity-30 hover:bg-surface" style={{ border: '1px solid #1E1E2E' }}>
                  <ChevronLeft size={16} className="text-text-2" />
                </button>
                <div className="flex-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-sm font-bold text-accent" style={{ fontFamily: 'var(--font-display)' }}>{m2b.videoNum}</span>
                    <span className="text-sm font-semibold text-text">{m2b.category}</span>
                    <span className="text-xs text-text-2">📅 {m2b.publishDate}</span>
                    <span className="text-xs px-2 py-0.5 rounded-md ml-auto" style={{ background: 'rgba(108,99,255,0.15)', color: '#6C63FF' }}>{m2b.status}</span>
                  </div>
                  <p className="text-xs text-text-2 mt-1">{activeIdx + 1} / {m2bRows.length} — Week {m2b.week}</p>
                </div>
                <button onClick={() => setActiveIdx(i => Math.min(m2bRows.length - 1, i + 1))} disabled={activeIdx === m2bRows.length - 1}
                  className="p-2 rounded-lg transition-all disabled:opacity-30 hover:bg-surface" style={{ border: '1px solid #1E1E2E' }}>
                  <ChevronRight size={16} className="text-text-2" />
                </button>
              </div>

              {/* Quick jump */}
              <div className="flex gap-1.5 flex-wrap">
                {m2bRows.slice(Math.max(0, activeIdx - 4), activeIdx + 8).map((r, i) => {
                  const realIdx = Math.max(0, activeIdx - 4) + i
                  return (
                    <button key={realIdx} onClick={() => setActiveIdx(realIdx)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
                      style={{ background: realIdx === activeIdx ? 'rgba(108,99,255,0.2)' : '#12121A', color: realIdx === activeIdx ? '#6C63FF' : '#8888AA', border: `1px solid ${realIdx === activeIdx ? 'rgba(108,99,255,0.4)' : '#1E1E2E'}` }}>
                      {r.videoNum}
                    </button>
                  )
                })}
              </div>

              {/* Platform cards */}
              <div className="grid grid-cols-2 gap-3">
                {platforms_m2b.map(pl => {
                  const enhancedBio = enhanced[activeIdx]?.[pl.key]
                  const displayBio = enhancedBio || pl.bio
                  const enhanceKey = `${activeIdx}-${pl.key}`
                  const isEnhancing = enhancing === enhanceKey
                  const isEnhanced = !!enhancedBio
                  const fullText = `${pl.title}\n\n${displayBio}\n\n${pl.tags}`
                  const copyKey = `m2b-${activeIdx}-${pl.key}`

                  return (
                    <div key={pl.key} className="glass rounded-xl p-4 flex flex-col gap-3" style={{ border: isEnhanced ? `1px solid ${pl.color}30` : undefined }}>
                      {/* Header */}
                      <div className="flex items-center gap-2">
                        <span className="text-base">{pl.sym}</span>
                        <span className="text-sm font-bold" style={{ color: pl.color, fontFamily: 'var(--font-display)' }}>{pl.label}</span>
                        {isEnhanced && <span className="text-xs px-1.5 py-0.5 rounded-md" style={{ background: pl.color + '20', color: pl.color }}>✓ Enhanced</span>}
                        <button onClick={() => handleCopy(copyKey, fullText)}
                          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                          style={{ background: copied === copyKey ? 'rgba(67,233,123,0.15)' : pl.color + '18', color: copied === copyKey ? '#43E97B' : pl.color, border: `1px solid ${copied === copyKey ? 'rgba(67,233,123,0.3)' : pl.color + '40'}` }}>
                          {copied === copyKey ? <><Check size={11} />Copied!</> : <><Copy size={11} />Copy All</>}
                        </button>
                      </div>

                      {/* Title */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-text-2 uppercase tracking-wider">Title</p>
                          <button onClick={() => handleCopy(`${copyKey}-t`, pl.title || '')} style={{ color: copied === `${copyKey}-t` ? '#43E97B' : '#3A3A5C' }}>
                            {copied === `${copyKey}-t` ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </div>
                        <div className="p-2.5 rounded-lg" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}>
                          <p className="text-xs text-text leading-relaxed font-medium">{pl.title}</p>
                        </div>
                      </div>

                      {/* Bio / Caption */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-text-2 uppercase tracking-wider">Caption / Bio</p>
                          <div className="flex items-center gap-1.5">
                            {/* AI Enhance button */}
                            <button onClick={() => handleEnhance(activeIdx, pl.key, pl.platform, pl.bio)}
                              disabled={isEnhancing}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold transition-all hover:opacity-90 disabled:opacity-50"
                              style={{ background: isEnhanced ? 'rgba(67,233,123,0.1)' : 'rgba(108,99,255,0.15)', color: isEnhanced ? '#43E97B' : '#6C63FF', border: `1px solid ${isEnhanced ? 'rgba(67,233,123,0.3)' : 'rgba(108,99,255,0.3)'}` }}>
                              {isEnhancing ? <RefreshCw size={10} className="animate-spin" /> : <Zap size={10} />}
                              {isEnhancing ? '...' : isEnhanced ? 'Re-enhance' : 'AI Enhance'}
                            </button>
                            <button onClick={() => handleCopy(`${copyKey}-b`, displayBio || '')} style={{ color: copied === `${copyKey}-b` ? '#43E97B' : '#3A3A5C' }}>
                              {copied === `${copyKey}-b` ? <Check size={11} /> : <Copy size={11} />}
                            </button>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg relative" style={{ background: '#0A0A0F', border: `1px solid ${isEnhanced ? pl.color + '30' : '#1E1E2E'}` }}>
                          {isEnhancing && (
                            <div className="absolute inset-0 rounded-lg flex items-center justify-center" style={{ background: 'rgba(10,10,15,0.8)' }}>
                              <div className="flex items-center gap-2 text-xs" style={{ color: '#6C63FF' }}>
                                <RefreshCw size={12} className="animate-spin" />AI is adding your product...
                              </div>
                            </div>
                          )}
                          <p className="text-xs text-text leading-relaxed whitespace-pre-wrap line-clamp-5">{displayBio}</p>
                        </div>
                        {!hasProduct && (
                          <button onClick={() => setShowProductEdit(true)} className="mt-1.5 text-xs" style={{ color: '#6C63FF' }}>
                            + Add product info to enable AI Enhance
                          </button>
                        )}
                      </div>

                      {/* Hashtags */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-text-2 uppercase tracking-wider">Hashtags</p>
                          <button onClick={() => handleCopy(`${copyKey}-h`, pl.tags || '')} style={{ color: copied === `${copyKey}-h` ? '#43E97B' : '#3A3A5C' }}>
                            {copied === `${copyKey}-h` ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </div>
                        <div className="p-2.5 rounded-lg" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}>
                          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: pl.color + 'CC' }}>{pl.tags}</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════ SINGLE MODE ══════════ */}
      {mode === 'single' && (
        <div className="grid grid-cols-5 gap-6">
          <div className="col-span-2 space-y-4">
            <div className="glass rounded-xl p-5 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">What&apos;s it about?</label>
                <textarea className="w-full bg-transparent rounded-xl p-3 text-sm text-text placeholder-text-2 resize-none focus:outline-none focus:ring-1 focus:ring-accent"
                  style={{ border: '1px solid #1E1E2E', minHeight: 90 }}
                  placeholder="e.g. Trading strategy, motivation tip, product launch..." value={topic} onChange={e => setTopic(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">Platforms</label>
                <div className="flex flex-col gap-2">
                  {allPlatforms.map(p => <PlatformToggle key={p} platform={p} selected={selectedPlatforms.includes(p)} onClick={() => togglePlatform(p)} />)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">Tone</label>
                <div className="flex flex-wrap gap-2">
                  {tones.map(t => (
                    <button key={t} onClick={() => setTone(t)} className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                      style={{ background: tone === t ? 'rgba(108,99,255,0.2)' : '#12121A', color: tone === t ? '#6C63FF' : '#8888AA', border: `1px solid ${tone === t ? 'rgba(108,99,255,0.4)' : '#1E1E2E'}` }}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">Content Type</label>
                <div className="relative">
                  <select value={contentType} onChange={e => setContentType(e.target.value)} className="w-full appearance-none rounded-xl px-4 py-2.5 text-sm text-text pr-10 focus:outline-none" style={{ background: '#12121A', border: '1px solid #1E1E2E' }}>
                    {contentTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-3 text-text-2 pointer-events-none" />
                </div>
              </div>
              <button onClick={handleGenerate} disabled={loading || !topic.trim() || !selectedPlatforms.length}
                className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(135deg, #6C63FF, #FF6B6B)' }}>
                {loading ? <><RefreshCw size={16} className="animate-spin" />Generating...</> : <><Sparkles size={16} />Generate Content</>}
              </button>
            </div>
            <div className="glass rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2"><Lightbulb size={15} className="text-yellow-400" /><span className="text-xs font-bold text-text uppercase tracking-wider">Video Title Ideas</span></div>
              <div className="flex gap-2">
                {(['youtube', 'tiktok'] as const).map(p => (
                  <button key={p} onClick={() => setTitlesPlatform(p)} className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all capitalize"
                    style={{ background: titlesPlatform === p ? platformConfig[p].bg : 'transparent', color: titlesPlatform === p ? platformConfig[p].color : '#8888AA', border: `1px solid ${titlesPlatform === p ? platformConfig[p].color + '50' : '#1E1E2E'}` }}>
                    {platformConfig[p].symbol} {p}
                  </button>
                ))}
              </div>
              <button onClick={handleSuggestTitles} disabled={titlesLoading || !topic.trim()}
                className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-all hover:opacity-90"
                style={{ background: 'rgba(255,179,71,0.12)', color: '#FFB347', border: '1px solid rgba(255,179,71,0.25)' }}>
                {titlesLoading ? <><RefreshCw size={12} className="animate-spin" />...</> : <><Lightbulb size={12} />Suggest 5 Titles</>}
              </button>
              {videoTitles.map((t, i) => (
                <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg cursor-pointer hover:opacity-80 transition-all"
                  style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}
                  onClick={() => handleCopy(`title-${i}`, t)}>
                  <span className="text-xs font-bold shrink-0 mt-0.5" style={{ color: '#FFB347' }}>{i + 1}</span>
                  <span className="text-xs text-text flex-1 leading-relaxed">{t}</span>
                  <span style={{ color: copied === `title-${i}` ? '#43E97B' : '#3A3A5C' }}>{copied === `title-${i}` ? <Check size={11} /> : <Copy size={11} />}</span>
                </div>
              ))}
            </div>
            {apiKeyMissing && (
              <div className="rounded-xl p-3 flex gap-2 text-xs" style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.3)', color: '#FF6B6B' }}>
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>Add <code className="bg-black/30 px-1 rounded">DEEPSEEK_API_KEY</code> in Vercel → Environment Variables</span>
              </div>
            )}
          </div>
          <div className="col-span-3">
            {!hasResults && !loading && (
              <div className="glass rounded-xl h-full flex flex-col items-center justify-center p-10 text-center" style={{ minHeight: 400 }}>
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: 'rgba(108,99,255,0.1)', border: '1px solid rgba(108,99,255,0.2)' }}>
                  <Wand2 size={28} className="text-accent" />
                </div>
                <h3 className="font-semibold text-text mb-2" style={{ fontFamily: 'var(--font-display)' }}>Ready to Generate</h3>
                <p className="text-sm text-text-2 max-w-xs">Enter topic, pick platforms, click Generate.</p>
              </div>
            )}
            {loading && (
              <div className="glass rounded-xl h-full flex flex-col items-center justify-center p-10 text-center" style={{ minHeight: 400 }}>
                <div className="relative w-16 h-16 mb-4">
                  <div className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(108,99,255,0.2)' }} />
                  <div className="absolute inset-2 rounded-full flex items-center justify-center" style={{ background: 'rgba(108,99,255,0.15)', border: '1px solid rgba(108,99,255,0.3)' }}>
                    <Sparkles size={20} className="text-accent animate-pulse" />
                  </div>
                </div>
                <p className="text-sm font-medium text-text">Generating...</p>
              </div>
            )}
            {hasResults && (
              <div className="space-y-4">
                {selectedPlatforms.length > 1 && (
                  <div className="flex gap-2 flex-wrap">
                    {selectedPlatforms.map(p => {
                      const cfg = platformConfig[p]
                      return (
                        <button key={p} onClick={() => setActivePlatform(p)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
                          style={{ background: activePlatform === p ? cfg.bg : 'transparent', color: activePlatform === p ? cfg.color : '#8888AA', border: `1px solid ${activePlatform === p ? cfg.color + '50' : '#1E1E2E'}` }}>
                          {cfg.symbol} {cfg.label}
                        </button>
                      )
                    })}
                  </div>
                )}
                {(selectedPlatforms.length === 1 ? selectedPlatforms : activePlatform ? [activePlatform] : selectedPlatforms).map(platform => {
                  const cfg = platformConfig[platform]; const content = results[platform] || ''
                  const limit = charLimits[platform]; const pct = Math.min((content.length / limit) * 100, 100)
                  return (
                    <div key={platform} className="glass rounded-xl p-5 animate-slide-up">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{cfg.symbol}</span>
                          <span className="text-sm font-semibold" style={{ color: cfg.color, fontFamily: 'var(--font-display)' }}>{cfg.label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-text-2">{content.length}/{limit}</span>
                          <div className="w-16 h-1 rounded-full overflow-hidden" style={{ background: '#1E1E2E' }}>
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct > 90 ? '#FF6B6B' : pct > 70 ? '#FFB347' : '#43E97B' }} />
                          </div>
                        </div>
                      </div>
                      <textarea className="w-full bg-transparent text-sm text-text resize-none focus:outline-none leading-relaxed" style={{ minHeight: 160 }}
                        value={content} onChange={e => setResults(prev => ({ ...prev, [platform]: e.target.value }))} />
                      <div className="flex items-center gap-1.5 mt-3 pt-3 flex-wrap" style={{ borderTop: '1px solid #1E1E2E' }}>
                        <button onClick={() => handleCopy(platform, content)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-surface transition-all"
                          style={{ color: copied === platform ? '#43E97B' : '#8888AA' }}>
                          {copied === platform ? <Check size={11} /> : <Copy size={11} />}{copied === platform ? 'Copied!' : 'Copy'}
                        </button>
                        <button onClick={() => handleImprove(platform)} disabled={improving === platform} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-surface transition-all" style={{ color: '#8888AA' }}>
                          {improving === platform ? <RefreshCw size={11} className="animate-spin" /> : '✨'}{improving === platform ? 'Improving...' : 'Improve'}
                        </button>
                        <button onClick={() => handleHashtags(platform)} disabled={hashtagsLoading === platform} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-surface transition-all" style={{ color: '#8888AA' }}>
                          {hashtagsLoading === platform ? <RefreshCw size={11} className="animate-spin" /> : <Hash size={11} />}{hashtagsLoading === platform ? '...' : 'Hashtags'}
                        </button>
                        <button onClick={handleGenerate} className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all" style={{ background: 'rgba(108,99,255,0.15)', color: '#6C63FF' }}>
                          <RefreshCw size={11} />Regenerate
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════ SCHEDULE MODE ══════════ */}
      {mode === 'schedule' && (
        <div className="grid grid-cols-5 gap-6">
          <div className="col-span-2 space-y-4">
            <div className="glass rounded-xl p-5 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">Upload Videos</label>
                <div onClick={() => videoInputRef.current?.click()}
                  className="w-full rounded-xl p-6 flex flex-col items-center gap-3 cursor-pointer transition-all hover:opacity-80"
                  style={{ border: '2px dashed #1E1E2E', background: videoFiles.length ? 'rgba(108,99,255,0.05)' : '#0A0A0F' }}>
                  {videoFiles.length ? <><Video size={24} className="text-accent" /><p className="text-xs font-semibold text-accent">{videoFiles.length} video{videoFiles.length > 1 ? 's' : ''} selected</p></>
                    : <><Upload size={24} className="text-text-2" /><p className="text-xs text-text-2 text-center">Click to select video files</p></>}
                </div>
                <input ref={videoInputRef} type="file" accept="video/*" multiple className="hidden" onChange={handleVideoUpload} />
              </div>
              {videoFiles.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {videoFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E' }}>
                      <Video size={12} className="text-accent shrink-0" />
                      <span className="text-xs text-text truncate flex-1">{f.name}</span>
                      <span className="text-xs text-text-2 shrink-0">{f.size}</span>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-text-2 uppercase tracking-wider mb-2">Post To</label>
                <div className="flex flex-col gap-2">
                  {allPlatforms.map(p => <PlatformToggle key={p} platform={p} selected={schedulePlatforms.includes(p)} onClick={() => toggleSchedulePlatform(p)} />)}
                </div>
              </div>
              <button onClick={handleAISchedule} disabled={scheduleLoading || !videoFiles.length || !schedulePlatforms.length}
                className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(135deg, #6C63FF, #FF6B6B)' }}>
                {scheduleLoading ? <><RefreshCw size={16} className="animate-spin" />AI Scheduling...</> : <><Calendar size={16} />AI Auto-Schedule</>}
              </button>
            </div>
          </div>
          <div className="col-span-3">
            {!scheduleItems.length && !scheduleLoading && (
              <div className="glass rounded-xl h-full flex flex-col items-center justify-center p-10 text-center" style={{ minHeight: 400 }}>
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: 'rgba(108,99,255,0.1)', border: '1px solid rgba(108,99,255,0.2)' }}>
                  <Calendar size={28} className="text-accent" />
                </div>
                <h3 className="font-semibold text-text mb-2" style={{ fontFamily: 'var(--font-display)' }}>AI Video Scheduler</h3>
                <p className="text-sm text-text-2 max-w-xs">Upload videos, pick platforms — AI generates captions and schedules one per day.</p>
              </div>
            )}
            {scheduleLoading && (
              <div className="glass rounded-xl h-full flex flex-col items-center justify-center p-10 text-center" style={{ minHeight: 400 }}>
                <div className="relative w-16 h-16 mb-4">
                  <div className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(108,99,255,0.2)' }} />
                  <div className="absolute inset-2 rounded-full flex items-center justify-center" style={{ background: 'rgba(108,99,255,0.15)', border: '1px solid rgba(108,99,255,0.3)' }}>
                    <Calendar size={20} className="text-accent animate-pulse" />
                  </div>
                </div>
                <p className="text-sm font-medium text-text">Generating captions & scheduling...</p>
                <p className="text-xs text-text-2 mt-1">{videoFiles.length} videos × {schedulePlatforms.length} platforms</p>
              </div>
            )}
            {scheduleItems.length > 0 && (
              <div className="space-y-3">
                {scheduleItems.map(item => {
                  const cfg = platformConfig[item.platform]
                  return (
                    <div key={item.id} className="glass rounded-xl p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <span>{cfg.symbol}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-text truncate">{item.videoName}</p>
                          <span className="text-xs" style={{ color: cfg.color }}>{cfg.label}</span>
                        </div>
                        <input type="datetime-local" value={item.scheduledTime}
                          onChange={e => setScheduleItems(prev => prev.map(s => s.id === item.id ? { ...s, scheduledTime: e.target.value } : s))}
                          className="text-xs px-2 py-1 rounded-lg focus:outline-none shrink-0" style={{ background: '#0A0A0F', border: '1px solid #1E1E2E', color: '#8888AA' }} />
                      </div>
                      <textarea className="w-full bg-transparent text-xs text-text resize-none focus:outline-none leading-relaxed" style={{ minHeight: 80 }}
                        value={item.caption} onChange={e => setScheduleItems(prev => prev.map(s => s.id === item.id ? { ...s, caption: e.target.value } : s))} />
                      <div className="flex gap-2 mt-2 pt-2" style={{ borderTop: '1px solid #1E1E2E' }}>
                        <button onClick={() => handleCopy(item.id, item.caption)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs hover:bg-surface transition-all" style={{ color: copied === item.id ? '#43E97B' : '#8888AA' }}>
                          {copied === item.id ? <Check size={10} /> : <Copy size={10} />}{copied === item.id ? 'Copied!' : 'Copy Caption'}
                        </button>
                        <span className="ml-auto flex items-center gap-1 text-xs px-2 py-1 rounded-md" style={{ background: 'rgba(108,99,255,0.1)', color: '#6C63FF' }}>
                          <Clock size={10} />📅 {item.scheduledTime.replace('T', ' ')}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
