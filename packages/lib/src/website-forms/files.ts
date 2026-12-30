// packages/lib/src/website-forms/files.ts

import type { Database } from '@auxx/database'
import { generateId } from '@auxx/utils/generateId'
import { fileTypeFromBuffer } from 'file-type'
import { IMAGE_EXTENSIONS } from '../files/file-type-constants'
import { assertStorageQuota } from '../files/lifecycle/quota-cleanup'
import {
  createAssetWithVersion,
  createS3StoragePort,
  createStorageManager,
  getAssetDownloadRef,
} from '../files/server'
import { getFileTypeError } from '../workflow-engine/validation'
import type { WebsiteFormField } from './form'

export interface WebsiteFormFile {
  filename: string
  mimeType: string
  content: Buffer
}

export const MAX_FILE_MB = 10

/** Formats a browser would run as a page or script. */
const BLOCKED_EXTENSIONS = new Set(['html', 'htm', 'xhtml', 'shtml', 'svg', 'xml', 'js', 'mjs'])
const IMAGES = new Set<string>(IMAGE_EXTENSIONS)

/** Why this file can't be accepted for the field, or null. Images are checked by content too. */
export async function getWebsiteFileError(
  field: WebsiteFormField,
  file: WebsiteFormFile
): Promise<string | null> {
  const options = field.typeOptions?.file ?? {}
  const extension = file.filename.split('.').pop()?.toLowerCase() ?? ''

  if (BLOCKED_EXTENSIONS.has(extension)) return `File type .${extension} not allowed`
  const typeError = getFileTypeError(options, file.filename)
  if (typeError) return typeError

  const maxMb = Math.min(options.maxFileSize || MAX_FILE_MB, MAX_FILE_MB)
  if (file.content.byteLength === 0) return 'The file is empty'
  if (file.content.byteLength > maxMb * 1024 * 1024) return `Files can be up to ${maxMb} MB`

  if (IMAGES.has(`.${extension}`)) {
    const detected = await fileTypeFromBuffer(file.content)
    if (!detected?.mime.startsWith('image/')) return 'This file is not a valid image'
  }
  return null
}

/** Store a submitted file permanently and return the reference workflow nodes read. */
export async function storeWebsiteFile(
  db: Database,
  organizationId: string,
  file: WebsiteFormFile
) {
  const detected = await fileTypeFromBuffer(file.content)
  const mimeType = detected?.mime ?? 'application/octet-stream'
  const size = file.content.byteLength
  const name = file.filename.replace(/[/\\]/g, '_').slice(-200)

  await assertStorageQuota({ db, organizationId }, size)
  const location = await createStorageManager(organizationId).uploadContent({
    provider: 'S3',
    key: `${organizationId}/website-forms/${generateId('wff')}/${encodeURIComponent(name)}`,
    content: file.content,
    mimeType,
    size,
    visibility: 'PRIVATE',
    organizationId,
  })
  const created = await db.transaction((tx) =>
    createAssetWithVersion(
      tx,
      { db: tx, organizationId },
      { now: () => new Date() },
      {
        kind: 'DOCUMENT',
        purpose: 'PUBLIC_WORKFLOW_INPUT',
        name,
        mimeType,
        size,
        isPrivate: true,
        storageLocationId: location.id,
      }
    )
  )
  if (created.isErr()) throw created.error

  const { asset, version } = created.value
  // Presigned and short-lived, for steps that read the file right away.
  const download = await getAssetDownloadRef(
    { db, organizationId },
    { storage: createS3StoragePort(organizationId) },
    asset.id
  )
  return {
    id: asset.id,
    fileId: asset.id,
    assetId: asset.id,
    versionId: version.id,
    filename: name,
    mimeType,
    size,
    url: download.isOk() && download.value.type === 'url' ? download.value.url : '',
  }
}
