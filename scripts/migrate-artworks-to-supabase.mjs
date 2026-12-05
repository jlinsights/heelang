#!/usr/bin/env node
// Copies every HEELANG artwork from Airtable + public/Images/Artworks (sized
// images) + assets/artwork-originals (originals, not deployed) into the
// brushways Supabase project: rows → public.heelang_artworks, images → bucket
// "artworks" under heelang/{year}/{slug}.{hash}-{thumb,medium,large}.jpg.
//
// Idempotent: rows upsert on slug. Safe to re-run after editing Airtable or
// replacing an image.
// - `published` is never sent, so an artwork hidden in Supabase stays hidden
//   (new rows get the column default, true).
// - Image paths carry a content hash (heelang/{year}/{slug}.{hash}-{size}.jpg),
//   so a replaced image gets a new URL and the 1-year cache never serves the
//   old one. Unchanged images keep their path and are not re-uploaded.
// - Full-resolution originals ({slug}.jpg) go to the PRIVATE bucket
//   "heelang-originals" at heelang/{year}/{slug}.jpg (archive only; the site
//   never reads it). Uploaded only when the stored file's MD5 eTag differs.
//
// Usage (secrets are read from env files, never printed):
//   node --env-file=.env.local --env-file=../brushways-web/.env.local \
//     scripts/migrate-artworks-to-supabase.mjs [--dry-run]
//
// Needs: AIRTABLE_API_KEY, AIRTABLE_BASE_ID, NEXT_PUBLIC_SUPABASE_URL,
//        SUPABASE_SECRET_KEY

import { createHash } from 'node:crypto'
import { readFile, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCAL_DIR = path.join(ROOT, 'public', 'Images', 'Artworks')
// 원본은 public/ 밖에 둔다 — public/ 에 있으면 사이트가 누구에게나 내준다.
const ORIGINALS_DIR = path.join(ROOT, 'assets', 'artwork-originals')
const BUCKET = 'artworks'
const ORIGINALS_BUCKET = 'heelang-originals'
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
    // Airtable 은 체크 안 된 칸을 보내지 않는다. 예전 사이트처럼 명시적 false 만 판매 불가.
    available: f.available !== false,
  }
}

const localFile = (row, size) =>
  path.join(LOCAL_DIR, String(row.year), `${row.slug}-${size}.jpg`)

// 세 크기 파일 내용으로 만든 짧은 해시. 사진이 바뀌면 경로가 바뀐다.
async function imagePathFor(row) {
  const hash = createHash('sha256')
  for (const size of SIZES) hash.update(await readFile(localFile(row, size)))
  return `${STORAGE_PREFIX}/${row.year}/${row.slug}.${hash.digest('hex').slice(0, 10)}`
}

const localOriginal = (row) =>
  path.join(ORIGINALS_DIR, String(row.year), `${row.slug}.jpg`)

const originalObjectPath = (row) =>
  `${STORAGE_PREFIX}/${row.year}/${row.slug}.jpg`

const md5 = (buffer) => createHash('md5').update(buffer).digest('hex')

// 비공개 저장소에 이미 있는 원본의 MD5(eTag). 경로 → md5
async function fetchExistingOriginals(years) {
  const existing = new Map()
  for (const year of years) {
    const prefix = `${STORAGE_PREFIX}/${year}`
    const res = await fetch(
      `${env.supabaseUrl}/storage/v1/object/list/${ORIGINALS_BUCKET}`,
      {
        method: 'POST',
        headers: { ...supabaseHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, limit: 1000 }),
      }
    )
    if (!res.ok) {
      throw new Error(`원본 목록 조회 실패: ${res.status} ${await res.text()}`)
    }
    for (const item of await res.json()) {
      const etag = item.metadata?.eTag?.replace(/"/g, '')
      if (etag) existing.set(`${prefix}/${item.name}`, etag)
    }
  }
  return existing
}

async function fetchExistingImagePaths() {
  const res = await fetch(
    `${env.supabaseUrl}/rest/v1/${TABLE}?select=slug,image_path`,
    { headers: supabaseHeaders }
  )
  if (!res.ok) throw new Error(`기존 행 조회 실패: ${res.status} ${await res.text()}`)
  const rows = await res.json()
  return new Map(rows.map((r) => [r.slug, r.image_path]))
}

async function uploadObject(bucket, objectPath, body, cacheControl) {
  const res = await fetch(
    `${env.supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        ...supabaseHeaders,
        'Content-Type': 'image/jpeg',
        'Cache-Control': cacheControl,
        'x-upsert': 'true',
      },
      body,
    }
  )
  if (!res.ok) {
    throw new Error(`업로드 실패 ${bucket}/${objectPath}: ${res.status} ${await res.text()}`)
  }
}

async function uploadImage(row, size) {
  const body = await readFile(localFile(row, size))
  // 경로에 내용 해시가 있어 같은 주소의 내용은 바뀌지 않는다.
  await uploadObject(BUCKET, `${row.image_path}-${size}.jpg`, body, '31536000')
}

// 원본 중 비공개 저장소에 없거나 내용이 다른 것. 로컬 원본이 없는 작품은 건너뛴다.
async function findChangedOriginals(rows) {
  const existing = await fetchExistingOriginals(new Set(rows.map((r) => r.year)))
  const changed = []
  const missingLocal = []
  for (const row of rows) {
    const body = await readFile(localOriginal(row)).catch(() => null)
    if (!body) {
      missingLocal.push(row.slug)
      continue
    }
    const objectPath = originalObjectPath(row)
    if (existing.get(objectPath) !== md5(body)) changed.push({ objectPath, body })
  }
  return { changed, missingLocal }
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
    rows.push({
      ...row,
      image_path: await imagePathFor(row),
      image_width: meta.width,
      image_height: meta.height,
    })
  }

  const slugs = new Set(rows.map((r) => r.slug))
  if (slugs.size !== rows.length) throw new Error('slug 중복이 있습니다.')

  const existing = await fetchExistingImagePaths()
  const changed = rows.filter((r) => existing.get(r.slug) !== r.image_path)

  const originals = await findChangedOriginals(rows)
  if (originals.missingLocal.length > 0) {
    console.log(`로컬 원본 없음(건너뜀): ${originals.missingLocal.join(', ')}`)
  }

  if (DRY_RUN) {
    console.log(`[dry-run] 행 ${rows.length}개 저장 예정, 사진 바뀐 작품 ${changed.length}점`)
    console.log(`[dry-run] 원본 올릴 파일 ${originals.changed.length}개 (${ORIGINALS_BUCKET})`)
    console.log(changed.map((r) => `${r.image_path} ${r.image_width}x${r.image_height}`).join('\n'))
    console.log(`보내는 칸: ${Object.keys(rows[0] ?? {}).join(', ')}`)
    return
  }

  let uploaded = 0
  for (const row of changed) {
    for (const size of SIZES) {
      await uploadImage(row, size)
      uploaded += 1
    }
  }
  console.log(`파일 ${uploaded}개 업로드`)

  for (const { objectPath, body } of originals.changed) {
    await uploadObject(ORIGINALS_BUCKET, objectPath, body, '3600')
  }
  console.log(`원본 ${originals.changed.length}개 업로드 (${ORIGINALS_BUCKET})`)

  await upsertRows(rows)
  console.log(`행 ${rows.length}개 저장 (${TABLE})`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
