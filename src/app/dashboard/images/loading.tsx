import { Flex } from '@radix-ui/themes'
import LoadingSpinner from '@/components/loading/LoadingSpinner'

export default function Loading() {
  return (
    <Flex direction="column" gap="4" p="6" align="center" justify="center" style={{ minHeight: '400px' }}>
      <LoadingSpinner />
    </Flex>
  )
}
