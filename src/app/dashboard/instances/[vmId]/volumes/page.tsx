'use client'

import { useState, useEffect, useCallback } from 'react'
import { Flex, Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { getGpuAction } from '@/api/GpuProvider'
import {
  getVolumesByVm,
  attachVolume,
  detachVolume,
  type Volume,
  type AttachVolumeParams,
  type DetachVolumeParams
} from '@/api/VolumeProvider'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import LoadingSpinner from '@/components/loading/LoadingSpinner'
import { Snackbar } from '@/components/snackbar/SnackBar'
import socketService from '@/utils/socket'
import styles from './page.module.css'

// Valid volume status types
type VolumeStatus = 'error' | 'creating' | 'available' | 'attached' | 'in-use' | 'deleting'

// Socket types
interface Socket {
  on: (event: string, callback: (data: VolumeStatusUpdateData) => void) => void
  off: (event: string) => void
  emit: (event: string, data?: string | number) => void
}

// Volume status update data type
interface VolumeStatusUpdateData {
  volume_id: number
  volume_name?: string
  status: string
}

// Icons
const BackIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="left-arrow" />
const VolumeIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="disk" />
const AttachIcon = () => <DynamicSvgIcon height={14} className="rounded-none" iconName="attach-icon" />
const DetachIcon = () => <DynamicSvgIcon height={14} className="rounded-none" iconName="detach-icon" />
const ServerIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="server-icon" />
const OverviewIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="overview-icon" />
const NetworkIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="network-icon" />
const FirewallIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="firewall-icon" />
const RefreshIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="refresh-icon" />

// Define the GPU instance type
interface GpuInstance {
  id: number
  user_id: number
  flavor_name: string
  region: string
  instance_id: number | string
  gpu_name: string
  hyperstack_gpu_name: string
  status: string
  startedAt: string
  is_deleted: boolean
  deleted_at: string | null
  createdAt: string
  updatedAt: string
  public_ip?: string | null
}

// Helper function to normalize status to valid Volume status
const normalizeVolumeStatus = (status: string): VolumeStatus => {
  const normalizedStatus = status.toLowerCase().replace(/[-_]/g, '-')

  switch (normalizedStatus) {
    case 'error':
      return 'error'
    case 'creating':
    case 'build':
    case 'building':
      return 'creating'
    case 'available':
    case 'ready':
      return 'available'
    case 'attached':
    case 'attach':
      return 'attached'
    case 'in-use':
    case 'inuse':
    case 'in_use':
      return 'in-use'
    case 'deleting':
    case 'delete':
      return 'deleting'
    default:
      return 'available' // Default fallback
  }
}

const VolumesPage = () => {
  const router = useRouter()
  const params = useParams()
  const vmId = params?.vmId as string

  const [instance, setInstance] = useState<GpuInstance | null>(null)
  const [volumes, setVolumes] = useState<Volume[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isVolumesLoading, setIsVolumesLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [volumesError, setVolumesError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<{ [key: number]: boolean }>({})
  const [socket, setSocket] = useState<Socket | null>(null)

  // Fetch instance data
  const fetchInstanceData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await getGpuAction()

      if (response && response.status === 'success') {
        // Handle both array and single object responses
        const gpuData = Array.isArray(response.gpu) ? response.gpu : [response.gpu]

        // Find the specific instance by ID
        const foundInstance = gpuData.find(
          (inst) => inst.id.toString() === vmId || inst.instance_id.toString() === vmId
        )

        if (foundInstance) {
          // Process the data to convert BUILD status to CREATING
          const processedInstance = {
            ...foundInstance,
            status: foundInstance.status === 'BUILD' ? 'CREATING' : foundInstance.status
          }

          setInstance(processedInstance)
        } else {
          setError('Instance not found')
        }
      } else {
        setError('Failed to fetch instance details')
      }
    } catch (err) {
      console.error('Error fetching instance details:', err)
      setError('Failed to fetch instance details. Please try again.')
      Snackbar({ message: 'Failed to fetch instance details', type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }, [vmId])

  // Fetch volumes for the instance
  const fetchVolumes = useCallback(async () => {
    if (!instance) return

    try {
      setIsVolumesLoading(true)
      setVolumesError(null)

      const response = await getVolumesByVm(instance.instance_id)

      if (response && response.status === 'success') {
        setVolumes(response.volumes || [])
      } else {
        setVolumesError('Failed to fetch volumes')
      }
    } catch (err) {
      console.error('Error fetching volumes:', err)
      setVolumesError(err instanceof Error ? err.message : 'Failed to fetch volumes')
    } finally {
      setIsVolumesLoading(false)
    }
  }, [instance])

  // Handle attach volume
  const handleAttachVolume = async (volumeId: number) => {
    if (!instance) return

    try {
      setActionLoading((prev) => ({ ...prev, [volumeId]: true }))

      const params: AttachVolumeParams = {
        volume_id: volumeId,
        vm_id: instance.instance_id
      }

      const response = await attachVolume(params)

      if (response.message) {
        Snackbar({ message: response.message, type: 'success' })
        // Refresh volumes list
        fetchVolumes()
      }
    } catch (err) {
      console.error('Error attaching volume:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to attach volume'
      Snackbar({ message: errorMessage, type: 'error' })
    } finally {
      setActionLoading((prev) => ({ ...prev, [volumeId]: false }))
    }
  }

  // Handle detach volume
  const handleDetachVolume = async (volumeId: number) => {
    if (!instance) return

    try {
      setActionLoading((prev) => ({ ...prev, [volumeId]: true }))

      const params: DetachVolumeParams = {
        volume_id: volumeId,
        vm_id: instance.instance_id
      }

      const response = await detachVolume(params)

      if (response.message) {
        Snackbar({ message: response.message, type: 'success' })
        // Refresh volumes list
        fetchVolumes()
      }
    } catch (err) {
      console.error('Error detaching volume:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to detach volume'
      Snackbar({ message: errorMessage, type: 'error' })
    } finally {
      setActionLoading((prev) => ({ ...prev, [volumeId]: false }))
    }
  }

  // Format size
  const formatSize = (size: number) => {
    return `${size} GB`
  }

  // Get status badge color based on status
  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'AVAILABLE':
        return styles.statusActive
      case 'ATTACHED':
      case 'IN-USE':
        return styles.statusAttached
      case 'CREATING':
        return styles.statusPending
      case 'DELETING':
        return styles.statusDeleting
      case 'ERROR':
        return styles.statusError
      default:
        return styles.statusDefault
    }
  }

  // Check if volume can be attached
  const canAttach = (status: string) => {
    return status.toUpperCase() === 'AVAILABLE'
  }

  // Check if volume can be detached
  const canDetach = (status: string) => {
    return status.toUpperCase() === 'ATTACHED' || status.toUpperCase() === 'IN-USE'
  }

  // Refresh volumes
  const handleRefreshVolumes = () => {
    fetchVolumes()
  }

  // Fetch instance data on component mount
  useEffect(() => {
    fetchInstanceData()
  }, [fetchInstanceData])

  // Fetch volumes when instance is loaded
  useEffect(() => {
    if (instance) {
      fetchVolumes()
    }
  }, [instance, fetchVolumes])

  // Initialize socket connection
  useEffect(() => {
    const socketInstance = socketService.initializeSocket()
    setSocket(socketInstance)

    return () => {
      if (socketInstance) {
        socketInstance.off('volume-status-updated')
      }
    }
  }, [])

  // Setup socket listeners for volume updates
  useEffect(() => {
    if (socket && instance) {
      // Listen for volume status updates
      socket.on('volume-status-updated', (data: VolumeStatusUpdateData) => {
        console.log('Volume status updated:', data)

        // Update the specific volume in the list with normalized status
        setVolumes((prevVolumes) =>
          prevVolumes.map((volume) =>
            volume.id === data.volume_id ? { ...volume, status: normalizeVolumeStatus(data.status) } : volume
          )
        )

        // Show notification for status change
        if (data.status) {
          Snackbar({
            message: `Volume ${data.volume_name || data.volume_id} status updated to ${data.status}`,
            type: 'info'
          })
        }
      })

      // Join room for this specific instance to receive volume updates
      socket.emit('join-volume-room', instance.instance_id)

      return () => {
        socket.off('volume-status-updated')
        socket.emit('leave-volume-room', instance.instance_id)
      }
    }
  }, [socket, instance])

  if (isLoading) {
    return (
      <Flex className={styles.bg} direction="column">
        <Flex className={styles.header} p="4">
          <Flex justify="between" width="100%">
            <Flex direction="column">
              <div className={styles.headerTitle}>Instance Volumes</div>
              <div className={styles.subTitle}>Loading instance details...</div>
            </Flex>
            <Button className={styles.backButton} onClick={() => router.push('/dashboard/instances')}>
              <BackIcon />
              Back to Instances
            </Button>
          </Flex>
        </Flex>

        <Flex className={styles.loadingContainer}>
          <div className={styles.loadingSpinner}></div>
          <div className={styles.loadingText}>Loading instance details...</div>
        </Flex>
      </Flex>
    )
  }

  if (error || !instance) {
    return (
      <Flex className={styles.bg} direction="column">
        <Flex className={styles.header} p="4">
          <Flex justify="between" width="100%">
            <Flex direction="column">
              <div className={styles.headerTitle}>Instance Volumes</div>
              <div className={styles.subTitle}>Error loading instance</div>
            </Flex>
            <Button className={styles.backButton} onClick={() => router.push('/dashboard/instances')}>
              <BackIcon />
              Back to Instances
            </Button>
          </Flex>
        </Flex>

        <Flex className={styles.errorContainer}>
          <div className={styles.errorText}>{error || 'Instance not found'}</div>
          <Button className={styles.retryButton} onClick={fetchInstanceData}>
            Retry
          </Button>
        </Flex>
      </Flex>
    )
  }

  return (
    <Flex className={styles.bg} direction="column">
      <Flex className={styles.header} p="4">
        <Flex justify="between" width="100%">
          <Flex direction="column">
            <div className={styles.headerTitle}>Instance Volumes</div>
            <div className={styles.subTitle}>Manage volumes for {instance.gpu_name}</div>
          </Flex>
          <Button className={styles.backButton} onClick={() => router.push('/dashboard/instances')}>
            <BackIcon />
            Back to Instances
          </Button>
        </Flex>
      </Flex>

      <div className={styles.container}>
        <div className={styles.instanceInfo}>
          <div className={styles.instanceHeader}>
            <div className={styles.instanceTitle}>
              <ServerIcon />
              {instance.gpu_name}
              <span className={styles.instanceId}>#{instance.instance_id}</span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className={styles.tabsContainer}>
            <div className={styles.tabsList}>
              <Link href={`/dashboard/instances/${vmId}`} className={styles.tabItem}>
                <OverviewIcon /> Overview
              </Link>
              <Link href={`/dashboard/instances/${vmId}/networking`} className={styles.tabItem}>
                <NetworkIcon /> Networking
              </Link>
              <Link href={`/dashboard/instances/${vmId}/firewall`} className={styles.tabItem}>
                <FirewallIcon /> Firewall
              </Link>
              <Link href={`/dashboard/instances/${vmId}/volumes`} className={`${styles.tabItem} ${styles.activeTab}`}>
                <VolumeIcon /> Volumes
              </Link>
            </div>
          </div>
        </div>

        <div className={styles.volumesSection}>
          <div className={styles.volumesHeader}>
            <div className={styles.sectionTitle}>
              <VolumeIcon />
              Attached Volumes ({volumes.length})
            </div>
            <Button className={styles.refreshButton} onClick={handleRefreshVolumes} disabled={isVolumesLoading}>
              <RefreshIcon />
              {isVolumesLoading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>

          {isVolumesLoading ? (
            <Flex className={styles.volumesLoading}>
              <LoadingSpinner size="medium" />
              <span className={styles.loadingText}>Loading volumes...</span>
            </Flex>
          ) : volumesError ? (
            <Flex className={styles.volumesError}>
              <div className={styles.errorText}>{volumesError}</div>
              <Button className={styles.retryButton} onClick={fetchVolumes}>
                Retry
              </Button>
            </Flex>
          ) : volumes.length === 0 ? (
            <div className={styles.emptyState}>
              <VolumeIcon />
              <div className={styles.emptyTitle}>No volumes attached</div>
              <div className={styles.emptyDescription}>This instance doesn&apos;t have any volumes attached to it.</div>
            </div>
          ) : (
            <div className={styles.tableContainer}>
              <table className={styles.volumesTable}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Size</th>
                    <th>Type</th>
                    <th>Region</th>
                    <th>Bootable</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {volumes.map((volume) => (
                    <tr key={volume.id} className={styles.tableRow}>
                      <td className={styles.nameCell}>
                        <div className={styles.volumeName}>
                          <VolumeIcon />
                          {volume.name}
                        </div>
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${getStatusColor(volume.status)}`}>
                          {volume.status}
                        </span>
                      </td>
                      <td className={styles.sizeCell}>{formatSize(volume.size)}</td>
                      <td className={styles.typeCell}>{volume.type}</td>
                      <td className={styles.regionCell}>{volume.region}</td>
                      <td className={styles.bootableCell}>
                        {volume.bootable ? (
                          <span className={styles.featureEnabled}>Yes</span>
                        ) : (
                          <span className={styles.featureDisabled}>No</span>
                        )}
                      </td>
                      <td className={styles.actionsCell}>
                        {canDetach(volume.status) ? (
                          <Button
                            className={`${styles.actionButton} ${styles.detachButton}`}
                            onClick={() => handleDetachVolume(volume.id)}
                            disabled={actionLoading[volume.id]}
                          >
                            {actionLoading[volume.id] ? <LoadingSpinner size="small" /> : <DetachIcon />}
                            {actionLoading[volume.id] ? 'Detaching...' : 'Detach'}
                          </Button>
                        ) : canAttach(volume.status) ? (
                          <Button
                            className={`${styles.actionButton} ${styles.attachButton}`}
                            onClick={() => handleAttachVolume(volume.id)}
                            disabled={actionLoading[volume.id]}
                          >
                            {actionLoading[volume.id] ? <LoadingSpinner size="small" /> : <AttachIcon />}
                            {actionLoading[volume.id] ? 'Attaching...' : 'Attach'}
                          </Button>
                        ) : (
                          <span className={styles.noAction}>-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Flex>
  )
}

export default VolumesPage
