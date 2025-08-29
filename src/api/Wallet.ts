import axios, { type AxiosResponse } from 'axios'

const API_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL
const getAuthToken = () => localStorage.getItem('authToken')

export interface WalletNonceResponse {
  nonce: string
}

export interface WalletBindRequest {
  address: string
  signature: string
}

export interface WalletBindResponse {
  message: string
  wallet_address: string
}

/**
 * Requests a nonce for wallet signature verification
 * @returns Promise containing the nonce string
 */
export const requestWalletNonce = async (): Promise<WalletNonceResponse> => {
  try {
    const url = `${API_URL}/wallet/nonce`
    const token = getAuthToken()

    const result: AxiosResponse<WalletNonceResponse> = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Wallet nonce request error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string } | undefined
        const errorMessage = errorData?.message || 'Failed to request wallet nonce'

        if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to perform this action.")
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to request wallet nonce')
    } else {
      throw new Error('An unexpected error occurred')
    }
  }
}

/**
 * Binds a wallet address to the user account using signature verification
 * @param data - Object containing wallet address and signature
 * @returns Promise containing the bind response with wallet address
 */
export const bindWallet = async (data: WalletBindRequest): Promise<WalletBindResponse> => {
  try {
    const url = `${API_URL}/wallet/bind`
    const token = getAuthToken()

    const result: AxiosResponse<WalletBindResponse> = await axios.post(url, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })

    return result.data
  } catch (error: unknown) {
    console.error('Wallet bind error:', error instanceof Error ? error.message : 'Unknown error')

    if (axios.isAxiosError(error)) {
      if (error.response) {
        const statusCode = error.response.status
        const errorData = error.response.data as { message?: string } | undefined
        const errorMessage = errorData?.message || 'Failed to bind wallet'

        if (statusCode === 400) {
          throw new Error(`Invalid request: ${errorMessage}`)
        } else if (statusCode === 401) {
          throw new Error('Authentication required. Please log in again.')
        } else if (statusCode === 403) {
          throw new Error("You don't have permission to perform this action.")
        } else if (statusCode === 409) {
          throw new Error('Wallet address is already bound to another account.')
        } else if (statusCode >= 500) {
          throw new Error('Server error. Please try again later.')
        } else {
          throw new Error(errorMessage)
        }
      } else if (error.request) {
        throw new Error('No response from server. Please check your connection.')
      } else {
        throw new Error(`Request error: ${error.message}`)
      }
    } else if (error instanceof Error) {
      throw new Error(error.message || 'Failed to bind wallet')
    } else {
      throw new Error('An unexpected error occurred')
    }
  }
}
