import axios, { type AxiosResponse } from 'axios'

// Define interfaces based on the actual API response structure
interface ImageLabel {
  key: string
  value: string
}

interface ImageDetails {
  id: number
  hyperstack_image_id: number
  openstack_id: string
  snapshot_id: number | null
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
}

// Updated to match the actual API response structure
interface ImageResponse {
  images: ImageDetails[]
}

// Interface for individual image operations
interface Image {
  id: number
  hyperstack_image_id: number
  openstack_id: string
  snapshot_id: number | null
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
  status?: 'AVAILABLE' | 'CREATING' | 'DELETING' | 'ERROR'
}

// Interface for delete response
interface DeleteImageResponse {
  status: 'success' | 'error'
  message: string
}

/**
 * Fetches image data from the backend API
 *
 * @returns Promise containing image data
 */
export const getImageAction = async (): Promise<ImageResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/snapshot/image`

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
 * Fetches all user images (custom images created by the user)
 *
 * @returns Promise containing user's custom images
 */
export const getAllImages = async (): Promise<{ images: Image[] }> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/snapshot/image`

    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<{ images: Image[] }> = await axios.get(url, {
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
 * Deletes a custom image
 *
 * @param imageId - The ID of the image to delete
 * @returns Promise containing the delete response
 */
export const deleteImage = async (imageId: string): Promise<DeleteImageResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/images/${imageId}`

    let token: string | null = null
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('authToken')
    }

    const result: AxiosResponse<DeleteImageResponse> = await axios.delete(url, {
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

// Export the Image type for use in other components
export type { Image, ImageLabel, ImageDetails, ImageResponse, DeleteImageResponse }
