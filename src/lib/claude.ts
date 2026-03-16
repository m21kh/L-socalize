import { Platform } from './types'

const platformGuides: Record<Platform, string> = {
  instagram: 'Instagram: engaging caption, 3-5 emojis, 5-10 hashtags at end, max 2200 chars',
  facebook:  'Facebook: conversational, community-friendly, add a question to spark comments',
  youtube:   'YouTube: compelling description with hook, key points, timestamps placeholder, CTA to subscribe, tags at end',
  tiktok:    'TikTok: short punchy caption max 150 chars, 3-5 hashtags, strong hook first line, casual Gen-Z tone',
}

function getApiKey(): string {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('deepseek_api_key') || ''
  }
  return ''
}

async function callDeepSeek(system: string, user: string): Promise<string> {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'deepseek-chat',
      max_tokens: 1500,
      _apiKey: getApiKey(),   // sent securely to our own API route
      messages: [
        { role: 'system', content: system },
        { role: 'user',   content: user   },
      ],
    }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data?.error?.message || 'DeepSeek API error')
  return data.choices?.[0]?.message?.content || ''
}

export async function generatePost(
  topic: string, platforms: Platform[], tone: string, contentType: string
): Promise<Record<Platform, string>> {
  const results: Record<string, string> = {}
  await Promise.all(platforms.map(async (p) => {
    results[p] = await callDeepSeek(
      `You are an expert social media creator for ${p}.\nRules: ${platformGuides[p]}\nTone: ${tone}. Type: ${contentType}.\nReturn ONLY the post text.`,
      `Create ${contentType} content about: ${topic}`
    )
  }))
  return results as Record<Platform, string>
}

export async function enhanceWithProduct(
  originalContent: string,
  platform: Platform,
  product: { name: string; link: string; price: string; cta: string; description: string }
): Promise<string> {
  return callDeepSeek(
    `You are a social media copywriter. Enhance the given ${platform} content by:
1. Replace any placeholder text like "LINK IN BIO", "BIO LINK", "link in bio", "check bio" with the real product link
2. Naturally weave in the product name and CTA where it fits
3. Keep the same style, emojis, and energy of the original
4. Do NOT change hashtags
5. Return ONLY the enhanced content

Product Info:
- Name: ${product.name}
- Link: ${product.link}
- Price: ${product.price}
- CTA: ${product.cta}
- Description: ${product.description}`,
    `Original content:\n${originalContent}`
  )
}

export async function suggestVideoTitles(topic: string, platform: 'youtube' | 'tiktok'): Promise<string[]> {
  const text = await callDeepSeek(
    `Generate 5 compelling ${platform} video titles for the given topic.\nReturn ONLY a JSON array of 5 strings. No markdown.`,
    `Topic: ${topic}`
  )
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim())
  } catch {
    return text.split('\n').filter(l => l.trim()).slice(0, 5).map(l => l.replace(/^[\d\.\-\*]+\s*/, ''))
  }
}

export async function improvePost(content: string, platform: Platform): Promise<string> {
  return callDeepSeek(
    `Improve this ${platform} post to maximize engagement. Return ONLY the improved text.`,
    content
  )
}

export async function generateHashtags(topic: string, platform: Platform): Promise<string> {
  return callDeepSeek(
    `Generate the best hashtags for ${platform}. Return ONLY hashtags separated by spaces.`,
    `Topic: ${topic}`
  )
}

export async function generateFromExcel(
  rows: { topic: string; hashtags?: string }[],
  platforms: Platform[],
  tone: string
): Promise<{ topic: string; results: Record<Platform, string> }[]> {
  return Promise.all(rows.map(async (row) => {
    const hashtagNote = row.hashtags ? `\nMUST include: ${row.hashtags}` : ''
    const results: Record<string, string> = {}
    await Promise.all(platforms.map(async (p) => {
      results[p] = await callDeepSeek(
        `Expert social media creator for ${p}.\nRules: ${platformGuides[p]}\nTone: ${tone}.${hashtagNote}\nReturn ONLY the post text.`,
        `Create content about: ${row.topic}`
      )
    }))
    return { topic: row.topic, results: results as Record<Platform, string> }
  }))
}
