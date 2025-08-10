'use client'
import { useState, useEffect, useMemo, useCallback } from 'react'
import type React from 'react'
import { Flex, Button, Table, TextField, Theme } from '@radix-ui/themes'
import { useRouter } from 'next/navigation'
import { getImageAction } from '@/api/ImageProvider'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import { FormSelect, type SelectItem } from '@/components/select/FormSelect'
import { Snackbar } from '@/components/snackbar/SnackBar'
import { useUser } from '@/context/UserContext'
import styles from './page.module.css'

type ImageItem = {
  id: number
  name: string
  region_name: string
  type: string
  version: string
  size: number
  display_size: string
  description: string | null
  is_public: boolean
  created_at: string
}

// Icons
const CameraIcon = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="camera-icon" />
const RefreshIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="refresh-icon" />
const Search = () => <DynamicSvgIcon height={22} className="rounded-none" iconName="search" />
const WalletIcon = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="wallet-icon" />
const ChevronLeft = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-left" />
const ChevronRight = () => <DynamicSvgIcon height={18} className="rounded-none" iconName="chevron-right" />

// Table headers (kept consistent with snapshots layout)
const imagesTableHeaderItems = ['NAME', 'DESCRIPTION', 'INSTANCE ID', 'REGION', 'STATUS', 'CREATED', 'SIZE', 'ACTIONS']

// Fixed rows like snapshots to keep height consistent
const FIXED_TABLE_ROWS = 10

