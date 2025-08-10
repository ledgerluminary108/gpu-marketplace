'use client'

import { useState, useEffect, useCallback } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Cross2Icon } from '@radix-ui/react-icons'
import * as Tabs from '@radix-ui/react-tabs'
import { Theme } from '@radix-ui/themes'
import { getImageAction } from '@/api/ImageProvider'
import { getPriceBook } from '@/api/PriceBook'
import { getRegionAction } from '@/api/RegionProvider'
import { getUserData } from '@/api/User'
import {
  getVolumes,
  createVolume,
  getVolumeTypes,
  deleteVolume,
  type Volume,
  type CreateVolumeParams
} from '@/api/VolumeProvider'
import { Card } from '@/components/card/Card'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import { FormSelect, type SelectItem } from '@/components/select/FormSelect'
import { Snackbar } from '@/components/snackbar/SnackBar'
import { useUser } from '@/context/UserContext'
import { initializeSocket, joinUserRoom } from '@/utils/socket'
import styles from './page.module.css'

// Region interface to match the SSH key modal
interface Region {
  id: number | string
  name: string
  country?: string | null
  description?: string | null
  green_status?: string
}

// Image interface from ImageProvider - using unknown for labels to avoid conflicts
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
  labels: unknown[]
}

// Price book interface
interface PriceItem {
  id: number
  name: string
  value: string
  original_value: string
  discount_applied: boolean
  start_time: string | null
  end_time: string | null
}

// Volume status update interface for socket
interface VolumeStatusUpdate {
  volume_id: number
  hyperstack_volume_id: number
  status: string
}

// Icons
const GreenIcon = () => <span className="inline-block w-3 h-3 rounded-full bg-green-500 mr-1" title="Green Energy" />

