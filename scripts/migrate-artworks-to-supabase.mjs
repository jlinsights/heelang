#!/usr/bin/env node
// Copies every HEELANG artwork from Airtable + public/Images/Artworks into the
// brushways Supabase project: rows → public.heelang_artworks, images → bucket
// "artworks" under heelang/{year}/{slug}-{thumb,medium,large}.jpg.
//
// Idempotent: rows upsert on slug, files upload with x-upsert. Safe to re-run
// after editing Airtable or replacing an image.
//
// Usage (secrets are read from env files, never printed):
//   node --env-file=.env.local --env-file=../brushways-web/.env.local \
//     scripts/migrate-artworks-to-supabase.mjs [--dry-run]
//
// Needs: AIRTABLE_API_KEY, AIRTABLE_BASE_ID, NEXT_PUBLIC_SUPABASE_URL,
//        SUPABASE_SECRET_KEY

import { readFile, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCAL_DIR = path.join(ROOT, 'public', 'Images', 'Artworks')
const BUCKET = 'artworks'
const STORAGE_PREFIX = 'heelang'
const SIZES = ['thumb', 'medium', 'large']
const TABLE = 'heelang_artworks'
const DRY_RUN = process.argv.includes('--dry-run')

function requireEnv(name) {
  const value = process.env[name]
  if (!value) throw new Error(`환경 변수 ${name} 가 없습니다.`)
  return value
}

const env = {
  airtableKey: requireEnv('AIRTABLE_API_KEY'),
  airtableBase: requireEnv('AIRTABLE_BASE_ID'),
  supabaseUrl: requireEnv('NEXT_PUBLIC_SUPABASE_URL').replace(/\/$/, ''),
  supabaseKey: requireEnv('SUPABASE_SECRET_KEY'),
}

const supabaseHeaders = {
  apikey: env.supabaseKey,
  Authorization: `Bearer ${env.supabaseKey}`,
}

async function fetchAirtableArtworks() {
  const records = []
  let offset
  do {
    const url = new URL(
      `https://api.airtable.com/v0/${env.airtableBase}/Artworks`
    )
    url.searchParams.set('pageSize', '100')
    if (offset) url.searchParams.set('offset', offset)
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${env.airtableKey}` },
    })
    if (!res.ok) throw new Error(`Airtable ${res.status}: ${await res.text()}`)
    const json = await res.json()
    records.push(...json.records)
    offset = json.offset
  } while (offset)
  return records
}

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)

function toRow(record) {
  const f = record.fields
  const slug = text(f.slug)
  const title = text(f.title)
  const year = Number.parseInt(String(f.year ?? ''), 10)
  if (!slug || !title || !Number.isFinite(year)) {
    throw new Error(
      `필수 값 누락 (record ${record.id}): slug=${slug} title=${title} year=${f.year}`
    )
  }
  return {
    airtable_id: record.id,
    slug,
    title,
    year,
    medium: text(f.medium) ?? '화선지에 먹',
    dimensions: text(f.dimensions),
    description: text(f.description),
    artist_note: text(f.artistNote),
    category: text(f.category),
    tags: Array.isArray(f.tags) ? f.tags : [],
    featured: f.featured === true,
    available: f.available === true,
    image_path: `${STORAGE_PREFIX}/${year}/${slug}`,
    published: true,
  }
}

const localFile = (row, size) =>
  path.join(LOCAL_DIR, String(row.year), `${row.slug}-${size}.jpg`)

async function uploadImage(row, size) {
  const body = await readFile(localFile(row, size))
  const objectPath = `${row.image_path}-${size}.jpg`
  const res = await fetch(
    `${env.supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        ...supabaseHeaders,
        'Content-Type': 'image/jpeg',
        'Cache-Control': '31536000',
        'x-upsert': 'true',
      },
      body,
    }
  )
  if (!res.ok) {
    throw new Error(`업로드 실패 ${objectPath}: ${res.status} ${await res.text()}`)
  }
}

async function upsertRows(rows) {
  const res = await fetch(
    `${env.supabaseUrl}/rest/v1/${TABLE}?on_conflict=slug`,
    {
      method: 'POST',
      headers: {
        ...supabaseHeaders,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
    }
  )
  if (!res.ok) throw new Error(`행 저장 실패: ${res.status} ${await res.text()}`)
}

async function main() {
  const records = await fetchAirtableArtworks()
  console.log(`Airtable 작품 ${records.length}점`)

  const rows = []
  for (const record of records) {
    const row = toRow(record)
    for (const size of SIZES) {
      await access(localFile(row, size)).catch(() => {
        throw new Error(`로컬 사진 없음: ${localFile(row, size)}`)
      })
    }
    // 화면에 쓰는 medium 의 실제 픽셀 크기를 저장한다(비율 계산용).
    const meta = await sharp(localFile(row, 'medium')).metadata()
    rows.push({ ...row, image_width: meta.width, image_height: meta.height })
  }

  const slugs = new Set(rows.map((r) => r.slug))
  if (slugs.size !== rows.length) throw new Error('slug 중복이 있습니다.')

  if (DRY_RUN) {
    console.log(`[dry-run] 행 ${rows.length}개, 파일 ${rows.length * SIZES.length}개`)
    console.log(rows.map((r) => `${r.image_path} ${r.image_width}x${r.image_height}`).join('\n'))
    return
  }

  let uploaded = 0
  for (const row of rows) {
    for (const size of SIZES) {
      await uploadImage(row, size)
      uploaded += 1
    }
  }
  console.log(`파일 ${uploaded}개 업로드`)

  await upsertRows(rows)
  console.log(`행 ${rows.length}개 저장 (${TABLE})`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
