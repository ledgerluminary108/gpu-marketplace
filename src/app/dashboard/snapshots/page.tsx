'use client'
import { useState, useEffect, useMemo, useCallback } from 'react'
import type React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Flex, Button, Table, TextField, Theme } from '@radix-ui/themes'
import { useRouter } from 'next/navigation'
import { createImageFromSnapshot } from '@/api/ImageProvider'
import { getAllSnapshots, deleteSnapshot, type Snapshot } from '@/api/Snapshot'
import { getUserData } from '@/api/User'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import { FormInput } from '@/components/input/FormInput'
import { FormTextArea } from '@/components/input/FormTextArea'
import { FormSelect, type SelectItem } from '@/components/select/FormSelect'
import { Snackbar } from '@/components/snackbar/SnackBar'
import { useUser } from '@/context/UserContext'
import { initializeSocket, joinUserRoom } from '@/utils/socket'
import styles from './page.module.css'

// Type for snapshot update socket events - matching backend emission
interface SnapshotStatusUpdate {
  snapshot_id: string | number
  status: string
  size?: number
}

const DiskIcon = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="disk" />
const RefreshIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="refresh-icon" />
const Search = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="search" />
const WalletIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="wallet-icon" />
const ChevronLeft = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-left" />
const ChevronRight = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-right" />

// Headers for the snapshots table
const snapshotsTableHeaderItems = [
  'NAME',
  'DESCRIPTION',
  'INSTANCE ID',
  'REGION',
  'STATUS',
  'CREATED',
  'SIZE',
  'ACTIONS'
]

// Fixed number of rows to display in the table
const FIXED_TABLE_ROWS = 10

// Region mapping
const REGION_MAP: Record<string, string> = {
  '1': 'US-West',
  '2': 'US-East',
  '3': 'EU-West',
  '4': 'Asia-Pacific'
}