export default function VolumesPage() {
  const { user, isLoading: userLoading } = useUser()
  const [volumes, setVolumes] = useState<Volume[]>([])
  const [volumeTypes, setVolumeTypes] = useState<string[]>([])
  const [volumeTypeItems, setVolumeTypeItems] = useState<SelectItem[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [regionItems, setRegionItems] = useState<SelectItem[]>([])
  const [allImages, setAllImages] = useState<ImageDetails[]>([])
  const [filteredImages, setFilteredImages] = useState<ImageDetails[]>([])
  const [imageItems, setImageItems] = useState<SelectItem[]>([])
  const [priceBook, setPriceBook] = useState<PriceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTab, setSelectedTab] = useState('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [volumeToDelete, setVolumeToDelete] = useState<Volume | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [isLoadingRegions, setIsLoadingRegions] = useState(false)
  const [isLoadingImages, setIsLoadingImages] = useState(false)
  const [isLoadingPrices, setIsLoadingPrices] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [userId, setUserId] = useState<number | null>(null)

  // Create volume form state
  const [createForm, setCreateForm] = useState<CreateVolumeParams>({
    name: '',
    region: '',
    description: '',
    volume_type: 'Cloud-SSD',
    size: 100,
    image_id: null
  })

  // Fetch user data to get the user ID for socket connection
  const fetchUserData = useCallback(async () => {
    try {
      const response = await getUserData()
      if (response && response.user && response.user.id) {
        setUserId(response.user.id)
        return response.user.id
      }
    } catch (error) {
      console.error('Error fetching user data:', error)
    }
    return null
  }, [])

  // Setup socket connection and join user room
  const setupSocket = useCallback(async () => {
    try {
      // Get user ID if not already set
      const currentUserId = userId || (await fetchUserData())
      if (!currentUserId) return undefined

      // Initialize socket and join user room
      const socket = initializeSocket()
      joinUserRoom(currentUserId)

      // Listen for volume status updates
      socket.on('volumeStatusUpdate', (rawData: unknown) => {
        // Type guard function to validate the data structure
        const isValidStatusUpdate = (data: unknown): data is VolumeStatusUpdate => {
          return (
            typeof data === 'object' &&
            data !== null &&
            'volume_id' in data &&
            'hyperstack_volume_id' in data &&
            'status' in data &&
            typeof (data as VolumeStatusUpdate).status === 'string'
          )
        }

        // Validate the data before processing
        if (!isValidStatusUpdate(rawData)) {
          console.error('Invalid volume status update data:', rawData)
          return
        }

        // Now TypeScript knows data is a VolumeStatusUpdate
        const data: VolumeStatusUpdate = rawData

        // Update the specific volume in the state without refetching everything
        setVolumes((prevVolumes) => {
          return prevVolumes.map((volume) => {
            if (volume.id === data.volume_id || volume.hyperstack_volume_id === data.hyperstack_volume_id) {
              // Create updated volume with new status
              const updatedVolume: Volume = {
                ...volume,
                status: data.status as Volume['status']
              }

              return updatedVolume
            }
            return volume
          })
        })

        // Only show notifications for critical status changes
        if (data.status === 'error') {
          Snackbar({ message: 'Volume encountered an error', type: 'error' })
        }
      })

      // Return a cleanup function
      return () => {
        socket.off('volumeStatusUpdate')
      }
    } catch (error) {
      console.error('Error setting up socket:', error)
      return undefined
    }
  }, [userId, fetchUserData])

  // Fetch price book from backend
  const fetchPriceBook = async () => {
    try {
      setIsLoadingPrices(true)
      const response = await getPriceBook()
      if (response.data && Array.isArray(response.data)) {
        setPriceBook(response.data)
      } else {
        console.error('Unexpected price book response format:', response)
        Snackbar({ message: 'Failed to load pricing information', type: 'error' })
      }
    } catch (error) {
      console.error('Failed to fetch price book:', error)
      Snackbar({ message: 'Failed to load pricing information', type: 'error' })
      // Set fallback pricing
      setPriceBook([
        {
          id: 14,
          name: 'Cloud-SSD',
          value: '0.000047945',
          original_value: '0.000096774',
          discount_applied: true,
          start_time: '2025-04-24T00:00:00',
          end_time: '2035-12-24T23:59:59'
        }
      ])
    } finally {
      setIsLoadingPrices(false)
    }
  }

  // Fetch regions from backend (similar to SSH key modal)
  const fetchRegions = async () => {
    try {
      setIsLoadingRegions(true)
      const response = await getRegionAction()
      if (response.data && response.data.regions) {
        setRegions(response.data.regions)
      } else {
        console.error('Unexpected region response format:', response)
        Snackbar({ message: 'Failed to parse regions data', type: 'error' })
      }
    } catch (error) {
      console.error('Failed to fetch regions:', error)
      Snackbar({ message: 'Failed to fetch regions', type: 'error' })
    } finally {
      setIsLoadingRegions(false)
    }
  }

  // Fetch images from backend
  const fetchImages = async () => {
    try {
      setIsLoadingImages(true)
      const response = await getImageAction()
      if (response.data && response.data.images) {
        // Flatten images from all regions
        const allImagesData: ImageDetails[] = []
        response.data.images.forEach((regionGroup) => {
          // Map the API response to our ImageDetails interface
          const mappedImages: ImageDetails[] = regionGroup.images.map((image) => ({
            id: image.id,
            name: image.name,
            region_name: image.region_name,
            type: image.type,
            version: image.version,
            size: image.size,
            display_size: image.display_size,
            description: image.description,
            snapshot: image.snapshot,
            is_public: image.is_public,
            created_at: image.created_at,
            labels: image.labels || []
          }))
          allImagesData.push(...mappedImages)
        })

        // Remove duplicates based on image id and region combination
        const uniqueImages = allImagesData.filter(
          (image, index, self) =>
            index === self.findIndex((img) => img.id === image.id && img.region_name === image.region_name)
        )

        setAllImages(uniqueImages)

        // Keep image_id as null by default - user can choose
      } else {
        console.error('Unexpected image response format:', response)
        Snackbar({ message: 'Failed to parse images data', type: 'error' })
      }
    } catch (error) {
      console.error('Failed to fetch images:', error)
      Snackbar({ message: 'Failed to fetch images', type: 'error' })
      // Fallback to default images if API fails
      const fallbackImages: ImageDetails[] = [
        {
          id: 225,
          name: 'Ubuntu 20.04 LTS',
          region_name: '',
          type: 'ubuntu',
          version: '20.04',
          size: 0,
          display_size: '',
          description: null,
          snapshot: null,
          is_public: true,
          created_at: '',
          labels: []
        },
        {
          id: 226,
          name: 'Ubuntu 22.04 LTS',
          region_name: '',
          type: 'ubuntu',
          version: '22.04',
          size: 0,
          display_size: '',
          description: null,
          snapshot: null,
          is_public: true,
          created_at: '',
          labels: []
        },
        {
          id: 227,
          name: 'CentOS 7',
          region_name: '',
          type: 'centos',
          version: '7',
          size: 0,
          display_size: '',
          description: null,
          snapshot: null,
          is_public: true,
          created_at: '',
          labels: []
        },
        {
          id: 228,
          name: 'Windows Server 2019',
          region_name: '',
          type: 'windows',
          version: '2019',
          size: 0,
          display_size: '',
          description: null,
          snapshot: null,
          is_public: true,
          created_at: '',
          labels: []
        }
      ]
      setAllImages(fallbackImages)
      // Don't set a default image - keep it as null
    } finally {
      setIsLoadingImages(false)
    }
  }

  // Fetch volume types from backend
  const fetchVolumeTypes = async () => {
    try {
      const response = await getVolumeTypes()
      if (response.status === 'success' && response.volumeTypes) {
        setVolumeTypes(response.volumeTypes)
        // Set the first volume type as default if available
        if (response.volumeTypes.length > 0) {
          setCreateForm((prev) => ({ ...prev, volume_type: response.volumeTypes[0] }))
        }
      }
    } catch (err) {
      console.error('Error fetching volume types:', err)
      // Fallback to default volume types if API fails
      setVolumeTypes(['Cloud-SSD', 'Cloud-HDD'])
    }
  }

  // Fetch volumes from backend
  const fetchVolumes = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await getVolumes()

      if (response.status === 'success' && response.volumes) {
        setVolumes(response.volumes)
      } else {
        setVolumes([])
        if (response.message) {
          setError(response.message)
        }
      }
    } catch (err) {
      console.error('Error fetching volumes:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch volumes')
      setVolumes([])
    } finally {
      setLoading(false)
    }
  }

  // Initial setup
  useEffect(() => {
    fetchVolumes()
    fetchVolumeTypes()
    fetchRegions()
    fetchImages()
    fetchPriceBook()

    // Set up socket connection
    let cleanupFn: (() => void) | undefined

    setupSocket().then((cleanup) => {
      cleanupFn = cleanup
    })

    // Clean up the socket listeners when the component unmounts
    return () => {
      if (cleanupFn) {
        cleanupFn()
      }
    }
  }, [setupSocket])

  // Convert regions to SelectItem format for FormSelect (similar to SSH key modal)
  useEffect(() => {
    if (regions.length > 0) {
      const items: SelectItem[] = regions.map((region) => {
        const isGreen = isGreenEnergy(region)
        return {
          label: `${region.name}${isGreen ? ' (Green Energy)' : ''}`,
          name: region.name,
          image: isGreen ? <GreenIcon /> : undefined
        }
      })
      setRegionItems(items)
    }
  }, [regions])

  // Convert volume types to SelectItem format for FormSelect
  useEffect(() => {
    if (volumeTypes.length > 0) {
      const items: SelectItem[] = volumeTypes.map((type) => ({
        label: type,
        name: type
      }))
      setVolumeTypeItems(items)
    }
  }, [volumeTypes])

  // Filter images based on selected region
  useEffect(() => {
    if (allImages.length > 0 && createForm.region) {
      const regionFilteredImages = allImages.filter(
        (image) => image.region_name === createForm.region || image.region_name === ''
      )
      setFilteredImages(regionFilteredImages)

      // Update image_id if current selection is not available in the filtered region
      if (createForm.image_id !== null) {
        const currentImageAvailable = regionFilteredImages.some((image) => image.id === createForm.image_id)

        if (!currentImageAvailable) {
          setCreateForm((prev) => ({ ...prev, image_id: null }))
        }
      }
    } else {
      setFilteredImages(allImages)
    }
  }, [allImages, createForm.region, createForm.image_id])

  // Convert filtered images to SelectItem format for FormSelect
  useEffect(() => {
    const items: SelectItem[] = [
      {
        label: 'None',
        name: 'none'
      }
    ]

    if (filteredImages.length > 0) {
      const imageOptions = filteredImages.map((image) => ({
        label: `${image.name}${image.version ? ` ${image.version}` : ''}`,
        name: image.id.toString()
      }))
      items.push(...imageOptions)
    }

    setImageItems(items)
  }, [filteredImages])

  // Set default region when regions are loaded (similar to SSH key modal)
  useEffect(() => {
    if (regionItems.length > 0 && !createForm.region) {
      setCreateForm((prev) => ({
        ...prev,
        region: String(regionItems[0].name)
      }))
    }
  }, [regionItems, createForm.region])

  // Add this useEffect to ensure proper z-index for dropdown content (from SSH key modal)
  useEffect(() => {
    const style = document.createElement('style')
    style.innerHTML = `
    [data-radix-popper-content-wrapper] {
      z-index: 9999 !important;
    }
  `
    document.head.appendChild(style)

    return () => {
      document.head.removeChild(style)
    }
  }, [])

  // Calculate pricing based on volume configuration - only show original_value
  const calculateVolumePricing = () => {
    if (!priceBook.length || !createForm.size || !createForm.volume_type) {
      return {
        hourly: 0,
        monthly: 0
      }
    }

    // Find exact match for volume type in price book
    const volumeTypePrice = priceBook.find((item) => item.name === createForm.volume_type)

    if (!volumeTypePrice) {
      // Fallback pricing if not found in price book
      const fallbackRate = createForm.volume_type.toLowerCase().includes('ssd') ? 0.000096774 : 0.000048
      const hourly = createForm.size * fallbackRate
      const monthly = hourly * 24 * 30

      return {
        hourly: Number(hourly.toFixed(6)),
        monthly: Number(monthly.toFixed(2))
      }
    }

    // Use original_value for pricing display
    const originalHourlyRate = Number.parseFloat(volumeTypePrice.original_value)

    // Calculate costs based on volume size using original pricing
    const hourly = createForm.size * originalHourlyRate
    const monthly = hourly * 24 * 30

    return {
      hourly: Number(hourly.toFixed(6)),
      monthly: Number(monthly.toFixed(2))
    }
  }

  const pricing = calculateVolumePricing()

  const filteredVolumes = volumes.filter((volume) => {
    const matchesSearch =
      volume.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      volume.id.toString().toLowerCase().includes(searchTerm.toLowerCase()) ||
      volume.hyperstack_volume_id.toString().toLowerCase().includes(searchTerm.toLowerCase())

    if (selectedTab === 'all') return matchesSearch
    if (selectedTab === 'attached') return matchesSearch && (volume.status === 'attached' || volume.status === 'in-use')
    if (selectedTab === 'available') return matchesSearch && volume.status === 'available'

    return matchesSearch
  })

  const getStatusBadge = (status: Volume['status']) => {
    const statusConfig = {
      available: { className: styles.statusAvailable, text: 'Available' },
      attached: { className: styles.statusAttached, text: 'Attached' },
      'in-use': { className: styles.statusAttached, text: 'In Use' },
      creating: { className: styles.statusCreating, text: 'Creating' },
      deleting: { className: styles.statusCreating, text: 'Deleting' },
      error: { className: styles.statusError, text: 'Error' }
    }

    const config = statusConfig[status] || { className: styles.statusError, text: status }

    return (
      <span className={`${styles.statusBadge} ${config.className}`}>
        {(status === 'creating' || status === 'deleting') && <span className={styles.statusSpinner}></span>}
        {config.text}
      </span>
    )
  }

  const handleDeleteVolume = (volume: Volume) => {
    setVolumeToDelete(volume)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!volumeToDelete) return

    try {
      setIsDeleting(true)
      setError(null)

      // Call the delete API
      const response = await deleteVolume(volumeToDelete.id)

      // Remove the volume from the list immediately
      setVolumes(volumes.filter((v) => v.id !== volumeToDelete.id))

      // Show success message
      Snackbar({ message: response.message || 'Volume deleted successfully' })

      // Close dialog and reset state
      setDeleteDialogOpen(false)
      setVolumeToDelete(null)
    } catch (err) {
      console.error('Error deleting volume:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete volume'
      setError(errorMessage)
      Snackbar({ message: errorMessage, type: 'error' })
    } finally {
      setIsDeleting(false)
    }
  }

  const handleCreateVolume = async () => {
    try {
      setIsCreating(true)
      setError(null)

      // Validate form
      if (!createForm.name.trim()) {
        throw new Error('Volume name is required')
      }
      if (createForm.size < 1 || createForm.size > 10000) {
        throw new Error('Volume size must be between 1 and 10000 GB')
      }

      // Check if user has sufficient balance
      if (user?.balance !== undefined && user.balance < pricing.monthly) {
        throw new Error(
          `Insufficient balance. Required: $${pricing.monthly.toFixed(2)}, Available: $${user.balance.toFixed(2)}`
        )
      }

      const response = await createVolume(createForm)

      if (response.volume) {
        // Add the new volume to the list with 'creating' status
        const newVolume = { ...response.volume, status: 'creating' as Volume['status'] }
        setVolumes([newVolume, ...volumes])
        Snackbar({ message: 'Volume creation initiated' })
        setCreateDialogOpen(false)
        // Reset form
        setCreateForm({
          name: '',
          region: regionItems.length > 0 ? String(regionItems[0].name) : '',
          description: '',
          volume_type: volumeTypes.length > 0 ? volumeTypes[0] : 'Cloud-SSD',
          size: 100,
          image_id: null
        })
      }
    } catch (err) {
      console.error('Error creating volume:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to create volume'
      setError(errorMessage)
      Snackbar({ message: errorMessage, type: 'error' })
    } finally {
      setIsCreating(false)
    }
  }

  const handleRefresh = () => {
    fetchVolumes()
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatSize = (sizeGB: number) => {
    if (sizeGB >= 1000) {
      return `${(sizeGB / 1000).toFixed(1)} TB`
    }
    return `${sizeGB} GB`
  }

  // Helper function to get display type
  const getDisplayType = (type: string) => {
    if (type.includes('SSD')) return 'SSD'
    if (type.includes('HDD')) return 'HDD'
    return type
  }

  // Helper function to format balance
  const formatBalance = (balance: number | undefined) => {
    if (balance === undefined || balance === null) return '$0.00'
    return `$${balance.toFixed(2)}`
  }

  // Helper function to check if region has green energy (from SSH key modal)
  const isGreenEnergy = (region?: Region): boolean => {
    return !!region && region.green_status === 'GREEN'
  }

  // Handle form data changes - Updated to accept null values
  const handleFormDataChange = (field: string, value: string | number | null) => {
    setCreateForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleRegionChange = (value: string) => {
    setCreateForm((prev) => ({ ...prev, region: value }))
  }

  const handleVolumeTypeChange = (value: string) => {
    handleFormDataChange('volume_type', value)
  }

  const handleImageChange = (value: string) => {
    if (value === 'none') {
      handleFormDataChange('image_id', null)
    } else {
      handleFormDataChange('image_id', Number.parseInt(value))
    }
  }

  const totalVolumes = volumes.length
  const totalStorage = volumes.reduce((sum, vol) => sum + vol.size, 0)
  const attachedCount = volumes.filter((v) => v.status === 'attached' || v.status === 'in-use').length
  const availableCount = volumes.filter((v) => v.status === 'available').length

  if (loading) {
    return (
      <div className={styles.bg}>
        <div className={styles.loadingContainer}>
          <div className={styles.loadingSpinner}></div>
          <div className={styles.loadingText}>Loading volumes...</div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.bg}>
      {/* Header - Consistent with other pages */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.headerLeft}>
            <h1 className={styles.headerTitle}>Volumes</h1>
            <p className={styles.subTitle}>Manage your storage volumes</p>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.balanceContainer}>
              <DynamicSvgIcon iconName="wallet-icon" width={16} height={16} />
              <span className={styles.balanceAmount}>{userLoading ? 'Loading...' : formatBalance(user?.balance)}</span>
            </div>
            <button className={styles.refreshButton} onClick={handleRefresh} disabled={loading}>
              <DynamicSvgIcon iconName="refresh-icon" width={16} height={16} />
              <span>Refresh</span>
            </button>
            <button className={styles.createButton} onClick={() => setCreateDialogOpen(true)}>
              <DynamicSvgIcon iconName="pluscircle-icon" width={16} height={16} />
              <span>Create Volume</span>
            </button>
          </div>
        </div>
      </div>

      <div className={styles.mainContent}>
        {/* Error Message */}
        {error && (
          <div className={styles.errorAlert}>
            <div className={styles.errorAlertContent}>
              <DynamicSvgIcon iconName="alert-circle" width={16} height={16} />
              <span className={styles.errorAlertText}>{error}</span>
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        <div className={styles.statsGrid}>
          <Card className={styles.statCard}>
            <div className={styles.statCardContent}>
              <div className={styles.statCardLeft}>
                <p className={styles.statCardLabel}>Total Volumes</p>
                <p className={styles.statCardValue}>{totalVolumes}</p>
              </div>
              <DynamicSvgIcon iconName="disk" width={24} height={24} className="text-blue-500" />
            </div>
          </Card>

          <Card className={styles.statCard}>
            <div className={styles.statCardContent}>
              <div className={styles.statCardLeft}>
                <p className={styles.statCardLabel}>Total Storage</p>
                <p className={styles.statCardValue}>{formatSize(totalStorage)}</p>
              </div>
              <DynamicSvgIcon iconName="server-icon" width={24} height={24} className="text-green-500" />
            </div>
          </Card>

          <Card className={styles.statCard}>
            <div className={styles.statCardContent}>
              <div className={styles.statCardLeft}>
                <p className={styles.statCardLabel}>Attached</p>
                <p className={styles.statCardValue}>{attachedCount}</p>
              </div>
              <DynamicSvgIcon iconName="attach-icon" width={24} height={24} className="text-blue-500" />
            </div>
          </Card>

          <Card className={styles.statCard}>
            <div className={styles.statCardContent}>
              <div className={styles.statCardLeft}>
                <p className={styles.statCardLabel}>Available</p>
                <p className={styles.statCardValue}>{availableCount}</p>
              </div>
              <DynamicSvgIcon iconName="check-circle" width={24} height={24} className="text-green-500" />
            </div>
          </Card>
        </div>

        {/* Controls Section */}
        <div className={styles.controlsSection}>
          <Tabs.Root value={selectedTab} onValueChange={setSelectedTab} className={styles.tabsWrapper}>
            <Tabs.List className={styles.tabList}>
              <Tabs.Trigger value="all" className={styles.tabListItem}>
                <DynamicSvgIcon iconName="show-all" width={16} height={16} />
                <span>All Volumes</span>
              </Tabs.Trigger>
              <Tabs.Trigger value="attached" className={styles.tabListItem}>
                <DynamicSvgIcon iconName="attach-icon" width={16} height={16} />
                <span>Attached</span>
              </Tabs.Trigger>
              <Tabs.Trigger value="available" className={styles.tabListItem}>
                <DynamicSvgIcon iconName="show-available" width={16} height={16} />
                <span>Available</span>
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>

          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Search volumes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>

        {/* Content */}
        <Tabs.Root value={selectedTab} onValueChange={setSelectedTab}>
          <Tabs.Content value={selectedTab} className={styles.tabContent}>
            {filteredVolumes.length === 0 ? (
              <div className={styles.emptyStateContainer}>
                <Card className={styles.emptyStateCard}>
                  <DynamicSvgIcon iconName="disk" width={48} height={48} className={styles.emptyStateIcon} />
                  <h3 className={styles.emptyStateTitle}>No volumes found</h3>
                  <p className={styles.emptyStateDescription}>
                    {searchTerm
                      ? 'No volumes match your search criteria. Try adjusting your search terms.'
                      : 'Create your first volume to get started with storage management.'}
                  </p>
                  {!searchTerm && (
                    <button
                      className={styles.createButton}
                      onClick={() => setCreateDialogOpen(true)}
                      style={{ marginTop: '16px' }}
                    >
                      <DynamicSvgIcon iconName="pluscircle-icon" width={16} height={16} />
                      <span>Create Volume</span>
                    </button>
                  )}
                </Card>
              </div>
            ) : (
              <Card className={styles.tableContainer}>
                <table className={styles.volumeTable}>
                  <thead className={styles.volumeTableHeader}>
                    <tr>
                      <th className={styles.volumeTableCell}>Name</th>
                      <th className={styles.volumeTableCell}>Size</th>
                      <th className={styles.volumeTableCell}>Type</th>
                      <th className={styles.volumeTableCell}>Status</th>
                      <th className={styles.volumeTableCell}>Region</th>
                      <th className={styles.volumeTableCell}>Bootable</th>
                      <th className={styles.volumeTableCell}>Created</th>
                      <th className={styles.volumeTableCell}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVolumes.map((volume) => (
                      <tr key={volume.id} className={styles.volumeTableRow}>
                        <td className={styles.volumeTableCell}>
                          <div className={styles.volumeNameContainer}>
                            <div className={styles.volumeName}>{volume.name}</div>
                            <div className={styles.volumeId}>ID: {volume.id}</div>
                            <div className={styles.volumeHyperstackId}>Hyperstack: {volume.hyperstack_volume_id}</div>
                          </div>
                        </td>
                        <td className={styles.volumeTableCell}>
                          <div className={styles.sizeContainer}>
                            <div className={styles.sizeMain}>{formatSize(volume.size)}</div>
                          </div>
                        </td>
                        <td className={styles.volumeTableCell}>
                          <div className={styles.typeContainer}>
                            <div className={styles.typeMain}>{getDisplayType(volume.type)}</div>
                            <div className={styles.typeDetail}>{volume.type}</div>
                          </div>
                        </td>
                        <td className={styles.volumeTableCell}>{getStatusBadge(volume.status)}</td>
                        <td className={styles.volumeTableCell}>{volume.region}</td>
                        <td className={styles.volumeTableCell}>
                          <div className={styles.bootableIndicator}>
                            {volume.bootable ? (
                              <span className={styles.bootableYes}>
                                <DynamicSvgIcon iconName="check-circle" width={12} height={12} />
                                Yes
                              </span>
                            ) : (
                              <span className={styles.bootableNo}>No</span>
                            )}
                          </div>
                        </td>
                        <td className={styles.volumeTableCell}>{formatDate(volume.createdAt)}</td>
                        <td className={styles.volumeTableCell}>
                          <div className={styles.actionsContainer}>
                            <button className={styles.actionButton} title="Edit">
                              <DynamicSvgIcon iconName="edit-icon" width={14} height={14} />
                            </button>
                            <button
                              className={styles.actionButton}
                              title={volume.status === 'attached' || volume.status === 'in-use' ? 'Detach' : 'Attach'}
                            >
                              <DynamicSvgIcon
                                iconName={
                                  volume.status === 'attached' || volume.status === 'in-use'
                                    ? 'detach-icon'
                                    : 'attach-icon'
                                }
                                width={14}
                                height={14}
                              />
                            </button>
                            <button
                              className={styles.actionButtonDelete}
                              title="Delete"
                              onClick={() => handleDeleteVolume(volume)}
                              disabled={volume.status === 'deleting' || loading}
                            >
                              <DynamicSvgIcon iconName="delete-icon" width={14} height={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </Tabs.Content>
        </Tabs.Root>
      </div>

      {/* Create Volume Modal - Styled like SSH Key Modal */}
      <Dialog.Root open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.modalOverlay} />
          <Dialog.Content className={styles.modalContent}>
            <Theme>
              <Dialog.Title className={styles.modalTitle}>Create New Volume</Dialog.Title>
              <Dialog.Description className={styles.modalDescription}>
                Create a new storage volume for your GPU instances
              </Dialog.Description>

              <div>
                <label className={`${styles.formLabel} ${styles.requiredField}`}>Name</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g., My Storage Volume"
                  value={createForm.name}
                  onChange={(e) => handleFormDataChange('name', e.target.value)}
                />
              </div>

              <div>
                {isLoadingRegions ? (
                  <div className={styles.loadingRegions}>
                    <div className={styles.loadingDots}>
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <div>Loading regions...</div>
                  </div>
                ) : (
                  <FormSelect
                    id="region"
                    name="region"
                    items={regionItems}
                    label="Region"
                    required
                    value={createForm.region}
                    onChange={handleRegionChange}
                    className={styles.selectBox}
                  />
                )}
              </div>

              <FormSelect
                id="volume_type"
                name="volume_type"
                items={volumeTypeItems}
                label="Volume Type"
                required
                value={createForm.volume_type}
                onChange={handleVolumeTypeChange}
                className={styles.selectBox}
              />

              <div>
                <label className={`${styles.formLabel} ${styles.requiredField}`}>Size (GB)</label>
                <input
                  type="number"
                  className={styles.formInput}
                  min="1"
                  max="10000"
                  placeholder="100"
                  value={createForm.size}
                  onChange={(e) => handleFormDataChange('size', Number.parseInt(e.target.value) || 0)}
                />
                <p className={styles.formHint}>Minimum: 1 GB, Maximum: 10,000 GB</p>
              </div>

              <div>
                {isLoadingImages ? (
                  <div className={styles.loadingRegions}>
                    <div className={styles.loadingDots}>
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <div>Loading images...</div>
                  </div>
                ) : (
                  <FormSelect
                    id="image_id"
                    name="image_id"
                    items={imageItems}
                    label="Base Image"
                    value={createForm.image_id === null ? 'none' : createForm.image_id.toString()}
                    onChange={handleImageChange}
                    className={styles.selectBox}
                  />
                )}
              </div>

              <div>
                <label className={styles.formLabel}>Description</label>
                <textarea
                  className={styles.formTextarea}
                  placeholder="Optional description for this volume"
                  value={createForm.description}
                  onChange={(e) => handleFormDataChange('description', e.target.value)}
                />
              </div>

              {/* Pricing Section - Only show original pricing */}
              <div className={styles.pricingSection}>
                <h4 className={styles.pricingSectionTitle}>
                  <DynamicSvgIcon iconName="crypto-icon" width={16} height={16} />
                  Pricing Information
                </h4>

                {isLoadingPrices ? (
                  <div className={styles.loadingPricing}>
                    <div className={styles.loadingDots}>
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <div>Loading pricing...</div>
                  </div>
                ) : (
                  <div className={styles.pricingDetails}>
                    <div className={styles.pricingRow}>
                      <span className={styles.pricingLabel}>Storage Type:</span>
                      <span className={styles.pricingValue}>
                        {createForm.volume_type} ({createForm.size} GB)
                      </span>
                    </div>

                    <div className={styles.pricingRow}>
                      <span className={styles.pricingLabel}>Hourly Cost:</span>
                      <span className={styles.currentPrice}>${pricing.hourly.toFixed(6)}</span>
                    </div>

                    <div className={styles.pricingRow}>
                      <span className={styles.pricingLabel}>Monthly Cost:</span>
                      <span className={styles.currentPrice}>${pricing.monthly.toFixed(2)}</span>
                    </div>

                    {/* Balance Check */}
                    <div className={styles.balanceCheck}>
                      <div className={styles.balanceRow}>
                        <span className={styles.balanceLabel}>Your Balance:</span>
                        <span className={styles.balanceValue}>{formatBalance(user?.balance)}</span>
                      </div>

                      {user?.balance !== undefined && user.balance < pricing.monthly && (
                        <div className={styles.insufficientBalance}>
                          <DynamicSvgIcon iconName="warning-icon" width={14} height={14} />
                          <span>Insufficient balance for monthly cost</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  className={styles.buttonSecondary}
                  onClick={() => setCreateDialogOpen(false)}
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  className={styles.button}
                  onClick={handleCreateVolume}
                  disabled={
                    isCreating ||
                    !createForm.name ||
                    !createForm.region ||
                    (user?.balance !== undefined && user.balance < pricing.monthly)
                  }
                >
                  {isCreating ? 'Creating...' : `Create Volume ($${pricing.monthly.toFixed(2)}/month)`}
                </button>
              </div>

              <Dialog.Close asChild>
                <button className={styles.closeButton} aria-label="Close">
                  <Cross2Icon />
                </button>
              </Dialog.Close>
            </Theme>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete Confirmation Dialog */}
      <Dialog.Root open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.modalOverlay} />
          <Dialog.Content className={styles.modalContent}>
            <Theme>
              <Dialog.Title className={styles.modalTitle}>Delete Volume</Dialog.Title>
              <Dialog.Description className={styles.modalDescription}>
                Are you sure you want to delete the volume &quot;{volumeToDelete?.name}&quot;? This action cannot be
                undone.
              </Dialog.Description>

              <div className={styles.modalFooter}>
                <button
                  className={styles.buttonSecondary}
                  onClick={() => setDeleteDialogOpen(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </button>
                <button className={styles.buttonDanger} onClick={confirmDelete} disabled={isDeleting}>
                  {isDeleting ? 'Deleting...' : 'Delete Volume'}
                </button>
              </div>

              <Dialog.Close asChild>
                <button className={styles.closeButton} aria-label="Close">
                  <Cross2Icon />
                </button>
              </Dialog.Close>
            </Theme>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
