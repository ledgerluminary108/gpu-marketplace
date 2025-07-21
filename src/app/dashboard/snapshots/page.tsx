'use client'
import { useEffect, useState } from 'react'
import { Flex, Text } from '@radix-ui/themes'
import Link from 'next/link'
import { Breadcrumb } from '@/components/breadCrumbs/BreadCrumb'
import { Button } from '@/components/button/Button'
import { Card } from '@/components/card/Card'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import LoadingSpinner from '@/components/loading/LoadingSpinner'
import styles from './page.module.css'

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
}

const SnapshotsPage = () => {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchSnapshots()
  }, [])

  const fetchSnapshots = async () => {
    try {
      setIsLoading(true)
      // TODO: Replace with actual API call
      // const response = await fetch('/api/snapshots', {
      //   headers: {
      //     'Authorization': `Bearer ${localStorage.getItem('authToken')}`
      //   }
      // })
      // const data = await response.json()

      // Mock data for now
      const mockSnapshots: Snapshot[] = [
        {
          id: 'snap-1',
          name: 'ML Training Snapshot',
          description: 'Snapshot of ML training environment',
          instanceId: 'inst-1',
          instanceName: 'ml-training-gpu',
          size: 50,
          status: 'available',
          createdAt: '2024-01-15T10:30:00Z',
          region: 'us-west-2'
        },
        {
          id: 'snap-2',
          name: 'Development Environment',
          description: 'Development setup with CUDA toolkit',
          instanceId: 'inst-2',
          instanceName: 'dev-gpu-instance',
          size: 25,
          status: 'creating',
          createdAt: '2024-01-16T14:20:00Z',
          region: 'us-east-1'
        }
      ]

      setSnapshots(mockSnapshots)
    } catch (err) {
      setError('Failed to fetch snapshots')
      console.error('Error fetching snapshots:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!confirm('Are you sure you want to delete this snapshot? This action cannot be undone.')) {
      return
    }

    try {
      // TODO: Replace with actual API call
      // await fetch(`/api/snapshots/${snapshotId}`, {
      //   method: 'DELETE',
      //   headers: {
      //     'Authorization': `Bearer ${localStorage.getItem('authToken')}`
      //   }
      // })

      setSnapshots((prev) => prev.filter((snapshot) => snapshot.id !== snapshotId))
    } catch (err) {
      console.error('Error deleting snapshot:', err)
      setError('Failed to delete snapshot')
    }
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
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatSize = (sizeGB: number) => {
    return `${sizeGB} GB`
  }

  const breadcrumbItems = [{ name: 'Dashboard', href: '/dashboard' }, { name: 'Snapshots' }]

  if (isLoading) {
    return (
      <Flex direction="column" gap="4" p="6">
        <Breadcrumb items={breadcrumbItems} />
        <LoadingSpinner />
      </Flex>
    )
  }

  return (
    <Flex direction="column" gap="4" p="6">
      <Breadcrumb items={breadcrumbItems} />

      <Flex justify="between" align="center">
        <Flex direction="column" gap="2">
          <Text size="6" weight="bold">
            Snapshots
          </Text>
          <Text size="3" color="gray">
            Manage your instance snapshots and backups
          </Text>
        </Flex>

        <Button variant="black" name="Create from Instance" asLink href="/dashboard/instances" />
      </Flex>

      {error && (
        <div className={styles.errorMessage}>
          <DynamicSvgIcon iconName="alert-circle" height={16} />
          {error}
        </div>
      )}

      {snapshots.length === 0 ? (
        <Card className={styles.emptyState}>
          <Flex direction="column" align="center" gap="4" p="8">
            <DynamicSvgIcon iconName="disk" height={48} className={styles.emptyIcon} />
            <Text size="5" weight="medium">
              No snapshots found
            </Text>
            <Text size="3" color="gray" align="center">
              Create snapshots of your instances to save their current state and create backups.
            </Text>
            <Button variant="black" name="View Instances" asLink href="/dashboard/instances" />
          </Flex>
        </Card>
      ) : (
        <div className={styles.snapshotsGrid}>
          {snapshots.map((snapshot) => (
            <Card key={snapshot.id} className={styles.snapshotCard}>
              <Flex direction="column" gap="4" p="4">
                <Flex justify="between" align="start">
                  <Flex direction="column" gap="2">
                    <Link href={`/dashboard/snapshots/${snapshot.id}`}>
                      <Text size="4" weight="medium" className={styles.snapshotName}>
                        {snapshot.name}
                      </Text>
                    </Link>
                    {snapshot.description && (
                      <Text size="2" color="gray">
                        {snapshot.description}
                      </Text>
                    )}
                  </Flex>

                  <div className={styles.statusBadge} style={{ backgroundColor: getStatusColor(snapshot.status) }}>
                    {snapshot.status}
                  </div>
                </Flex>

                <Flex direction="column" gap="2">
                  <Flex justify="between">
                    <Text size="2" color="gray">
                      Instance:
                    </Text>
                    <Text size="2">{snapshot.instanceName}</Text>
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
                </Flex>

                <Flex gap="2" mt="2">
                  <Button variant="gray" name="View" asLink href={`/dashboard/snapshots/${snapshot.id}`} />

                  <Button
                    variant="gray"
                    name="Delete"
                    onClick={() => handleDeleteSnapshot(snapshot.id)}
                    disabled={snapshot.status === 'deleting'}
                  />
                </Flex>
              </Flex>
            </Card>
          ))}
        </div>
      )}
    </Flex>
  )
}

export default SnapshotsPage
