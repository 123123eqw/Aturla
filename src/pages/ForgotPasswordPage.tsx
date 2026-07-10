import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { supabase } from '@/lib/supabase'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Mail, ArrowLeft, CheckCircle, KeyRound } from 'lucide-react'
import { Turnstile } from '@marsidev/react-turnstile'
import type { TurnstileInstance } from '@marsidev/react-turnstile'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string>('')
  const turnstileRef = useRef<TurnstileInstance>(null)
  const turnstileKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim()
  const isDev = import.meta.env.DEV
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  const isProduction = !isDev && !isLocalhost
  const requireTurnstile = !!turnstileKey && isProduction
  const showTurnstile = !!turnstileKey && isProduction

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!email) {
      toast.error('Masukkan email Anda')
      return
    }

    if (requireTurnstile && !turnstileToken) {
      toast.error('Harap verifikasi keamanan terlebih dahulu (Captcha)')
      return
    }

    setLoading(true)

    try {
      // Redirect to auth callback first, then to reset-password
      // Supabase will add type=recovery automatically
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?type=recovery&next=/reset-password`,
        // Always send captchaToken if available - Supabase Auth requires it when enabled
        ...(turnstileToken ? { captchaToken: turnstileToken } : {}),
      })

      if (error) {
        console.error('Reset password error:', error)
        toast.error(error.message || 'Gagal mengirim link reset password')
        // Reset Turnstile after error to get fresh token
        turnstileRef.current?.reset()
        setTurnstileToken('')
        return
      }

      setSent(true)
      toast.success('Link reset password telah dikirim ke email Anda!')
    } catch (error) {
      console.error('Reset password exception:', error)
      toast.error('Terjadi kesalahan saat mengirim email')
      // Reset Turnstile after error
      turnstileRef.current?.reset()
      setTurnstileToken('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Lupa Password | Zuxop Store</title>
        <meta name="description" content="Reset password akun Zuxop Store Anda. Kami akan mengirimkan link reset ke email Anda." />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href="https://zuxop.com/forgot-password" />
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
          <p className="text-purple-100/80 text-lg mb-12">Reset Password Anda</p>
          
          <div className="space-y-8">
            {[
              { icon: KeyRound, title: 'Aman & Terlindungi', desc: 'Link reset password hanya berlaku 24 jam' },
              { icon: Mail, title: 'Verifikasi Email', desc: 'Cek inbox atau folder spam Anda' },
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
              Lupa Password?
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Masukkan email Anda untuk menerima link reset password
            </p>
          </div>

          {sent ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Email Terkirim!</h3>
              <p className="text-muted-foreground text-sm mb-6">
                Link reset password telah dikirim ke <strong>{email}</strong>.
                Silakan cek inbox atau folder spam Anda.
              </p>
              <div className="space-y-3">
                <Button
                  variant="outline"
                  onClick={() => { setSent(false); setTurnstileToken(''); }}
                  className="w-full"
                >
                  Kirim ke Email Lain
                </Button>
                <Link to="/login">
                  <Button className="w-full">
                    Kembali ke Login
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@example.com"
                    className="pl-10 h-12 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {showTurnstile && (
                <div className="w-full flex justify-center py-2">
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={turnstileKey}
                    onSuccess={(token) => setTurnstileToken(token)}
                    onError={() => {
                      console.warn('[Turnstile] Error - allowing dev mode bypass')
                      if (isDev) setTurnstileToken('dev-bypass')
                    }}
                    options={{
                      theme: 'auto',
                      retry: 'never'
                    }}
                  />
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-12 rounded-xl font-semibold text-sm bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 transition-all shadow-lg shadow-violet-500/20 hover:shadow-violet-500/30"
                disabled={loading || (requireTurnstile && !turnstileToken)}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? 'Mengirim...' : 'Kirim Link Reset'}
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
