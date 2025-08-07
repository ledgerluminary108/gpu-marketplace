import axios, { AxiosResponse } from 'axios'

// Define interfaces based on the actual API response structure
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
  snapshot: null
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

// Updated to match the actual API response structure
interface ImageResponse {
  data: {
    status: boolean | string
    message: string
    images: RegionImageGroup[]
  }
  status: string
}

// Interface for our flattened image structure
export interface Image {
  id: number
  name: string
  description: string | null
  type: string
  version: string
  size: number
  display_size: string
  region_name: string
  is_public: boolean
  created_at: string
  status: string
  labels: ImageLabel[]
}

/**
 * Fetches image data from the backend API
 *
 * @returns Promise containing image data organized by regions
 */
export const getImageAction = async (): Promise<ImageResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/getimage`

    // Use a safer approach to get token from localStorage
    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<ImageResponse> = await axios.get(url, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    })

    return result.data
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      console.error('API Error:', error.response?.data || error.message)
      throw new Error(`API Error: ${error.response?.status || ''} ${error.message}`)
    } else if (error instanceof Error) {
      console.error('Error:', error.message)
      throw new Error(error.message || 'An unknown error occurred')
    } else {
      console.error('Unexpected error:', error)
      throw new Error('An unexpected error occurred')
    }
  }
}

/**
 * Get all images from the backend API
 */
export const getAllImages = async (): Promise<{ images: Image[]; status: string; message: string }> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/api/gpus/snapshot/image`

    // Use a safer approach to get token from localStorage
    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<{
      images: Array<{
        id: number
        hyperstack_image_id: number
        openstack_id: string
        snapshot_id: number
        user_id: number
        name: string
        version: string
        type: string
        region_id: number
        region_name: string
        org_ids: number[]
        organizations: number[]
        size: string
        display_size: string
        is_public: boolean
        is_deleted: boolean
        labels: ImageLabel[]
        createdAt: string
        updatedAt: string
        deletedAt: string | null
      }>
    }> = await axios.get(url, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    })

    const responseData = result.data

    // Transform the backend data to match our Image interface
    const transformedImages: Image[] = (responseData.images || [])
      .filter((img) => !img.is_deleted) // Filter out deleted images
      .map((img) => ({
        id: img.id,
        name: img.name,
        description: null, // Backend doesn't provide description
        type: img.type,
        version: img.version,
        size: parseInt(img.size, 10), // Convert string to number
        display_size: img.display_size,
        region_name: img.region_name,
        is_public: img.is_public,
        created_at: img.createdAt,
        status: 'AVAILABLE', // Assume available if not deleted
        labels: img.labels || []
      }))

    return {
      images: transformedImages,
      status: 'success',
      message: 'Images retrieved successfully'
    }
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      console.error('API Error:', error.response?.data || error.message)
      throw new Error(`API Error: ${error.response?.status || ''} ${error.message}`)
    } else if (error instanceof Error) {
      console.error('Error:', error.message)
      throw new Error(error.message || 'An unknown error occurred')
    } else {
      console.error('Unexpected error:', error)
      throw new Error('An unexpected error occurred')
    }
  }
}

/**
 * Delete an image
 */
export const deleteImage = async (imageId: string): Promise<{ status: string; message: string }> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1500))

  // Simulate random success/failure for demo
  const success = Math.random() > 0.1 // 90% success rate

  if (success) {
    return {
      status: 'success',
      message: `Image ${imageId} deleted successfully`
    }
  } else {
    throw new Error('Failed to delete image')
  }
}

/**
 * Create instance from image
 */
export const createInstanceFromImage = async (imageId: string): Promise<{ status: string; message: string }> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 2000))

  return {
    status: 'success',
    message: `Instance creation started from image ${imageId}`
  }
}

/**
 * Clone an image
 */
export const cloneImage = async (imageId: string): Promise<{ status: string; message: string }> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1800))

  return {
    status: 'success',
    message: `Image ${imageId} cloned successfully`
  }
}
