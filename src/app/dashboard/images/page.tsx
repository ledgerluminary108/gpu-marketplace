'use client'
import { useState, useEffect, useMemo, useCallback } from 'react'
import type React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Flex, Button, Table, TextField, Theme } from '@radix-ui/themes'
import { useRouter } from 'next/navigation'
import { getAllImages, deleteImage, createInstanceFromImage, cloneImage, type Image } from '@/api/ImageProvider'
import { getUserData } from '@/api/User'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import { FormSelect, type SelectItem } from '@/components/select/FormSelect'
import { Snackbar } from '@/components/snackbar/SnackBar'
import { useUser } from '@/context/UserContext'
import { initializeSocket, joinUserRoom } from '@/utils/socket'
import styles from './page.module.css'

// Type for image update socket events
interface ImageStatusUpdate {
  image_id: string | number
  status: string
  size?: number
}

const ImageIcon = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="camera-icon" />
const RefreshIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="refresh-icon" />
const Search = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="search" />
const WalletIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="wallet-icon" />
const ChevronLeft = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-left" />
const ChevronRight = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-right" />

// Headers for the images table
const imagesTableHeaderItems = [
  'NAME',
  'DESCRIPTION',
  'TYPE',
  'VERSION',
  'REGION',
  'VISIBILITY',
  'STATUS',
  'CREATED',
  'SIZE',
  'ACTIONS'
]

// Fixed number of rows to display in the table
const FIXED_TABLE_ROWS = 10

// Region mapping
const REGION_MAP: Record<string, string> = {
  'US-West': 'US-West',
  'US-East': 'US-East',
  'EU-West': 'EU-West',
  'Asia-Pacific': 'Asia-Pacific'
}

