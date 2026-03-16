import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()
  
  // Try env variable first, then fall back to key passed in request body
  const apiKey = process.env.DEEPSEEK_API_KEY || body._apiKey || ''
  
  // Remove _apiKey from body before forwarding
  const { _apiKey, ...cleanBody } = body

  if (!apiKey) {
    return NextResponse.json(
      { error: { message: 'No API key found. Please add your DeepSeek API key in Settings.' } },
      { status: 401 }
    )
  }

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(cleanBody),
  })

  const data = await response.json()
  return NextResponse.json(data, { status: response.status })
}
