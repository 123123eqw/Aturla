import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { getSessionWithLock, getUserWithLock } from '@/lib/supabase-lock'
import { Button } from '@/shared/components/ui/button'
import { Loader2, CheckCircle, XCircle, Mail } from 'lucide-react'
import { toast } from 'sonner'

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('Memverifikasi email Anda...')

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Check if this is an email confirmation link
        const type = searchParams.get('type')
        const token = searchParams.get('token')
        const error = searchParams.get('error')
        const errorDescription = searchParams.get('error_description')

        // Handle errors from URL
        if (error) {
          console.error('Auth callback error:', error, errorDescription)
          setStatus('error')
          setMessage(errorDescription || 'Terjadi kesalahan saat verifikasi')
          return
        }

        // Handle OAuth redirect (Google login) — hash contains access_token
        const hash = window.location.hash
        if (hash.includes('access_token')) {
          setMessage('Memproses login Google...')
          
          // Supabase client automatically extracts tokens from hash via onAuthStateChange.
          // Wait for session to be established (max 5 seconds).
          let attempts = 0
          while (attempts < 10) {
            await new Promise(resolve => setTimeout(resolve, 500))
            const { data } = await getSessionWithLock()
            if (data.session) {
              // Clean up URL hash
              window.history.replaceState(null, '', window.location.pathname)
              toast.success('Login berhasil!')
              navigate('/dashboard')
              return
            }
            attempts++
          }
          
          // If we get here, session was never established
          setStatus('error')
          setMessage('Gagal memproses login Google. Silakan coba lagi.')
          return
        }

        // Check if this is password recovery
        if (type === 'recovery') {
          // Password recovery - verify session and redirect to reset-password
          const { data, error: sessionError } = await getSessionWithLock()
          
          if (sessionError) {
            console.error('Session error:', sessionError)
            setStatus('error')
            setMessage('Gagal memproses link reset password. Silakan coba lagi.')
            return
          }

          if (data.session) {
            // Session established, redirect to reset password page
            toast.success('Silakan buat password baru Anda')
            navigate('/reset-password')
            return
          }
          
          // Try to get user from URL hash (access_token from recovery link)
          const hash = window.location.hash
          if (hash.includes('access_token') || hash.includes('refresh_token')) {
            // Supabase client automatically extracts tokens from hash
            // Wait a moment for session to be established
            await new Promise(resolve => setTimeout(resolve, 500))
            
            const { data: refreshData } = await getSessionWithLock()
            if (refreshData.session) {
              toast.success('Silakan buat password baru Anda')
              navigate('/reset-password')
              return
            }
            
            setStatus('error')
            setMessage('Token tidak valid atau sudah kadaluarsa. Silakan minta link reset password baru.')
            return
          }
          
          setStatus('error')
          setMessage('Link reset password tidak valid. Silakan minta link baru.')
          return
        }

        // Check if this is email confirmation
        if (type === 'signup' || type === 'email_change') {
          // Try to exchange the code for a session
          const { data, error: sessionError } = await getSessionWithLock()
          
          if (sessionError) {
            console.error('Session error:', sessionError)
            setStatus('error')
            setMessage('Gagal memverifikasi email. Silakan coba lagi.')
            return
          }

          if (data.session) {
            setStatus('success')
            setMessage('Email berhasil diverifikasi! Silakan login.')
            toast.success('Email terverifikasi!')
          } else {
            // Try to get user from URL hash (for recovery/confirmation)
            const hash = window.location.hash
            if (hash.includes('access_token')) {
              const { data: userData, error: userError } = await getUserWithLock()
              
              if (userError) {
                setStatus('error')
                setMessage('Token tidak valid atau sudah kadaluarsa.')
                return
              }

              if (userData.user) {
                setStatus('success')
                setMessage('Email berhasil diverifikasi! Akun Anda sudah aktif.')
                toast.success('Verifikasi berhasil!')
              }
            } else {
              setStatus('success')
              setMessage('Email berhasil diverifikasi! Silakan login.')
            }
          }
        } else {
          // For other auth callbacks (like OAuth)
          const { data, error: sessionError } = await getSessionWithLock()
          
          if (sessionError) {
            setStatus('error')
            setMessage('Gagal memproses autentikasi')
            return
          }

          if (data.session) {
            navigate('/dashboard')
            return
          }
        }
      } catch (err) {
        console.error('Callback error:', err)
        setStatus('error')
        setMessage('Terjadi kesalahan saat memproses verifikasi')
      }
    }

    handleAuthCallback()
  }, [searchParams, navigate])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-slate-900 dark:to-slate-800">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-8 text-center">
          {status === 'loading' && (
            <>
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-primary/10 flex items-center justify-center">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
              </div>
              <h1 className="text-2xl font-bold mb-2">Memverifikasi...</h1>
              <p className="text-muted-foreground">{message}</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
              <h1 className="text-2xl font-bold mb-2 text-green-600 dark:text-green-400">
                Verifikasi Berhasil!
              </h1>
              <p className="text-muted-foreground mb-6">{message}</p>
              <div className="space-y-3">
                <Button 
                  onClick={() => navigate('/login')} 
                  className="w-full"
                >
                  Login Sekarang
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => navigate('/')} 
                  className="w-full"
                >
                  Ke Beranda
                </Button>
              </div>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <XCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
              </div>
              <h1 className="text-2xl font-bold mb-2 text-red-600 dark:text-red-400">
                Verifikasi Gagal
              </h1>
              <p className="text-muted-foreground mb-6">{message}</p>
              <div className="space-y-3">
                <Button 
                  onClick={() => navigate('/login')} 
                  variant="outline"
                  className="w-full"
                >
                  Ke Halaman Login
                </Button>
                <Button 
                  onClick={() => window.location.reload()} 
                  className="w-full"
                >
                  Coba Lagi
                </Button>
              </div>
            </>
          )}

          <div className="mt-6 pt-6 border-t border-border">
            <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
              <Mail className="w-4 h-4" />
              Tidak menerima email? Cek folder spam/junk
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// Also export as named export for compatibility
export { AuthCallbackPage }
