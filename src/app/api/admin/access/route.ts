import { NextRequest, NextResponse } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  const result = await authorizeAdmin(request)
  return NextResponse.json({ allowed: !('error' in result) }, {
    headers: { 'Cache-Control': 'private, no-store' }
  })
}
