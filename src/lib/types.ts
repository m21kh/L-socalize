export type Platform = 'instagram' | 'facebook' | 'youtube' | 'tiktok'

export interface Post {
  id: string
  content: string
  platforms: Platform[]
  status: 'draft' | 'scheduled' | 'published'
  engagement?: { likes: number; comments: number; shares: number; reach: number }
  createdAt: Date
}

export interface Account {
  id: string
  platform: Platform
  username: string
  connected: boolean
  followers: number
}

export interface ExcelRow {
  topic: string
  hashtags?: string
}
