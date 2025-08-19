'use client'
import { useState } from 'react'
import { Flex } from '@radix-ui/themes'
import { requestWalletNonce, bindWallet } from '@/api/Wallet'
import DynamicSvgIcon from '@/components/icons/DynamicSvgIcon'
import { useUser } from '@/context/UserContext'
import styles from './WalletConnect.module.css'

const WalletIcon = () => <DynamicSvgIcon height={20} className="rounded-none" iconName="wallet-icon" />
const CopyIcon = () => <DynamicSvgIcon height={16} className="rounded-none" iconName="copy-icon" />

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
  isMetaMask?: boolean
}

interface WalletError {
  message: string
  code?: number
}

declare global {
  interface Window {
    ethereum?: EthereumProvider
  }
}

export const WalletConnect = () => {
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const { user, refreshUser } = useUser()

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('[v0] Failed to copy to clipboard:', err)
    }
  }

  const connectWallet = async () => {
    try {
      setIsConnecting(true)
      setError(null)

      // Check if MetaMask is installed
      if (!window.ethereum) {
        throw new Error('MetaMask is not installed. Please install MetaMask to connect your wallet.')
      }

      // Request account access
      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts'
      })) as string[]

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found. Please make sure your wallet is unlocked.')
      }

      const address = accounts[0]

      // Request nonce from backend
      const { nonce } = await requestWalletNonce()

      // Create message to sign
      const message = `Linking wallet. Nonce: ${nonce}`

      // Request signature from user
      const signature = (await window.ethereum.request({
        method: 'personal_sign',
        params: [message, address]
      })) as string

      // Bind wallet to user account
      await bindWallet({ address, signature })

      // Refresh user data to get updated wallet info
      await refreshUser()

      console.log('[v0] Wallet connected successfully:', address)
    } catch (err) {
      console.error('[v0] Wallet connection error:', err)
      const errorMessage = (err as WalletError).message || 'Failed to connect wallet'
      setError(errorMessage)
    } finally {
      setIsConnecting(false)
    }
  }

  const disconnectWallet = async () => {
    // Note: This would require a backend endpoint to clear the wallet address
    // For now, we'll just refresh the user data
    console.log('[v0] Disconnect wallet requested')
    setError('Wallet disconnection not implemented yet')
  }

  if (user?.wallet_address) {
    return (
      <div className={styles.walletConnected}>
        <div className={styles.walletHeader}>
          <Flex align="center" gap="2">
            <div className={styles.walletIconContainer}>
              <WalletIcon />
            </div>
            <div className={styles.walletStatus}>
              <div className={styles.statusIndicator}></div>
              <span className={styles.statusText}>Connected</span>
            </div>
          </Flex>
          <button onClick={disconnectWallet} className={styles.disconnectButton} title="Disconnect Wallet">
            ×
          </button>
        </div>

        <div className={styles.walletAddressContainer}>
          <div className={styles.addressLabel}>Wallet Address</div>
          <div className={styles.addressRow}>
            <span className={styles.walletAddress}>
              {`${user.wallet_address.slice(0, 8)}...${user.wallet_address.slice(-6)}`}
            </span>
            <button
              onClick={() => copyToClipboard(user.wallet_address!)}
              className={styles.copyButton}
              title={copied ? 'Copied!' : 'Copy address'}
            >
              {copied ? '✓' : <CopyIcon />}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.walletConnect}>
      <button onClick={connectWallet} disabled={isConnecting} className={styles.connectButton}>
        <Flex align="center" gap="3" justify="center">
          <div className={styles.connectIconContainer}>
            <WalletIcon />
          </div>
          <div className={styles.connectText}>
            <div className={styles.connectLabel}>{isConnecting ? 'Connecting...' : 'Connect Wallet'}</div>
            <div className={styles.connectSubtext}>
              {isConnecting ? 'Please check MetaMask' : 'Link your crypto wallet'}
            </div>
          </div>
        </Flex>
      </button>
      {error && <div className={styles.errorMessage}>{error}</div>}
    </div>
  )
}
