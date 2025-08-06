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
 * Get all images with mockup data
 */
export const getAllImages = async (): Promise<{ images: Image[]; status: string; message: string }> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1000))

  // Mockup data
  const mockImages: Image[] = [
    {
      id: 1,
      name: 'Ubuntu 22.04 LTS',
      description: 'Latest Ubuntu LTS with NVIDIA drivers pre-installed',
      type: 'OS',
      version: '22.04',
      size: 8589934592, // 8GB in bytes
      display_size: '8.00 GB',
      region_name: 'US-West',
      is_public: true,
      created_at: '2024-01-15T10:30:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'os', value: 'ubuntu' },
        { key: 'version', value: '22.04' }
      ]
    },
    {
      id: 2,
      name: 'PyTorch ML Environment',
      description: 'Pre-configured PyTorch environment with CUDA support',
      type: 'ML',
      version: '2.1.0',
      size: 12884901888, // 12GB in bytes
      display_size: '12.00 GB',
      region_name: 'US-East',
      is_public: true,
      created_at: '2024-01-20T14:15:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'framework', value: 'pytorch' },
        { key: 'cuda', value: '12.1' }
      ]
    },
    {
      id: 3,
      name: 'TensorFlow GPU Ready',
      description: 'TensorFlow with GPU acceleration and Jupyter notebooks',
      type: 'ML',
      version: '2.15.0',
      size: 10737418240, // 10GB in bytes
      display_size: '10.00 GB',
      region_name: 'EU-West',
      is_public: true,
      created_at: '2024-01-25T09:45:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'framework', value: 'tensorflow' },
        { key: 'jupyter', value: 'enabled' }
      ]
    },
    {
      id: 4,
      name: 'Custom Mining Setup',
      description: 'Custom cryptocurrency mining environment',
      type: 'CUSTOM',
      version: '1.0',
      size: 6442450944, // 6GB in bytes
      display_size: '6.00 GB',
      region_name: 'US-West',
      is_public: false,
      created_at: '2024-02-01T16:20:00Z',
      status: 'CREATING',
      labels: [
        { key: 'type', value: 'mining' },
        { key: 'private', value: 'true' }
      ]
    },
    {
      id: 5,
      name: 'Docker Container Host',
      description: 'Optimized Docker environment for containerized applications',
      type: 'CONTAINER',
      version: '24.0',
      size: 4294967296, // 4GB in bytes
      display_size: '4.00 GB',
      region_name: 'Asia-Pacific',
      is_public: true,
      created_at: '2024-02-05T11:10:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'docker', value: '24.0' },
        { key: 'kubernetes', value: 'ready' }
      ]
    },
    {
      id: 6,
      name: 'Windows Server 2022',
      description: 'Windows Server 2022 with GPU drivers',
      type: 'OS',
      version: '2022',
      size: 21474836480, // 20GB in bytes
      display_size: '20.00 GB',
      region_name: 'US-East',
      is_public: true,
      created_at: '2024-02-10T13:30:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'os', value: 'windows' },
        { key: 'server', value: '2022' }
      ]
    },
    {
      id: 7,
      name: 'Blender Render Farm',
      description: 'Blender with CUDA rendering optimization',
      type: 'RENDER',
      version: '4.0',
      size: 7516192768, // 7GB in bytes
      display_size: '7.00 GB',
      region_name: 'EU-West',
      is_public: true,
      created_at: '2024-02-12T08:45:00Z',
      status: 'ERROR',
      labels: [
        { key: 'software', value: 'blender' },
        { key: 'render', value: 'cuda' }
      ]
    },
    {
      id: 8,
      name: 'Gaming Development Kit',
      description: 'Unity and Unreal Engine development environment',
      type: 'GAMEDEV',
      version: '2023.3',
      size: 16106127360, // 15GB in bytes
      display_size: '15.00 GB',
      region_name: 'US-West',
      is_public: false,
      created_at: '2024-02-15T15:20:00Z',
      status: 'AVAILABLE',
      labels: [
        { key: 'unity', value: '2023.3' },
        { key: 'unreal', value: '5.3' }
      ]
    }
  ]

  return {
    images: mockImages,
    status: 'success',
    message: 'Images retrieved successfully'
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
