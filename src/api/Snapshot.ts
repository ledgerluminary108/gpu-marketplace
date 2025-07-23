import axios, { type AxiosResponse } from 'axios'

const API_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL
const getAuthToken = () => localStorage.getItem('authToken')

interface Snapshot {
  id: number
  name: string
  description: string
  vm_id: number
  region_id: number
  status: string
  is_image: boolean
  size: number
  has_floating_ip: boolean
  labels: string[]
  created_at: string
  updated_at: string
}

interface CreateSnapshotRequest {
  name: string
  description?: string
}

interface CreateInstanceFromSnapshotRequest {
  snapshotId: string
  instanceName: string
  instanceType: string
  region?: string
}

interface SnapshotResponse {
  message: string
  snapshot: Snapshot
}

interface SnapshotsListResponse {
  status: string
  snapshots: Snapshot[]
  total: number
  message?: string
}

interface InstanceResponse {
  status: string
  instance: {
    id: string
    name: string
    status: string
  }
  message?: string
}

interface DeleteSnapshotResponse {
  status: string
  message: string
}

interface UpdateSnapshotTagsResponse {
  status: string
  message: string
}

/**
 * Fetches all snapshots for the current user
 * @returns Object containing status, snapshots array, and total count
 */
export const getAllSnapshots = async (): Promise<SnapshotsListResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/snapshots`
    const result: AxiosResponse<SnapshotsListResponse> = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Snapshots fetch error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to fetch snapshots'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to fetch snapshots')
    } else {
      throw new Error('Failed to fetch snapshots')
    }
  }
}

/**
 * Fetches a specific snapshot by ID
 * @param snapshotId - The ID of the snapshot to fetch
 * @returns Object containing snapshot details
 */
export const getSnapshotById = async (snapshotId: string): Promise<SnapshotResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/snapshots/${snapshotId}`
    const result: AxiosResponse<SnapshotResponse> = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Snapshot fetch error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to fetch snapshot details'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to fetch snapshot details')
    } else {
      throw new Error('Failed to fetch snapshot details')
    }
  }
}

/**
 * Creates a new snapshot from an instance
 * @param params - Object containing vmId and snapshot name
 * @returns Object containing snapshot creation result
 */
export const createSnapshot = async (params: {
  vmId: string | number
  name: string
  description?: string
}): Promise<SnapshotResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/gpus/snapshot/${params.vmId}`
    const requestData: CreateSnapshotRequest = {
      name: params.name,
      description: params.description || ''
    }

    const result: AxiosResponse<SnapshotResponse> = await axios.post(url, requestData, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Snapshot creation error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to create snapshot'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to create snapshot')
    } else {
      throw new Error('Failed to create snapshot')
    }
  }
}

/**
 * Deletes a snapshot
 * @param snapshotId - The ID of the snapshot to delete
 * @returns Object containing deletion result
 */
export const deleteSnapshot = async (snapshotId: string): Promise<DeleteSnapshotResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/snapshots/${snapshotId}`
    const result: AxiosResponse<DeleteSnapshotResponse> = await axios.delete(url, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Snapshot deletion error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to delete snapshot'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to delete snapshot')
    } else {
      throw new Error('Failed to delete snapshot')
    }
  }
}

/**
 * Creates an instance from a snapshot
 * @param request - Object containing snapshot ID and instance details
 * @returns Object containing instance creation result
 */
export const createInstanceFromSnapshot = async (
  request: CreateInstanceFromSnapshotRequest
): Promise<InstanceResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/snapshots/${request.snapshotId}/create-instance`
    const requestData = {
      instanceName: request.instanceName,
      instanceType: request.instanceType,
      region: request.region
    }

    const result: AxiosResponse<InstanceResponse> = await axios.post(url, requestData, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Instance creation from snapshot error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to create instance from snapshot'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to create instance from snapshot')
    } else {
      throw new Error('Failed to create instance from snapshot')
    }
  }
}

/**
 * Updates snapshot tags
 * @param snapshotId - The ID of the snapshot to update
 * @param tags - Object containing tags to update
 * @returns Object containing update result
 */
export const updateSnapshotTags = async (
  snapshotId: string,
  tags: Record<string, string>
): Promise<UpdateSnapshotTagsResponse> => {
  try {
    const token = getAuthToken()
    if (!token) {
      throw new Error('No access token found')
    }

    const url = `${API_URL}/snapshots/${snapshotId}/tags`
    const result: AxiosResponse<UpdateSnapshotTagsResponse> = await axios.patch(
      url,
      { tags },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    )

    return result.data
  } catch (error: unknown) {
    console.error('Snapshot tags update error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined
      const errorMessage = errorData?.message || 'Failed to update snapshot tags'
      throw new Error(errorMessage)
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to update snapshot tags')
    } else {
      throw new Error('Failed to update snapshot tags')
    }
  }
}

// Export types for use in other files
export type {
  Snapshot,
  CreateSnapshotRequest,
  CreateInstanceFromSnapshotRequest,
  SnapshotResponse,
  SnapshotsListResponse,
  InstanceResponse,
  DeleteSnapshotResponse,
  UpdateSnapshotTagsResponse
}