const ImagesPage = () => {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [processingImages, setProcessingImages] = useState<Record<number, boolean>>({})

  // State for images data
  const [images, setImages] = useState<Image[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1)
  const itemsPerPage = 10

  // Use the user context
  const { user, isLoading: userLoading } = useUser()
  const balance = user?.balance || 0

  // Modal states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false)
  const [imageToDelete, setImageToDelete] = useState<Image | null>(null)

  // Track FormSelect values
  const [actionSelections, setActionSelections] = useState<Record<number, string>>({})

  // Fetch images data with error handling and retry logic
  const fetchImages = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setError(null)

      const response = await getAllImages()

      if (response && response.images) {
        // Sort images by creation date (newest first)
        const sortedImages = [...response.images].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )

        setImages(sortedImages)
        // Reset to first page when data changes
        setCurrentPage(1)

        if (showRefreshIndicator) {
          Snackbar({ message: 'Images refreshed successfully', type: 'success' })
        }
      } else {
        throw new Error('Invalid response format')
      }
    } catch (err) {
      console.error('Error fetching images:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch images'
      setError(errorMessage)

      if (showRefreshIndicator) {
        Snackbar({ message: errorMessage, type: 'error' })
      }
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  // Set up socket connection for real-time updates
  useEffect(() => {
    let cleanup: (() => void) | undefined

    const setupSocket = async () => {
      try {
        const userResponse = await getUserData()
        if (userResponse && userResponse.user && userResponse.user.id) {
          const userId = userResponse.user.id

          const socket = initializeSocket()
          joinUserRoom(userId)

          // Listen for image status updates
          const handleImageStatusUpdate = (data: ImageStatusUpdate) => {
            if (data && data.image_id) {
              setImages((prevImages) => {
                return prevImages.map((image) => {
                  if (image.id.toString() === data.image_id.toString()) {
                    const updatedImage = {
                      ...image,
                      status: data.status,
                      ...(data.size !== undefined && { size: data.size })
                    }

                    return updatedImage
                  }
                  return image
                })
              })

              // Show notification for status changes
              if (data.status === 'AVAILABLE') {
                Snackbar({
                  message: `Image ${data.image_id} is now available`,
                  type: 'success'
                })
              } else if (data.status === 'ERROR') {
                Snackbar({
                  message: `Image ${data.image_id} failed to create`,
                  type: 'error'
                })
              }
            }
          }

          socket.on('imageStatusUpdate', handleImageStatusUpdate)

          cleanup = () => {
            socket.off('imageStatusUpdate', handleImageStatusUpdate)
          }
        }
      } catch (error) {
        console.error('Error setting up socket:', error)
      }
    }

    setupSocket()

    return () => {
      if (cleanup) cleanup()
    }
  }, [])

  // Fetch images on component mount
  useEffect(() => {
    fetchImages()
  }, [fetchImages])

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
    setCurrentPage(1)
  }

  const handleRefresh = () => {
    fetchImages(true)
  }

  // Format date to yyyy/mm/dd format
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-'

    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return '-'

      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')

      return `${year}/${month}/${day}`
    } catch {
      return '-'
    }
  }

  // Format size
  const formatSize = (sizeBytes: number) => {
    if (sizeBytes === 0) return '-'
    const sizeGB = sizeBytes / (1024 * 1024 * 1024)
    return `${sizeGB.toFixed(2)} GB`
  }

  // Get region name
  const getRegionName = (regionName: string) => {
    return REGION_MAP[regionName] || regionName
  }

  // Get status badge color based on status
  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'AVAILABLE':
        return styles.statusAvailable
      case 'CREATING':
        return styles.statusCreating
      case 'ERROR':
      case 'FAILED':
        return styles.statusError
      default:
        return styles.statusDefault
    }
  }

  // Get type badge color based on type
  const getTypeColor = (type: string) => {
    switch (type.toUpperCase()) {
      case 'OS':
        return styles.typeOS
      case 'ML':
        return styles.typeML
      case 'CUSTOM':
        return styles.typeCUSTOM
      case 'CONTAINER':
        return styles.typeCONTAINER
      case 'RENDER':
        return styles.typeRENDER
      case 'GAMEDEV':
        return styles.typeGAMEDEV
      default:
        return styles.typeDefault
    }
  }

  // Get action items for images
  const getActionItems = (image: Image): SelectItem[] => {
    const isProcessing = processingImages[image.id] === true
    const isAvailable = image.status.toUpperCase() === 'AVAILABLE'

    const items: SelectItem[] = [{ label: 'Actions', name: 'placeholder', disabled: true }]

    // Add create instance option for available images
    if (isAvailable) {
      items.push({
        label: 'Create Instance',
        name: 'create-instance',
        disabled: isProcessing
      })
    }

    // Add clone option for available images
    if (isAvailable) {
      items.push({
        label: 'Clone Image',
        name: 'clone',
        disabled: isProcessing
      })
    }

    // Add divider and delete option (only for private images)
    if (!image.is_public) {
      items.push(
        { label: '', name: 'divider', disabled: true },
        { label: 'Delete', name: 'delete', className: 'selectItemDelete', disabled: isProcessing }
      )
    }

    return items
  }

  // Handle image actions
  const handleImageAction = async (action: string, image: Image) => {
    if (action === 'placeholder') return

    // Reset the select to placeholder
    setActionSelections((prev) => ({ ...prev, [image.id]: 'placeholder' }))

    switch (action) {
      case 'delete':
        setImageToDelete(image)
        setIsDeleteModalOpen(true)
        break

      case 'create-instance':
        handleCreateInstance(image)
        break

      case 'clone':
        handleCloneImage(image)
        break

      default:
        break
    }
  }

  // Handle create instance from image
  const handleCreateInstance = async (image: Image) => {
    try {
      setProcessingImages((prev) => ({ ...prev, [image.id]: true }))

      Snackbar({
        message: `Creating instance from image ${image.name}...`,
        type: 'info'
      })

      const response = await createInstanceFromImage(image.id.toString())

      if (response && response.status === 'success') {
        Snackbar({
          message: response.message || `Instance creation started from ${image.name}`,
          type: 'success'
        })

        // Redirect to instances page
        router.push('/dashboard/instances')
      } else {
        throw new Error(response?.message || 'Failed to create instance')
      }
    } catch (error) {
      console.error('Error during instance creation:', error)
      const errorMessage = error instanceof Error ? error.message : `Failed to create instance from ${image.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setProcessingImages((prev) => ({ ...prev, [image.id]: false }))
    }
  }

  // Handle clone image
  const handleCloneImage = async (image: Image) => {
    try {
      setProcessingImages((prev) => ({ ...prev, [image.id]: true }))

      Snackbar({
        message: `Cloning image ${image.name}...`,
        type: 'info'
      })

      const response = await cloneImage(image.id.toString())

      if (response && response.status === 'success') {
        Snackbar({
          message: response.message || `Image ${image.name} cloned successfully`,
          type: 'success'
        })

        // Refresh images list
        fetchImages(true)
      } else {
        throw new Error(response?.message || 'Failed to clone image')
      }
    } catch (error) {
      console.error('Error during clone:', error)
      const errorMessage = error instanceof Error ? error.message : `Failed to clone ${image.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setProcessingImages((prev) => ({ ...prev, [image.id]: false }))
    }
  }

  // Handle confirm delete
  const handleConfirmDelete = async () => {
    if (!imageToDelete) return

    try {
      setProcessingImages((prev) => ({ ...prev, [imageToDelete.id]: true }))

      Snackbar({
        message: `Deleting image ${imageToDelete.name}...`,
        type: 'info'
      })

      const response = await deleteImage(imageToDelete.id.toString())

      if (response && response.status === 'success') {
        Snackbar({
          message: response.message || `Deleted ${imageToDelete.name} successfully`,
          type: 'success'
        })

        // Remove the image from the list immediately
        setImages((prev) => prev.filter((img) => img.id !== imageToDelete.id))
      } else {
        throw new Error(response?.message || 'Failed to delete image')
      }
    } catch (error) {
      console.error('Error during delete:', error)
      const errorMessage = error instanceof Error ? error.message : `Failed to delete ${imageToDelete.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setProcessingImages((prev) => ({ ...prev, [imageToDelete.id]: false }))
      setIsDeleteModalOpen(false)
      setImageToDelete(null)
    }
  }

  // Filter images
  const filteredImages = useMemo(() => {
    if (!searchTerm) return images

    const term = searchTerm.toLowerCase()
    return images.filter(
      (image) =>
        image.name.toLowerCase().includes(term) ||
        (image.description && image.description.toLowerCase().includes(term)) ||
        image.type.toLowerCase().includes(term) ||
        image.version.toLowerCase().includes(term) ||
        image.region_name.toLowerCase().includes(term) ||
        image.status.toLowerCase().includes(term)
    )
  }, [images, searchTerm])

  // Calculate pagination
  const imagesPagination = useMemo(() => {
    const totalItems = filteredImages.length
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))
    const currentPageSafe = Math.min(currentPage, totalPages)

    const startIndex = (currentPageSafe - 1) * itemsPerPage
    const endIndex = Math.min(startIndex + itemsPerPage, totalItems)

    const paginatedItems = filteredImages.slice(startIndex, endIndex)

    const emptyRowsCount = Math.max(0, FIXED_TABLE_ROWS - paginatedItems.length)
    const emptyRows = Array(emptyRowsCount).fill(null)

    return {
      items: paginatedItems,
      emptyRows,
      totalItems,
      totalPages,
      currentPage: currentPageSafe,
      startIndex,
      endIndex
    }
  }, [filteredImages, currentPage, itemsPerPage])

  // Handle page change
  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= imagesPagination.totalPages) {
      setCurrentPage(newPage)
    }
  }

  // Render pagination controls
  const renderPaginationControls = (pagination: typeof imagesPagination) => {
    const { totalItems, totalPages, currentPage, startIndex, endIndex } = pagination

    if (totalItems === 0) return null

    return (
      <div className={styles.paginationContainer}>
        <div className={styles.paginationInfo}>
          Showing {startIndex + 1}-{endIndex} of {totalItems} items
        </div>
        <div className={styles.paginationControls}>
          <button
            className={styles.paginationButton}
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <ChevronLeft />
          </button>
          <div className={styles.paginationPages}>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum = currentPage
              if (totalPages <= 5) {
                pageNum = i + 1
              } else if (currentPage <= 3) {
                pageNum = i + 1
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i
              } else {
                pageNum = currentPage - 2 + i
              }

              return (
                <button
                  key={pageNum}
                  className={`${styles.paginationPageButton} ${
                    currentPage === pageNum ? styles.paginationPageButtonActive : ''
                  }`}
                  onClick={() => handlePageChange(pageNum)}
                >
                  {pageNum}
                </button>
              )
            })}
          </div>
          <button
            className={styles.paginationButton}
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    )
  }

  return (
    <Flex className={styles.bg} direction="column">
      <Flex className={styles.header} p="4">
        <Flex justify="between">
          <Flex direction="column">
            <div className={styles.headerTitle}>Images</div>
            <div className={styles.subTitle}>Manage your custom images and create new instances from them.</div>
          </Flex>
        </Flex>
      </Flex>
      <Flex p="4">
        <Flex width="100%">
          <div className={styles.wrapper}>
            {isLoading && !isRefreshing ? (
              <Flex className={styles.loadingContainer}>
                <div className={styles.loadingSpinner}></div>
                <div className={styles.loadingText}>Loading images...</div>
              </Flex>
            ) : error ? (
              <Flex className={styles.errorContainer}>
                <div className={styles.errorText}>{error}</div>
                <Button className={styles.retryButton} onClick={() => fetchImages()}>
                  Retry
                </Button>
              </Flex>
            ) : (
              <Flex p="4" mt="4" direction="column" gap="4" width="100%" className={styles.instanceCardWrapper}>
                {/* Search and action buttons row */}
                <Flex justify="between" align="center" width="100%">
                  <TextField.Root
                    placeholder="Search images..."
                    className={styles.searchInput}
                    onChange={handleSearch}
                    value={searchTerm}
                  >
                    <TextField.Slot className={styles.iconSlot}>
                      <Search />
                    </TextField.Slot>
                  </TextField.Root>
                  <Flex gap="2" align="center">
                    <div className={styles.balanceContainer}>
                      <WalletIcon />
                      {userLoading ? (
                        <div className={styles.balanceSpinner}></div>
                      ) : (
                        <span className={styles.balanceAmount}>${balance.toFixed(2)}</span>
                      )}
                    </div>
                    <Button className={styles.refreshButton} onClick={handleRefresh} disabled={isRefreshing}>
                      <RefreshIcon />
                      {isRefreshing ? 'Refreshing...' : 'Refresh'}
                    </Button>
                    <Button className={styles.deployButton} onClick={() => router.push('/dashboard/create-cluster')}>
                      Create Instance
                    </Button>
                  </Flex>
                </Flex>

                {filteredImages.length === 0 ? (
                  <Flex
                    p="8"
                    direction="column"
                    gap="10px"
                    justify="center"
                    width="100%"
                    align="center"
                    className={styles.emptyStateContainer}
                  >
                    <ImageIcon />
                    <div className={styles.instanceTitle}>
                      {searchTerm ? 'No images match your search' : 'You have not created any images yet.'}
                    </div>
                    <div className={styles.instanceContent}>
                      {searchTerm
                        ? 'Try adjusting your search terms or clear the search to see all images.'
                        : 'Create custom images from your instances to save configurations and deploy them quickly.'}
                    </div>
                    {!searchTerm && (
                      <Button className={styles.deployButton} onClick={() => router.push('/dashboard/instances')}>
                        View Instances
                      </Button>
                    )}
                  </Flex>
                ) : (
                  <div className={styles.tableContainer}>
                    {isRefreshing && (
                      <div className={styles.tableLoadingOverlay}>
                        <div className={styles.loadingSpinner}></div>
                      </div>
                    )}
                    <Table.Root className={styles.historyTable}>
                      <Table.Header>
                        <Table.Row className={styles.historyTableHeader}>
                          {imagesTableHeaderItems.map((item) => (
                            <Table.ColumnHeaderCell key={item}>
                              <Flex align="center" gap="2" className={styles.historyTableCell}>
                                {item}
                              </Flex>
                            </Table.ColumnHeaderCell>
                          ))}
                        </Table.Row>
                      </Table.Header>
                      <Table.Body>
                        {imagesPagination.items.map((image) => (
                          <Table.Row key={image.id}>
                            <Table.Cell className={styles.historyTableCell}>
                              <span className={styles.instanceNameText}>{image.name}</span>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {image.description || '-'}
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <span className={`${styles.typeBadge} ${getTypeColor(image.type)}`}>
                                {image.type}
                              </span>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{image.version}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {getRegionName(image.region_name)}
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <span className={`${styles.publicBadge} ${image.is_public ? styles.publicTrue : styles.publicFalse}`}>
                                {image.is_public ? 'Public' : 'Private'}
                              </span>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <Flex align="center" gap="1">
                                <span className={`${styles.statusBadge} ${getStatusColor(image.status)}`}>
                                  {image.status === 'CREATING' ? (
                                    <span className={styles.statusSpinner}></span>
                                  ) : null}
                                  {image.status}
                                </span>
                              </Flex>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {formatDate(image.created_at)}
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{formatSize(image.size)}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <div style={{ position: 'relative' }}>
                                <FormSelect
                                  items={getActionItems(image)}
                                  onChange={(value: string) => handleImageAction(value, image)}
                                  className={styles.actionSelect}
                                  value={actionSelections[image.id] || 'placeholder'}
                                  disabled={processingImages[image.id]}
                                />
                                {processingImages[image.id] && (
                                  <div className={styles.processingIndicator}>
                                    <div className={styles.processingSpinner}></div>
                                  </div>
                                )}
                              </div>
                            </Table.Cell>
                          </Table.Row>
                        ))}
                        {/* Add empty rows to maintain fixed table height */}
                        {imagesPagination.emptyRows.map((_, index) => (
                          <Table.Row key={`empty-${index}`} className={styles.emptyRow}>
                            {imagesTableHeaderItems.map((_, colIndex) => (
                              <Table.Cell key={`empty-cell-${colIndex}`} className={styles.emptyCell}>
                                &nbsp;
                              </Table.Cell>
                            ))}
                          </Table.Row>
                        ))}
                      </Table.Body>
                    </Table.Root>
                    {renderPaginationControls(imagesPagination)}
                  </div>
                )}
              </Flex>
            )}
          </div>
        </Flex>
      </Flex>

      {/* Delete Confirmation Modal */}
      <Dialog.Root open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.dialogOverlay} />
          <Dialog.Content className={styles.dialogContent}>
            <Theme>
              <Dialog.Title className={styles.modalTitle}>Confirm Delete</Dialog.Title>
              <Dialog.Description className={styles.modalDescription}>
                Are you sure you want to delete image &quot;{imageToDelete?.name}&quot;? This action cannot be
                undone and will permanently remove the image and all its data.
              </Dialog.Description>

              <Flex justify="end" gap="3" mt="4">
                <Button
                  className={styles.cancelButton}
                  onClick={() => {
                    setIsDeleteModalOpen(false)
                    setImageToDelete(null)
                  }}
                >
                  Cancel
                </Button>
                <Button className={styles.deleteButton} onClick={handleConfirmDelete}>
                  Delete Image
                </Button>
              </Flex>
            </Theme>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Flex>
  )
}

export default ImagesPage
