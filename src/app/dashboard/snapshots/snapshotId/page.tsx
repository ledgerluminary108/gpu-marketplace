'use client'
import { useEffect, useState, useCallback } from 'react'
import { Flex, Text } from '@radix-ui/themes'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { Breadcrumb } from '@/components/breadCrumbs/BreadCrumb'
import { Button } from '@/components/button/Button'
import { Card } from '@/components/card/Card'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import LoadingSpinner from '@/components/loading/LoadingSpinner'
import styles from './page.module.css'

interface SnapshotDetails {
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

const SnapshotDetailsPage = () => {
  const router = useRouter()
  const params = useParams()
  const snapshotId = params.snapshotId as string

  const [snapshot, setSnapshot] = useState<SnapshotDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchSnapshotDetails = useCallback(async () => {
    try {
      setIsLoading(true)
      // TODO: Replace with actual API call
      // const response = await fetch(`/api/snapshots/${snapshotId}`, {
      //   headers: {
      //     'Authorization': `Bearer ${localStorage.getItem('authToken')}`
      //   }
      // })
      // const data = await response.json()

      // Mock data for now
      const mockSnapshot: SnapshotDetails = {
        id: snapshotId,
        name: 'ML Training Snapshot',
        description: 'Snapshot of ML training environment with PyTorch and CUDA setup',
        instanceId: 'inst-1',
        instanceName: 'ml-training-gpu',
        size: 50,
        status: 'available',
        createdAt: '2024-01-15T10:30:00Z',
        region: 'us-west-2',
        encrypted: true,
        tags: {
          environment: 'production',
          project: 'ml-training',
          owner: 'data-team'
        },
        progress: 100
      }

      setSnapshot(mockSnapshot)
    } catch (err) {
      setError('Failed to fetch snapshot details')
      console.error('Error fetching snapshot details:', err)
    } finally {
      setIsLoading(false)
    }
  }, [snapshotId])

  useEffect(() => {
    fetchSnapshotDetails()
  }, [fetchSnapshotDetails])

  const handleDeleteSnapshot = async () => {
    if (!confirm('Are you sure you want to delete this snapshot? This action cannot be undone.')) {
      return
    }

    try {
      setIsDeleting(true)
      // TODO: Replace with actual API call
      // await fetch(`/api/snapshots/${snapshotId}`, {
      //   method: 'DELETE',
      //   headers: {
      //     'Authorization': `Bearer ${localStorage.getItem('authToken')}`
      //   }
      // })

      router.push('/dashboard/snapshots')
    } catch (err) {
      console.error('Error deleting snapshot:', err)
      setError('Failed to delete snapshot')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleCreateInstance = () => {
    router.push(`/dashboard/create-cluster?snapshotId=${snapshotId}`)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return '#10b981'
      case 'creating':
        return '#f59e0b'
      case 'deleting':
        return '#ef4444'
      case 'error':
        return '#dc2626'
      default:
        return '#6b7280'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatSize = (sizeGB: number) => {
    return `${sizeGB} GB`
  }

  const breadcrumbItems = [
    { name: 'Dashboard', href: '/dashboard' },
    { name: 'Snapshots', href: '/dashboard/snapshots' },
    { name: snapshot?.name || 'Loading...' }
  ]

  if (isLoading) {
    return (
      <Flex direction="column" gap="4" p="6">
        <Breadcrumb items={breadcrumbItems} />
        <LoadingSpinner />
      </Flex>
    )
  }

  if (error || !snapshot) {
    return (
      <Flex direction="column" gap="4" p="6">
        <Breadcrumb items={breadcrumbItems} />
        <Card className={styles.errorCard}>
          <Flex direction="column" align="center" gap="4" p="8">
            <DynamicSvgIcon iconName="alert-circle" height={48} className={styles.errorIcon} />
            <Text size="5" weight="medium">
              {error || 'Snapshot not found'}
            </Text>
            <Text size="3" color="gray" align="center">
              The snapshot you are looking for does not exist or has been deleted.
            </Text>
            <Button variant="black" name="Back to Snapshots" asLink href="/dashboard/snapshots" />
          </Flex>
        </Card>
      </Flex>
    )
  }

  return (
    <Flex direction="column" gap="6" p="6">
      <Breadcrumb items={breadcrumbItems} />

      <Flex justify="between" align="center">
        <Flex direction="column" gap="2">
          <Text size="6" weight="bold">
            {snapshot.name}
          </Text>
          {snapshot.description && (
            <Text size="3" color="gray">
              {snapshot.description}
            </Text>
          )}
        </Flex>

        <Flex gap="3">
          <Button
            variant="black"
            name="Create Instance"
            onClick={handleCreateInstance}
            disabled={snapshot.status !== 'available'}
          />
          <Button
            variant="gray"
            name={isDeleting ? 'Deleting...' : 'Delete'}
            onClick={handleDeleteSnapshot}
            disabled={isDeleting || snapshot.status === 'deleting'}
          />
        </Flex>
      </Flex>

      <div className={styles.detailsGrid}>
        <Card className={styles.overviewCard}>
          <Flex direction="column" gap="4" p="6">
            <Text size="4" weight="medium">
              Overview
            </Text>

            <Flex direction="column" gap="3">
              <Flex justify="between">
                <Text size="2" color="gray">
                  Status:
                </Text>
                <div className={styles.statusBadge} style={{ backgroundColor: getStatusColor(snapshot.status) }}>
                  {snapshot.status}
                </div>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Snapshot ID:
                </Text>
                <Text size="2" className={styles.monospace}>
                  {snapshot.id}
                </Text>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Size:
                </Text>
                <Text size="2">{formatSize(snapshot.size)}</Text>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Region:
                </Text>
                <Text size="2">{snapshot.region}</Text>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Created:
                </Text>
                <Text size="2">{formatDate(snapshot.createdAt)}</Text>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Encrypted:
                </Text>
                <Flex align="center" gap="1">
                  <DynamicSvgIcon
                    iconName={snapshot.encrypted ? 'shield-check' : 'alert-circle'}
                    height={14}
                    className={snapshot.encrypted ? styles.successIcon : styles.warningIcon}
                  />
                  <Text size="2">{snapshot.encrypted ? 'Yes' : 'No'}</Text>
                </Flex>
              </Flex>

              {snapshot.progress !== undefined && snapshot.status === 'creating' && (
                <Flex justify="between">
                  <Text size="2" color="gray">
                    Progress:
                  </Text>
                  <Text size="2">{snapshot.progress}%</Text>
                </Flex>
              )}
            </Flex>
          </Flex>
        </Card>

        <Card className={styles.sourceCard}>
          <Flex direction="column" gap="4" p="6">
            <Text size="4" weight="medium">
              Source Instance
            </Text>

            <Flex direction="column" gap="3">
              <Flex justify="between">
                <Text size="2" color="gray">
                  Instance Name:
                </Text>
                <Link href={`/dashboard/instances/${snapshot.instanceId}`}>
                  <Text size="2" className={styles.instanceLink}>
                    {snapshot.instanceName}
                  </Text>
                </Link>
              </Flex>

              <Flex justify="between">
                <Text size="2" color="gray">
                  Instance ID:
                </Text>
                <Text size="2" className={styles.monospace}>
                  {snapshot.instanceId}
                </Text>
              </Flex>
            </Flex>

            <Button
              variant="gray"
              name="View Instance"
              asLink
              href={`/dashboard/instances/${snapshot.instanceId}`}
              fullWidth
            />
          </Flex>
        </Card>

        {Object.keys(snapshot.tags).length > 0 && (
          <Card className={styles.tagsCard}>
            <Flex direction="column" gap="4" p="6">
              <Text size="4" weight="medium">
                Tags
              </Text>

              <Flex direction="column" gap="2">
                {Object.entries(snapshot.tags).map(([key, value]) => (
                  <Flex key={key} justify="between">
                    <Text size="2" color="gray">
                      {key}:
                    </Text>
                    <Text size="2">{value}</Text>
                  </Flex>
                ))}
              </Flex>
            </Flex>
          </Card>
        )}

        <Card className={styles.actionsCard}>
          <Flex direction="column" gap="4" p="6">
            <Text size="4" weight="medium">
              Actions
            </Text>

            <Flex direction="column" gap="3">
              <Button
                variant="black"
                name="Create Instance from Snapshot"
                onClick={handleCreateInstance}
                disabled={snapshot.status !== 'available'}
                fullWidth
              />

              <Button
                variant="gray"
                name="Copy Snapshot ID"
                onClick={() => navigator.clipboard.writeText(snapshot.id)}
                fullWidth
              />

              <Button
                variant="gray"
                name={isDeleting ? 'Deleting...' : 'Delete Snapshot'}
                onClick={handleDeleteSnapshot}
                disabled={isDeleting || snapshot.status === 'deleting'}
                fullWidth
              />
            </Flex>
          </Flex>
        </Card>
      </div>
    </Flex>
  )
}

export default SnapshotDetailsPage
