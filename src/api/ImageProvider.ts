import axios, { type AxiosResponse, type AxiosError } from 'axios'

// Incoming API payload types
interface ProviderMetadata {
  logo: string | null
  green_status: 'GREEN' | 'NOT_GREEN' | string
}

interface ApiImage {
  id: number
  hyperstack_image_id: number
  hyperstack_image_name: string
  name: string
  type: string
  version: string
  region_name: string
  size_bytes: string | number
  display_size: string
  description: string | null | ''
  is_public: boolean
  labels: Array<{ id: number; label: string }>
  hyperstack_snapshot_id: number | null
  user_id: number | null
  source: string
  is_deleted: boolean
  hs_created_at: string | null
  last_synced_at: string | null
  provider_metadata?: ProviderMetadata
  createdAt?: string
  updatedAt?: string
  deletedAt?: string | null
}

interface FlatImageResponse {
  status: string // "success" | "error"
  images: ApiImage[]
}

// Outgoing, normalized types expected by the UI
interface ImageLabel {
  key: string
  value: string
}

interface ImageDetails {
  id: number
  name: string
  region_name: string
  type: string
  version: string
  size: number
  display_size: string
  description: string | null
  snapshot: number | null
  is_public: boolean
  created_at: string
  labels: ImageLabel[]
}

interface RegionImageGroup {
  region_name: string
  green_status: 'GREEN' | 'NOT_GREEN'
  type: string
  logo: string | null
  images: ImageDetails[]
}

interface ImageResponse {
  data: {
    status: boolean | string
    message?: string
    images: RegionImageGroup[]
  }
  status: string
}

// Create Image from Snapshot API response
export interface CreateImageFromSnapshotApiResponse {
  status: string // "success" | "error"
  message?: string
  image?: ApiImage
}

/**
 * Transforms the flat image list into region-grouped images
 */
function groupImagesByRegion(images: ApiImage[]): RegionImageGroup[] {
  const byRegion = new Map<string, ApiImage[]>()

  for (const img of images) {
    const key = img.region_name || 'UNKNOWN'
    if (!byRegion.has(key)) byRegion.set(key, [])
    byRegion.get(key)!.push(img)
  }

  const groups: RegionImageGroup[] = []
  for (const [region, imgs] of byRegion.entries()) {
    const firstMeta = imgs.find((i) => i.provider_metadata)?.provider_metadata
    const green = (firstMeta?.green_status === 'GREEN' ? 'GREEN' : 'NOT_GREEN') as 'GREEN' | 'NOT_GREEN'
    const logo = firstMeta?.logo ?? null

    const normalized: ImageDetails[] = imgs.map((i) => ({
      id: i.id,
      name: i.name,
      region_name: i.region_name,
      type: i.type,
      version: i.version,
      // parse bytes; fallback to 0 if parse fails
      size: typeof i.size_bytes === 'number' ? i.size_bytes : Number.parseInt(i.size_bytes || '0', 10) || 0,
      display_size: i.display_size,
      description: i.description === '' ? null : (i.description ?? null),
      snapshot: i.hyperstack_snapshot_id ?? null,
      is_public: !!i.is_public,
      created_at: i.hs_created_at ?? '',
      // Convert {id,label} to {key,value} to match previous interface
      labels: Array.isArray(i.labels) ? i.labels.map((l) => ({ key: String(l.id), value: l.label })) : []
    }))

    groups.push({
      region_name: region,
      green_status: green,
      // Group-level "type" is not used by the UI; keep a stable value
      type: 'mixed',
      logo,
      images: normalized
    })
  }

  // Sort regions to keep UI deterministic (optional)
  groups.sort((a, b) => a.region_name.localeCompare(b.region_name))

  return groups
}

/**
 * Fetches image data from the new backend API and normalizes it.
 * Note: This now returns only images of type "snapshot" (case-insensitive),
 * as requested for the Images page.
 */
export const getImageAction = async (): Promise<ImageResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/image`

    // Optional token from localStorage if available
    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<FlatImageResponse> = await axios.get(url, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })

    const apiData = result.data

    const grouped = groupImagesByRegion(apiData.images || [])

    return {
      data: {
        status: apiData.status === 'success',
        message: apiData.status,
        images: grouped
      },
      status: apiData.status
    }
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      const e = error as AxiosError<FlatImageResponse>
      const respData = e.response?.data
      const statusCode = e.response?.status ?? ''
      // Log safely without accessing unknown/any properties
      console.error('API Error:', respData ?? e.message)
      throw new Error(`API Error: ${statusCode} ${e.message}`)
    }
    if (error instanceof Error) {
      console.error('Error:', error.message)
      throw new Error(error.message || 'An unknown error occurred')
    }
    console.error('Unexpected error:', error)
    throw new Error('An unexpected error occurred')
  }
}

/**
 * Creates an image from a snapshot.
 * POST /api/gpus/:snapshot_id/image
 */
export const createImageFromSnapshot = async (
  snapshotId: string | number,
  name: string
): Promise<CreateImageFromSnapshotApiResponse> => {
  try {
    const base = process.env.NEXT_PUBLIC_BACKEND_API_URL
    if (!base) {
      throw new Error('Backend URL is not configured. Please set NEXT_PUBLIC_BACKEND_API_URL.')
    }

    const url = `${base}/gpus/${encodeURIComponent(String(snapshotId))}/image`

    // Optional token from localStorage if available
    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<CreateImageFromSnapshotApiResponse> = await axios.post(
      url,
      { name },
      {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      }
    )

    return result.data
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      const e = error as AxiosError<CreateImageFromSnapshotApiResponse>
      const data = e.response?.data as Partial<CreateImageFromSnapshotApiResponse> | undefined
      const msg = data?.message ?? e.message ?? 'Failed to create image'
      console.error('API Error:', data ?? e.message)
      throw new Error(msg)
    }
    if (error instanceof Error) {
      console.error('Error:', error.message)
      throw new Error(error.message || 'Failed to create image')
    }
    console.error('Unexpected error:', error)
    throw new Error('Failed to create image')
  }
}

/**
 * Deletes an image by ID.
 * DELETE /api/gpus/image/:image_id
 */
export const deleteImage = async (imageId: string | number): Promise<{ status: string; message: string }> => {
  try {
    const base = process.env.NEXT_PUBLIC_BACKEND_API_URL
    if (!base) {
      throw new Error('Backend URL is not configured. Please set NEXT_PUBLIC_BACKEND_API_URL.')
    }

    const url = `${base}/gpus/image/${encodeURIComponent(String(imageId))}`

    // Optional token from localStorage if available
    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<{ status: string; message: string }> = await axios.delete(url, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })

    return result.data
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      const e = error as AxiosError<{ status: string; message: string }>
      const data = e.response?.data
      const msg = data?.message ?? e.message ?? 'Failed to delete image'
      console.error('API Error:', data ?? e.message)
      throw new Error(msg)
    }
    if (error instanceof Error) {
      console.error('Error:', error.message)
      throw new Error(error.message || 'Failed to delete image')
    }
    console.error('Unexpected error:', error)
    throw new Error('Failed to delete image')
  }
}
