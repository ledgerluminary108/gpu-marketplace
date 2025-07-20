import axios, { type AxiosResponse } from 'axios'

// Define the volume interface based on your backend response
interface Volume {
  id: number
  user_id: number
  hyperstack_volume_id: number
  name: string
  size: number
  type: string // "Cloud-SSD", "Cloud-HDD", etc.
  region: string
  bootable: boolean
  image_id: number | null
  status: 'creating' | 'available' | 'attached' | 'in-use' | 'deleting' | 'error'
  price?: number
  last_billed_at?: string | null
  deleted_at: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  description?: string
}

// Define the response interface for get volumes
interface GetVolumesResponse {
  status: string
  volumes: Volume[]
  message?: string
}

// Define the response interface for get volumes by VM ID
interface GetVolumesByVmResponse {
  status: string
  volumes: Volume[]
  message?: string
}

// Define interface for create volume parameters - Updated to allow null for image_id
interface CreateVolumeParams {
  name: string
  region: string
  description: string
  volume_type: string
  size: number
  image_id: number | null // Allow null values
}

// Define interface for create volume response
interface CreateVolumeResponse {
  message: string
  volume: Volume
}

// Define interface for volume types response
interface VolumeTypesResponse {
  status: string
  volumeTypes: string[]
}

// Define interface for attach volume parameters
interface AttachVolumeParams {
  volume_id: number
  vm_id: number | string
}

// Define interface for detach volume parameters
interface DetachVolumeParams {
  volume_id: number
  vm_id: number | string
}

// Define interface for attach/detach volume response
interface VolumeActionResponse {
  message: string
  status?: string
}

// Function to get all volumes for the authenticated user
export const getVolumes = async (): Promise<GetVolumesResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<GetVolumesResponse> = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Get volumes error:', error instanceof Error ? error.message : 'Unknown error')

    // Enhanced error handling with more specific error messages
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with an error status
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to fetch volumes'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to access volumes.")
        } else if (statusCode === 404) {
          throw new Error('No volumes found.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        // Request was made but no response received
        throw new Error('No response from server. Please check your connection.')
      } else {
        // Something happened in setting up the request
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to fetch volumes')
    } else {
      throw new Error('Failed to fetch volumes')
    }
  }
}

// Function to get volumes for a specific VM
export const getVolumesByVm = async (vmId: string | number): Promise<GetVolumesByVmResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume/by-vm/${vmId}`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<GetVolumesByVmResponse> = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Get volumes by VM error:', error instanceof Error ? error.message : 'Unknown error')

    // Enhanced error handling with more specific error messages
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with an error status
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to fetch volumes for this instance'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to access volumes for this instance.")
        } else if (statusCode === 404) {
          throw new Error('No volumes found for this instance.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        // Request was made but no response received
        throw new Error('No response from server. Please check your connection.')
      } else {
        // Something happened in setting up the request
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to fetch volumes for this instance')
    } else {
      throw new Error('Failed to fetch volumes for this instance')
    }
  }
}

// Function to get available volume types
export const getVolumeTypes = async (): Promise<VolumeTypesResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume/volume-types`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<VolumeTypesResponse> = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Get volume types error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to fetch volume types'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to access volume types.")
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to fetch volume types')
    } else {
      throw new Error('Failed to fetch volume types')
    }
  }
}

// Function to create a new volume
export const createVolume = async (params: CreateVolumeParams): Promise<CreateVolumeResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<CreateVolumeResponse> = await axios.post(url, params, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Create volume error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to create volume'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to create volumes.")
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to create volume')
    } else {
      throw new Error('Failed to create volume')
    }
  }
}

// Function to delete a volume
export const deleteVolume = async (volumeId: number): Promise<{ message: string }> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<{ message: string }> = await axios.delete(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: {
        volume_id: volumeId
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Delete volume error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to delete volume'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to delete this volume.")
        } else if (statusCode === 404) {
          throw new Error('Volume not found.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to delete volume')
    } else {
      throw new Error('Failed to delete volume')
    }
  }
}

// Function to attach a volume to a VM
export const attachVolume = async (params: AttachVolumeParams): Promise<VolumeActionResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume/attach-volume`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<VolumeActionResponse> = await axios.post(url, params, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Attach volume error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to attach volume'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to attach this volume.")
        } else if (statusCode === 404) {
          throw new Error('Volume or instance not found.')
        } else if (statusCode === 409) {
          throw new Error('Volume is already attached or cannot be attached.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to attach volume')
    } else {
      throw new Error('Failed to attach volume')
    }
  }
}

// Function to detach a volume from a VM
export const detachVolume = async (params: DetachVolumeParams): Promise<VolumeActionResponse> => {
  try {
    const url = `${process.env.NEXT_PUBLIC_BACKEND_API_URL}/gpus/volume/detach-volume`
    const token = localStorage.getItem('authToken')

    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const result: AxiosResponse<VolumeActionResponse> = await axios.post(url, params, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Detach volume error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string }
        const errorMessage = errorData?.message || 'Failed to detach volume'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to detach this volume.")
        } else if (statusCode === 404) {
          throw new Error('Volume or instance not found.')
        } else if (statusCode === 409) {
          throw new Error('Volume is not attached or cannot be detached.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to detach volume')
    } else {
      throw new Error('Failed to detach volume')
    }
  }
}

// Export the interfaces for use in other components
export type {
  Volume,
  GetVolumesResponse,
  GetVolumesByVmResponse,
  CreateVolumeParams,
  CreateVolumeResponse,
  VolumeTypesResponse,
  AttachVolumeParams,
  DetachVolumeParams,
  VolumeActionResponse
}
