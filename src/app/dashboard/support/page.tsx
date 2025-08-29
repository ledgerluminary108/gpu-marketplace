'use client'
import { Flex } from '@radix-ui/themes'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import styles from './page.module.css'

const DocsIcon = () => <DynamicSvgIcon height={22} className="docs-none" iconName="docs-icon" />
const EmailIcon = () => <DynamicSvgIcon height={22} className="email-none" iconName="email-icon" />

/**
 * Support page component with docs and email support options
 */
const Support = () => {
  const handleEmailSupport = () => {
    window.location.href = 'mailto:it@rloop.org?subject=GPU Marketplace Support Request'
  }

  const handleDocsRedirect = () => {
    window.open('https://rloop-1.gitbook.io/rloop.org/documentation', '_blank')
  }

  return (
    <Flex className={styles.bg} direction="column">
      <Flex className={styles.header} p="4">
        <Flex justify="between" width="100%">
          <Flex direction="column">
            <div className={styles.headerTitle}>Support Center</div>
            <div className={styles.subTitle}>Get help with your GPU marketplace experience</div>
          </Flex>
        </Flex>
      </Flex>

      <Flex className={styles.content} p="4" gap="4" justify="center">
        <div className={styles.supportCard} onClick={handleDocsRedirect}>
          <div className={styles.cardIcon}>
            <DocsIcon />
          </div>
          <div className={styles.cardContent}>
            <h3>Documentation</h3>
            <p>Browse our comprehensive guides and tutorials</p>
            <div className={styles.cardLink}>Visit Documentation →</div>
          </div>
        </div>

        <div className={styles.supportCard} onClick={handleEmailSupport}>
          <div className={styles.cardIcon}>
            <EmailIcon />
          </div>
          <div className={styles.cardContent}>
            <h3>Email Support</h3>
            <p>Contact our support team directly</p>
            <div className={styles.cardEmail}>it@rloop.org</div>
          </div>
        </div>
      </Flex>
    </Flex>
  )
}

export default Support
