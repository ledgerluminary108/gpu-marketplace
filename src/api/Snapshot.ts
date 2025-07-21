interface Snapshot {
  id: string
  name: string
  description?: string
  instanceId: string
  instanceName: string
  size: number
  status: 'creating' | 'available' | 'deleting' | 'error'
  createdAt: string
  region: string
  encrypted: boolean
  tags: Record<string, string>
  progress?: number
}

interface CreateSnapshotRequest {
  instanceId: string
  name: string
  description?: string
  tags?: Record<string, string>
}

interface CreateInstanceFromSnapshotRequest {
  snapshotId: string
  instanceName: string
  instanceType: string
  region?: string
}

interface SnapshotResponse {
  success: boolean
  snapshot: Snapshot
  message?: string
}

interface SnapshotsListResponse {
  success: boolean
  snapshots: Snapshot[]
  total: number
  message?: string
}

interface InstanceResponse {
  success: boolean
  instance: {
    id: string
    name: string
    status: string
  }
  message?: string
}

class SnapshotAPI {
  private baseURL: string
  private authToken: string | null

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api'
    this.authToken = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json'
    }

    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`
    }

    return headers
  }

  async getAllSnapshots(): Promise<SnapshotsListResponse> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots`, {
        method: 'GET',
        headers: this.getHeaders()
      })

      const data: SnapshotsListResponse = await response.json()
      return data
    } catch (error) {
      console.error('Error fetching snapshots:', error)
      throw new Error('Failed to fetch snapshots')
    }
  }

  async getSnapshotById(snapshotId: string): Promise<SnapshotResponse> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots/${snapshotId}`, {
        method: 'GET',
        headers: this.getHeaders()
      })

      const data: SnapshotResponse = await response.json()
      return data
    } catch (error) {
      console.error('Error fetching snapshot:', error)
      throw new Error('Failed to fetch snapshot details')
    }
  }

  async createSnapshot(request: CreateSnapshotRequest): Promise<SnapshotResponse> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(request)
      })

      const data: SnapshotResponse = await response.json()
      return data
    } catch (error) {
      console.error('Error creating snapshot:', error)
      throw new Error('Failed to create snapshot')
    }
  }

  async deleteSnapshot(snapshotId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots/${snapshotId}`, {
        method: 'DELETE',
        headers: this.getHeaders()
      })

      const data: { success: boolean; message?: string } = await response.json()
      return data
    } catch (error) {
      console.error('Error deleting snapshot:', error)
      throw new Error('Failed to delete snapshot')
    }
  }

  async createInstanceFromSnapshot(request: CreateInstanceFromSnapshotRequest): Promise<InstanceResponse> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots/${request.snapshotId}/create-instance`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          instanceName: request.instanceName,
          instanceType: request.instanceType,
          region: request.region
        })
      })

      const data: InstanceResponse = await response.json()
      return data
    } catch (error) {
      console.error('Error creating instance from snapshot:', error)
      throw new Error('Failed to create instance from snapshot')
    }
  }

  async updateSnapshotTags(
    snapshotId: string,
    tags: Record<string, string>
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await fetch(`${this.baseURL}/snapshots/${snapshotId}/tags`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ tags })
      })

      const data: { success: boolean; message?: string } = await response.json()
      return data
    } catch (error) {
      console.error('Error updating snapshot tags:', error)
      throw new Error('Failed to update snapshot tags')
    }
  }
}

const snapshotAPI = new SnapshotAPI()

export default snapshotAPI
export type {
  Snapshot,
  CreateSnapshotRequest,
  CreateInstanceFromSnapshotRequest,
  SnapshotResponse,
  SnapshotsListResponse,
  InstanceResponse
}
