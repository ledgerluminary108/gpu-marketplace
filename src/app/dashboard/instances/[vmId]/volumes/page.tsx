'use client'

import { useState, useEffect, useCallback } from 'react'
import { Flex, Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { getGpuAction } from '@/api/GpuProvider'
import { getVolumesByVm, type Volume } from '@/api/VolumeProvider'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import LoadingSpinner from '@/components/loading/LoadingSpinner'
import { Snackbar } from '@/components/snackbar/SnackBar'
import styles from './page.module.css'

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

  // Format date to a more readable format
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-'

    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Format price
  const formatPrice = (price: number | undefined) => {
    if (price === undefined || price === null) return '-'
    return `$${price.toFixed(4)}/hour`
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

  // Get status icon based on status
  const getStatusIcon = (status: string) => {
    switch (status.toUpperCase()) {
      case 'AVAILABLE':
        return <DynamicSvgIcon height={14} className="rounded-none" iconName="check-circle" />
      case 'ATTACHED':
      case 'IN-USE':
        return <DynamicSvgIcon height={14} className="rounded-none" iconName="attach-icon" />
      case 'CREATING':
        return <LoadingSpinner size="small" color="var(--button)" />
      case 'DELETING':
        return <LoadingSpinner size="small" color="#ef4444" />
      case 'ERROR':
        return <DynamicSvgIcon height={14} className="rounded-none" iconName="alert-circle" />
      default:
        return <DynamicSvgIcon height={14} className="rounded-none" iconName="info-icon" />
    }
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
              <div className={styles.emptyDescription}>This instance does not have any volumes attached to it.</div>
            </div>
          ) : (
            <div className={styles.volumesList}>
              {volumes.map((volume) => (
                <div key={volume.id} className={styles.volumeCard}>
                  <div className={styles.volumeHeader}>
                    <div className={styles.volumeName}>
                      <VolumeIcon />
                      {volume.name}
                    </div>
                    <span className={`${styles.statusBadge} ${getStatusColor(volume.status)}`}>
                      {getStatusIcon(volume.status)} {volume.status}
                    </span>
                  </div>

                  <div className={styles.volumeDetails}>
                    <div className={styles.detailsGrid}>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Size</span>
                        <span className={styles.detailValue}>{formatSize(volume.size)}</span>
                      </div>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Type</span>
                        <span className={styles.detailValue}>{volume.type}</span>
                      </div>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Region</span>
                        <span className={styles.detailValue}>{volume.region}</span>
                      </div>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Price</span>
                        <span className={styles.detailValue}>{formatPrice(volume.price)}</span>
                      </div>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Bootable</span>
                        <span className={styles.detailValue}>
                          {volume.bootable ? (
                            <span className={styles.featureEnabled}>Yes</span>
                          ) : (
                            <span className={styles.featureDisabled}>No</span>
                          )}
                        </span>
                      </div>
                      <div className={styles.detailItem}>
                        <span className={styles.detailLabel}>Created</span>
                        <span className={styles.detailValue}>{formatDate(volume.createdAt)}</span>
                      </div>
                    </div>

                    {volume.last_billed_at && (
                      <div className={styles.billingInfo}>
                        <span className={styles.detailLabel}>Last Billed:</span>
                        <span className={styles.detailValue}>{formatDate(volume.last_billed_at)}</span>
                      </div>
                    )}
                  </div>

                  <div className={styles.volumeActions}>
                    {volume.status === 'attached' || volume.status === 'in-use' ? (
                      <Button className={`${styles.actionButton} ${styles.detachButton}`} disabled>
                        <DetachIcon />
                        Detach Volume
                      </Button>
                    ) : (
                      <Button className={`${styles.actionButton} ${styles.attachButton}`} disabled>
                        <AttachIcon />
                        Attach Volume
                      </Button>
                    )}
                    <span className={styles.comingSoon}>Coming Soon</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Flex>
  )
}

export default VolumesPage
