import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { supabase } from '@/lib/supabase'
import { getSessionWithLock } from '@/lib/supabase-lock'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Lock, ArrowLeft, CheckCircle, KeyRound, XCircle } from 'lucide-react'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [validating, setValidating] = useState(true)
  const [isValid, setIsValid] = useState(true)

  // Check if user has valid recovery token in URL
  useEffect(() => {
    const checkSession = async () => {
      try {
        // First check if there's an access_token in hash (from recovery link)
        const hash = window.location.hash
        const hasToken = hash.includes('access_token') || hash.includes('refresh_token')
        
        // Wait briefly for Supabase to auto-process hash tokens
        if (hasToken) {
          await new Promise(resolve => setTimeout(resolve, 500))
        }
        
        const { data, error } = await getSessionWithLock()
        
        if (error) {
          console.error('Session error:', error)
          setIsValid(false)
          toast.error('Link reset tidak valid atau sudah kadaluarsa')
        } else if (!data.session) {
          // No valid session
          setIsValid(false)
          toast.error('Link reset tidak valid atau sudah kadaluarsa. Silakan minta link baru.')
        } else {
          // Valid session - user can reset password
          setIsValid(true)
        }
      } catch (err) {
        console.error('Check session error:', err)
        setIsValid(false)
        toast.error('Terjadi kesalahan saat memvalidasi link')
      }
      setValidating(false)
    }

    checkSession()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password !== confirmPassword) {
      toast.error('Password tidak cocok')
      return
    }

    if (password.length < 6) {
      toast.error('Password minimal 6 karakter')
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      })

      if (error) {
        toast.error(error.message || 'Gagal mengubah password')
        return
      }

      setSuccess(true)
      toast.success('Password berhasil diubah!')
      
      // Auto redirect after 3 seconds
      setTimeout(() => {
        navigate('/login')
      }, 3000)
    } catch (error) {
      toast.error('Terjadi kesalahan saat mengubah password')
    } finally {
      setLoading(false)
    }
  }

  if (validating) {
    return (
      <>
        <Helmet>
          <title>Reset Password | Zuxop Store</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-slate-900 dark:to-slate-800">
          <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Memvalidasi link...</p>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Helmet>
        <title>Reset Password | Zuxop Store</title>
        <meta name="description" content="Buat password baru untuk akun Zuxop Store Anda." />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href="https://zuxop.com/reset-password" />
      </Helmet>
      <div className="min-h-screen flex">
      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700">
        <div className="absolute top-0 left-0 w-full h-full">
          <div className="absolute top-16 right-10 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute bottom-24 left-10 w-80 h-80 bg-purple-400/10 rounded-full blur-3xl" />
        </div>
        
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-16 w-full">
          <Link to="/" className="font-display text-3xl font-black text-white mb-2 tracking-tight">
            ZUXOP STORE
          </Link>
          <p className="text-purple-100/80 text-lg mb-12">Buat Password Baru</p>
          
          <div className="space-y-8">
            {[
              { icon: KeyRound, title: 'Password Baru', desc: 'Pastikan password kuat dan mudah diingat' },
              { icon: Lock, title: 'Keamanan', desc: 'Jangan bagikan password dengan siapapun' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">{title}</h3>
                  <p className="text-purple-200/70 text-sm">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-background relative">
        <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="w-full max-w-[420px] px-6 sm:px-8">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group">
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            Kembali ke Login
          </Link>

          <div className="mb-8">
            <Link to="/" className="lg:hidden font-display text-2xl font-black bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent mb-6 block tracking-tight">
              ZUXOP STORE
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Reset Password
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Masukkan password baru Anda
            </p>
          </div>

          {!isValid ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-red-600 dark:text-red-400">Link Tidak Valid</h3>
              <p className="text-muted-foreground text-sm mb-6">
                Link reset password tidak valid atau sudah kadaluarsa. Silakan minta link baru.
              </p>
              <div className="space-y-3">
                <Link to="/forgot-password">
                  <Button className="w-full">
                    Minta Link Baru
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" className="w-full">
                    Kembali ke Login
                  </Button>
                </Link>
              </div>
            </div>
          ) : success ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Password Berhasil Diubah!</h3>
              <p className="text-muted-foreground text-sm mb-6">
                Password Anda telah berhasil diperbarui. Silakan login dengan password baru.
              </p>
              <Link to="/login">
                <Button className="w-full">
                  Login Sekarang
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">Password Baru</Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimal 6 karakter"
                    className="pl-10 h-12 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">Konfirmasi Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Ulangi password"
                    className="pl-10 h-12 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 rounded-xl font-semibold text-sm bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 transition-all shadow-lg shadow-violet-500/20 hover:shadow-violet-500/30" 
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Ingat password?{' '}
            <Link to="/login" className="font-semibold text-primary hover:text-primary/80 transition-colors">
              Login Sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
    </>
  )
}