const SnapshotsPage = () => {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [processingSnapshots, setProcessingSnapshots] = useState<Record<number, boolean>>({})

  // State for snapshots data
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1)
  const itemsPerPage = 10

  // Use the user context
  const { user, isLoading: userLoading } = useUser()
  const balance = Number(user?.balance) || 0

  // Modal states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false)
  const [snapshotToDelete, setSnapshotToDelete] = useState<Snapshot | null>(null)
  const [isImageModalOpen, setIsImageModalOpen] = useState<boolean>(false)
  const [snapshotToCreateImage, setSnapshotToCreateImage] = useState<Snapshot | null>(null)
  const [imageName, setImageName] = useState<string>('')
  const [imageDescription, setImageDescription] = useState<string>('')
  const [isCreatingImage, setIsCreatingImage] = useState<boolean>(false)

  // Track FormSelect values
  const [actionSelections, setActionSelections] = useState<Record<number, string>>({})

  // Fetch snapshots data with error handling and retry logic
  const fetchSnapshots = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setError(null)

      const response = await getAllSnapshots()

      if (response && response.snapshots) {
        // Sort snapshots by creation date (newest first)
        const sortedSnapshots = [...response.snapshots].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )

        setSnapshots(sortedSnapshots)
        // Reset to first page when data changes
        setCurrentPage(1)

        if (showRefreshIndicator) {
          Snackbar({ message: 'Snapshots refreshed successfully', type: 'success' })
        }
      } else {
        throw new Error('Invalid response format')
      }
    } catch (err) {
      console.error('Error fetching snapshots:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch snapshots'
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

          // Listen for snapshot status updates - matching backend event name exactly
          const handleSnapshotStatusUpdate = (data: SnapshotStatusUpdate) => {
            if (data && data.snapshot_id) {
              setSnapshots((prevSnapshots) => {
                return prevSnapshots.map((snapshot) => {
                  if (snapshot.id.toString() === data.snapshot_id.toString()) {
                    const updatedSnapshot = {
                      ...snapshot,
                      status: data.status,
                      ...(data.size !== undefined && { size: data.size })
                    }

                    return updatedSnapshot
                  }
                  return snapshot
                })
              })

              // Show notification for status changes
              if (data.status === 'SUCCESS') {
                Snackbar({
                  message: `Snapshot ${data.snapshot_id} is now available`,
                  type: 'success'
                })
              } else if (data.status === 'ERROR') {
                Snackbar({
                  message: `Snapshot ${data.snapshot_id} failed to create`,
                  type: 'error'
                })
              }
            }
          }

          // Listen for the exact event name from backend: 'snapshotStatusUpdate'
          socket.on('snapshotStatusUpdate', handleSnapshotStatusUpdate)

          cleanup = () => {
            socket.off('snapshotStatusUpdate', handleSnapshotStatusUpdate)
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

  // Fetch snapshots on component mount
  useEffect(() => {
    fetchSnapshots()
  }, [fetchSnapshots])

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
    setCurrentPage(1)
  }

  const handleRefresh = () => {
    fetchSnapshots(true)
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

  // Get region name from region_id
  const getRegionName = (regionId: string) => {
    return REGION_MAP[regionId] || `Region ${regionId}`
  }

  // Get status badge color based on status - updated to match backend statuses
  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'SUCCESS':
        return styles.statusActive
      case 'CREATING':
      case 'PENDING':
        return styles.statusPending
      case 'DELETING':
        return styles.statusDeleted
      case 'ERROR':
      case 'FAILED':
        return styles.statusError
      default:
        return styles.statusDefault
    }
  }

  // Get action items for snapshots
  const getActionItems = (snapshot: Snapshot): SelectItem[] => {
    const isProcessing = processingSnapshots[snapshot.id] === true
    const isAvailable = snapshot.status.toUpperCase() === 'SUCCESS'

    const items: SelectItem[] = [{ label: 'Actions', name: 'placeholder', disabled: true }]

    // Add restore option for available snapshots
    if (isAvailable) {
      items.push({
        label: 'Restore',
        name: 'restore',
        disabled: isProcessing
      })
    }

    // Add create image option for available snapshots
    if (isAvailable) {
      items.push({
        label: 'Create Image',
        name: 'create-image',
        disabled: isProcessing
      })
    }

    // Add divider and delete option
    items.push(
      { label: '', name: 'divider', disabled: true },
      { label: 'Delete', name: 'delete', className: 'selectItemDelete', disabled: isProcessing }
    )

    return items
  }

  // Handle snapshot actions
  const handleSnapshotAction = async (action: string, snapshot: Snapshot) => {
    if (action === 'placeholder') return

    // Reset the select to placeholder
    setActionSelections((prev) => ({ ...prev, [snapshot.id]: 'placeholder' }))

    switch (action) {
      case 'delete':
        setSnapshotToDelete(snapshot)
        setIsDeleteModalOpen(true)
        break

      case 'restore':
        handleRestoreSnapshot(snapshot)
        break

      case 'create-image':
        handleOpenImageModal(snapshot)
        break

      default:
        break
    }
  }

  // Handle restore snapshot
  const handleRestoreSnapshot = async (snapshot: Snapshot) => {
    try {
      setProcessingSnapshots((prev) => ({ ...prev, [snapshot.id]: true }))

      Snackbar({
        message: `Restoring snapshot ${snapshot.name}...`,
        type: 'info'
      })

      // TODO: Implement restore API call
      // const response = await restoreSnapshot(snapshot.id.toString())

      // Simulate API call for now
      await new Promise((resolve) => setTimeout(resolve, 2000))

      Snackbar({
        message: `Snapshot ${snapshot.name} restored successfully`,
        type: 'success'
      })

      // Refresh snapshots list
      fetchSnapshots(true)
    } catch (error) {
      console.error('Error during restore:', error)
      const errorMessage = error instanceof Error ? error.message : `Failed to restore ${snapshot.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setProcessingSnapshots((prev) => ({ ...prev, [snapshot.id]: false }))
    }
  }

  const handleOpenImageModal = (snapshot: Snapshot) => {
    setSnapshotToCreateImage(snapshot)
    // Set default image name
    setImageName(`${snapshot.name}-image-${new Date().toISOString().split('T')[0]}`)
    setImageDescription('')
    setIsImageModalOpen(true)
  }

  const handleCloseImageModal = () => {
    setIsImageModalOpen(false)
    setSnapshotToCreateImage(null)
    setImageName('')
    setImageDescription('')
    setIsCreatingImage(false)
  }

  const handleCreateImage = async () => {
    if (!snapshotToCreateImage || !imageName.trim()) {
      Snackbar({ message: 'Please enter an image name', type: 'error' })
      return
    }

    try {
      setIsCreatingImage(true)
      setProcessingSnapshots((prev) => ({ ...prev, [snapshotToCreateImage.id]: true }))

      Snackbar({
        message: `Creating image "${imageName.trim()}" from snapshot ${snapshotToCreateImage.name}...`,
        type: 'info'
      })

      const response = await createImageFromSnapshot(snapshotToCreateImage.id.toString(), imageName.trim())

      if (response && response.status?.toLowerCase() === 'success') {
        const createdName = response.image?.name || imageName.trim()
        Snackbar({
          message: response.message || `Image "${createdName}" created successfully`,
          type: 'success'
        })

        // Close the modal
        handleCloseImageModal()

        // Navigate to Images page after success
        router.push('/dashboard/images')
      } else {
        throw new Error(response?.message || 'Failed to create image from snapshot')
      }
    } catch (error) {
      console.error('Error during image creation:', error)
      const errorMessage =
        error instanceof Error ? error.message : `Failed to create image from ${snapshotToCreateImage.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setIsCreatingImage(false)
      setProcessingSnapshots((prev) => ({ ...prev, [snapshotToCreateImage.id]: false }))
    }
  }

  const handleConfirmDelete = async () => {
    if (!snapshotToDelete) return

    try {
      setProcessingSnapshots((prev) => ({ ...prev, [snapshotToDelete.id]: true }))

      Snackbar({
        message: `Deleting snapshot ${snapshotToDelete.name}...`,
        type: 'info'
      })

      const response = await deleteSnapshot(snapshotToDelete.id.toString())

      if (response && response.status?.toLowerCase() === 'success') {
        Snackbar({
          message: response.message || `Snapshot ${snapshotToDelete.name} deleted successfully`,
          type: 'success'
        })

        // Refresh snapshots list
        fetchSnapshots(true)
      } else {
        throw new Error(response?.message || 'Failed to delete snapshot')
      }
    } catch (error) {
      console.error('Error during delete:', error)
      const errorMessage = error instanceof Error ? error.message : `Failed to delete ${snapshotToDelete.name}`
      Snackbar({
        message: errorMessage,
        type: 'error'
      })
    } finally {
      setIsDeleteModalOpen(false)
      setSnapshotToDelete(null)
      setProcessingSnapshots((prev) => ({ ...prev, [snapshotToDelete.id]: false }))
    }
  }

  // Filter snapshots
  const filteredSnapshots = useMemo(() => {
    if (!searchTerm) return snapshots

    const term = searchTerm.toLowerCase()
    return snapshots.filter(
      (snapshot) =>
        snapshot.name.toLowerCase().includes(term) ||
        snapshot.description.toLowerCase().includes(term) ||
        snapshot.instance_id.toString().includes(term) ||
        snapshot.status.toLowerCase().includes(term) ||
        getRegionName(snapshot.region_id).toLowerCase().includes(term)
    )
  }, [snapshots, searchTerm])

  // Calculate pagination
  const snapshotsPagination = useMemo(() => {
    const totalItems = filteredSnapshots.length
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))
    const currentPageSafe = Math.min(currentPage, totalPages)

    const startIndex = (currentPageSafe - 1) * itemsPerPage
    const endIndex = Math.min(startIndex + itemsPerPage, totalItems)

    const paginatedItems = filteredSnapshots.slice(startIndex, endIndex)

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
  }, [filteredSnapshots, currentPage, itemsPerPage])

  // Handle page change
  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= snapshotsPagination.totalPages) {
      setCurrentPage(newPage)
    }
  }

  // Render pagination controls
  const renderPaginationControls = (pagination: typeof snapshotsPagination) => {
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
            <div className={styles.headerTitle}>Snapshots</div>
            <div className={styles.subTitle}>Manage your instance snapshots and create new instances from them.</div>
          </Flex>
        </Flex>
      </Flex>
      <Flex p="4">
        <Flex width="100%">
          <div className={styles.wrapper}>
            {isLoading && !isRefreshing ? (
              <Flex className={styles.loadingContainer}>
                <div className={styles.loadingSpinner}></div>
                <div className={styles.loadingText}>Loading snapshots...</div>
              </Flex>
            ) : error ? (
              <Flex className={styles.errorContainer}>
                <div className={styles.errorText}>{error}</div>
                <Button className={styles.retryButton} onClick={() => fetchSnapshots()}>
                  Retry
                </Button>
              </Flex>
            ) : (
              <Flex p="4" mt="4" direction="column" gap="4" width="100%" className={styles.instanceCardWrapper}>
                {/* Search and action buttons row */}
                <Flex justify="between" align="center" width="100%">
                  <TextField.Root
                    placeholder="Search snapshots..."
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
                    <Button className={styles.deployButton} onClick={() => router.push('/dashboard/instances')}>
                      View Instances
                    </Button>
                  </Flex>
                </Flex>

                {filteredSnapshots.length === 0 ? (
                  <Flex
                    p="8"
                    direction="column"
                    gap="10px"
                    justify="center"
                    width="100%"
                    align="center"
                    className={styles.emptyStateContainer}
                  >
                    <DiskIcon />
                    <div className={styles.instanceTitle}>
                      {searchTerm ? 'No snapshots match your search' : 'You have not created any snapshots yet.'}
                    </div>
                    <div className={styles.instanceContent}>
                      {searchTerm
                        ? 'Try adjusting your search terms or clear the search to see all snapshots.'
                        : 'Create snapshots of your instances to save their current state and create backups.'}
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
                          {snapshotsTableHeaderItems.map((item) => (
                            <Table.ColumnHeaderCell key={item}>
                              <Flex align="center" gap="2" className={styles.historyTableCell}>
                                {item}
                              </Flex>
                            </Table.ColumnHeaderCell>
                          ))}
                        </Table.Row>
                      </Table.Header>
                      <Table.Body>
                        {snapshotsPagination.items.map((snapshot) => (
                          <Table.Row key={snapshot.id}>
                            <Table.Cell className={styles.historyTableCell}>
                              <span className={styles.instanceNameText}>{snapshot.name}</span>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{snapshot.description || '-'}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{snapshot.instance_id}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {getRegionName(snapshot.region_id)}
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <Flex align="center" gap="1">
                                <span className={`${styles.statusBadge} ${getStatusColor(snapshot.status)}`}>
                                  {snapshot.status === 'CREATING' ? (
                                    <span className={styles.statusSpinner}></span>
                                  ) : null}
                                  {snapshot.status}
                                </span>
                              </Flex>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {formatDate(snapshot.createdAt)}
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{formatSize(snapshot.size)}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <div style={{ position: 'relative' }}>
                                <FormSelect
                                  items={getActionItems(snapshot)}
                                  onChange={(value: string) => handleSnapshotAction(value, snapshot)}
                                  className={styles.actionSelect}
                                  value={actionSelections[snapshot.id] || 'placeholder'}
                                  disabled={processingSnapshots[snapshot.id]}
                                />
                                {processingSnapshots[snapshot.id] && (
                                  <div className={styles.processingIndicator}>
                                    <div className={styles.processingSpinner}></div>
                                  </div>
                                )}
                              </div>
                            </Table.Cell>
                          </Table.Row>
                        ))}
                        {/* Add empty rows to maintain fixed table height */}
                        {snapshotsPagination.emptyRows.map((_, index) => (
                          <Table.Row key={`empty-${index}`} className={styles.emptyRow}>
                            {snapshotsTableHeaderItems.map((_, colIndex) => (
                              <Table.Cell key={`empty-cell-${colIndex}`} className={styles.emptyCell}>
                                &nbsp;
                              </Table.Cell>
                            ))}
                          </Table.Row>
                        ))}
                      </Table.Body>
                    </Table.Root>
                    {renderPaginationControls(snapshotsPagination)}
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
                Are you sure you want to delete snapshot &quot;{snapshotToDelete?.name}&quot;? This action cannot be
                undone and will permanently remove the snapshot and all its data.
              </Dialog.Description>

              <Flex justify="end" gap="3" mt="4">
                <Button
                  className={styles.cancelButton}
                  onClick={() => {
                    setIsDeleteModalOpen(false)
                    setSnapshotToDelete(null)
                  }}
                >
                  Cancel
                </Button>
                <Button className={styles.deleteButton} onClick={handleConfirmDelete}>
                  Delete Snapshot
                </Button>
              </Flex>
            </Theme>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Create Image Modal */}
      <Dialog.Root open={isImageModalOpen} onOpenChange={setIsImageModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.dialogOverlay} />
          <Dialog.Content className={styles.dialogContent}>
            <Theme>
              <Dialog.Title className={styles.modalTitle}>Create Image</Dialog.Title>
              <Dialog.Description className={styles.modalDescription}>
                Create an image from snapshot &quot;{snapshotToCreateImage?.name}&quot;. This will create a reusable
                image that can be used to launch new instances.
              </Dialog.Description>

              <Flex direction="column" gap="4" mt="4">
                <FormInput
                  id="image-name"
                  type="text"
                  label="Image Name"
                  placeholder="Enter image name"
                  value={imageName}
                  onChange={(e) => setImageName(e.target.value)}
                  required
                />

                <FormTextArea
                  id="image-description"
                  label="Description (Optional)"
                  placeholder="Enter a description for this image"
                  value={imageDescription}
                  onChange={(e) => setImageDescription(e.target.value)}
                />
              </Flex>

              <Flex justify="end" gap="3" mt="6">
                <Button className={styles.cancelButton} onClick={handleCloseImageModal} disabled={isCreatingImage}>
                  Cancel
                </Button>
                <Button
                  className={styles.deployButton}
                  onClick={handleCreateImage}
                  disabled={isCreatingImage || !imageName.trim()}
                >
                  {isCreatingImage ? 'Creating...' : 'Create Image'}
                </Button>
              </Flex>
            </Theme>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Flex>
  )
}

export default SnapshotsPage