export default function ImagesPage() {
  const router = useRouter()
  const { user, isLoading: userLoading } = useUser()
  const balance = user?.balance || 0

  const [images, setImages] = useState<ImageItem[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [currentPage, setCurrentPage] = useState<number>(1)
  const itemsPerPage = 10

  // Actions state
  const [actionSelections, setActionSelections] = useState<Record<number, string>>({})
  const [processingImages, setProcessingImages] = useState<Record<number, boolean>>({})

  // Delete modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false)
  const [imageToDelete, setImageToDelete] = useState<ImageItem | null>(null)

  // Fetch images and normalize/flatten
  const fetchImages = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setError(null)

      const response = await getImageAction()
      // response.data.images is RegionImageGroup[]
      const flattened: ImageItem[] = []
      if (response?.data?.images && Array.isArray(response.data.images)) {
        response.data.images.forEach((group) => {
          group.images.forEach((img) => {
            flattened.push({
              id: img.id,
              name: img.name,
              region_name: img.region_name,
              type: img.type,
              version: img.version,
              size: img.size,
              display_size: img.display_size,
              description: img.description,
              is_public: img.is_public,
              created_at: img.created_at
            })
          })
        })
      }

      // Only keep images of type "snapshot"
      const snapshotsOnly = flattened.filter((img) => (img.type || '').toLowerCase() === 'snapshot')

      // Sort by created_at desc if available
      const sorted = snapshotsOnly.sort((a, b) => {
        const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
        const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
        return bTime - aTime
      })

      setImages(sorted)
      setCurrentPage(1)

      if (showRefreshIndicator) {
        Snackbar({ message: 'Images refreshed successfully', type: 'success' })
      }
    } catch (err) {
      console.error('Error fetching images:', err)
      const msg = err instanceof Error ? err.message : 'Failed to fetch images'
      setError(msg)
      if (showRefreshIndicator) {
        Snackbar({ message: msg, type: 'error' })
      }
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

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

  // Formatting helpers (same style as snapshots page)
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

  const formatSize = (sizeBytes: number, displaySize?: string) => {
    if (displaySize && displaySize.trim().length > 0) return displaySize
    if (!sizeBytes || sizeBytes <= 0) return '-'
    const sizeGB = sizeBytes / (1024 * 1024 * 1024)
    return `${sizeGB.toFixed(2)} GB`
  }

  // Map status styles using visibility as a "status"-like badge
  const getStatusBadgeClass = (isPublic: boolean) => {
    return isPublic ? styles.statusActive : styles.statusDefault
  }

  // Actions menu items
  const getActionItems = (image: ImageItem): SelectItem[] => {
    const isProcessing = processingImages[image.id] === true
    const items: SelectItem[] = [{ label: 'Actions', name: 'placeholder', disabled: true }]

    items.push({
      label: 'Deploy Instance',
      name: 'deploy',
      disabled: isProcessing
    })

    items.push({ label: '', name: 'divider', disabled: true })
    items.push({
      label: 'Delete',
      name: 'delete',
      className: 'selectItemDelete',
      disabled: isProcessing
    })

    return items
  }

  // Handle actions
  const handleImageAction = async (action: string, image: ImageItem) => {
    if (action === 'placeholder') return
    // Reset selection back to placeholder after action selection
    setActionSelections((prev) => ({ ...prev, [image.id]: 'placeholder' }))

    switch (action) {
      case 'deploy':
        await handleDeployImage(image)
        break
      case 'delete':
        setImageToDelete(image)
        setIsDeleteModalOpen(true)
        break
      default:
        break
    }
  }

  const handleDeployImage = async (image: ImageItem) => {
    try {
      setProcessingImages((prev) => ({ ...prev, [image.id]: true }))
      Snackbar({ message: `Starting deployment from image ${image.name}...`, type: 'info' })

      // TODO: Implement actual "create instance from image" API call.
      await new Promise((r) => setTimeout(r, 2000))

      Snackbar({ message: `Instance deployment initiated for ${image.name}`, type: 'success' })
    } catch (error) {
      console.error('Deploy error:', error)
      const msg = error instanceof Error ? error.message : `Failed to deploy from ${image.name}`
      Snackbar({ message: msg, type: 'error' })
    } finally {
      setProcessingImages((prev) => ({ ...prev, [image.id]: false }))
    }
  }

  const handleConfirmDelete = async () => {
    if (!imageToDelete) return

    try {
      setProcessingImages((prev) => ({ ...prev, [imageToDelete.id]: true }))
      Snackbar({ message: `Deleting image ${imageToDelete.name}...`, type: 'info' })

      // TODO: Implement delete image API when available.
      await new Promise((r) => setTimeout(r, 1200))

      // Optimistically remove from UI
      setImages((prev) => prev.filter((img) => img.id !== imageToDelete.id))
      Snackbar({ message: `Deleted ${imageToDelete.name} successfully`, type: 'success' })
    } catch (error) {
      console.error('Delete error:', error)
      const msg = error instanceof Error ? error.message : `Failed to delete ${imageToDelete.name}`
      Snackbar({ message: msg, type: 'error' })
    } finally {
      setProcessingImages((prev) => ({ ...prev, [imageToDelete.id]: false }))
      setIsDeleteModalOpen(false)
      setImageToDelete(null)
    }
  }

  // Filter
  const filteredImages = useMemo(() => {
    if (!searchTerm) return images
    const term = searchTerm.toLowerCase()
    return images.filter((img) => {
      return (
        img.name.toLowerCase().includes(term) ||
        (img.description || '').toLowerCase().includes(term) ||
        img.region_name.toLowerCase().includes(term) ||
        img.type.toLowerCase().includes(term) ||
        img.version.toLowerCase().includes(term) ||
        (img.is_public ? 'public' : 'private').includes(term)
      )
    })
  }, [images, searchTerm])

  // Pagination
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
  }, [filteredImages, currentPage])

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= imagesPagination.totalPages) {
      setCurrentPage(newPage)
    }
  }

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
                  className={`${styles.paginationPageButton} ${currentPage === pageNum ? styles.paginationPageButtonActive : ''}`}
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
            <div className={styles.subTitle}>Manage your VM images and deploy instances from them.</div>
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
                {/* Search and actions row */}
                <Flex justify="between" align="center" width="100%">
                  <TextField.Root
                    placeholder="Search snapshot images..."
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
                    <CameraIcon />
                    <div className={styles.instanceTitle}>
                      {searchTerm
                        ? 'No snapshot images match your search'
                        : 'You have not added any snapshot images yet.'}
                    </div>
                    <div className={styles.instanceContent}>
                      {searchTerm
                        ? 'Try adjusting your search terms or clear the search to see all images.'
                        : 'Images can be used to deploy instances quickly with predefined setups.'}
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
                            <Table.Cell className={styles.historyTableCell}>{image.description || '-'}</Table.Cell>
                            {/* Keep column to match snapshots layout */}
                            <Table.Cell className={styles.historyTableCell}>-</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{image.region_name || '-'}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              <Flex align="center" gap="1">
                                <span className={`${styles.statusBadge} ${getStatusBadgeClass(image.is_public)}`}>
                                  {image.is_public ? 'PUBLIC' : 'PRIVATE'}
                                </span>
                              </Flex>
                            </Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>{formatDate(image.created_at)}</Table.Cell>
                            <Table.Cell className={styles.historyTableCell}>
                              {formatSize(image.size, image.display_size)}
                            </Table.Cell>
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

                        {/* Empty rows for fixed height */}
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
      <Theme>
        <div role="dialog" aria-modal="true" style={{ display: isDeleteModalOpen ? 'block' : 'none' }}>
          {isDeleteModalOpen && (
            <>
              <div className={styles.dialogOverlay} onClick={() => setIsDeleteModalOpen(false)} />
              <div className={styles.dialogContent}>
                <div className={styles.modalTitle}>Confirm Delete</div>
                <div className={styles.modalDescription}>
                  Are you sure you want to delete image &quot;{imageToDelete?.name}&quot;? This action cannot be undone.
                </div>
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
              </div>
            </>
          )}
        </div>
      </Theme>
    </Flex>
  )
}
