import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '@/features/auth'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Mail, Lock, ArrowLeft, Shield, Zap, Headphones } from 'lucide-react'
import { Turnstile } from '@marsidev/react-turnstile'
import type { TurnstileInstance } from '@marsidev/react-turnstile'
import { useTranslation } from 'react-i18next'

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
)

export default function LoginPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [socialLoading, setSocialLoading] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string>('')
  const turnstileRef = useRef<TurnstileInstance>(null)
  const turnstileKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim()
  const isDev = import.meta.env.DEV
  // Nonaktifkan turnstile di localhost/dev, aktifkan hanya di production
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  const isProduction = !isDev && !isLocalhost
  // Require token hanya di production dengan site key yang valid
  const requireTurnstile = !!turnstileKey && isProduction
  // Show widget hanya di production
  const showTurnstile = !!turnstileKey && isProduction
  const { signIn, signInWithGoogle, user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  // Redirect if already logged in - check immediately and on auth state change
  useEffect(() => {
    if (!authLoading && user) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, authLoading, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validasi turnstile hanya di production
    if (requireTurnstile && !turnstileToken) {
      toast.error(t('auth.captchaRequired', 'Harap verifikasi keamanan terlebih dahulu (Captcha)'))
      return
    }

    setLoading(true)

    try {
      // Kirim turnstileToken jika tersedia (Supabase Auth memerlukannya saat captcha protection aktif)
      const { error } = await signIn(email, password, turnstileToken || undefined)
      
      if (error) {
        toast.error((error as { message?: string })?.message || t('auth.loginFailed', 'Login gagal'))
        // Reset Turnstile after error to get fresh token
        turnstileRef.current?.reset()
        setTurnstileToken('')
        setLoading(false)
        return
      }

      toast.success(t('auth.loginSuccess', 'Login berhasil!'))
      // Navigation handled by useEffect when auth state is fully loaded
    } catch (error) {
      toast.error(t('common.error', 'Terjadi kesalahan'))
      // Reset Turnstile after error
      turnstileRef.current?.reset()
      setTurnstileToken('')
      setLoading(false)
    }
  }

  const handleSocialLogin = async (provider: 'google') => {
    setSocialLoading(provider)
    try {
      const { error } = await signInWithGoogle()

      if (error) {
        toast.error((error as { message?: string })?.message || t('auth.socialLoginFailed', { provider }))
      }
    } catch (error) {
      toast.error(t('common.error', 'Terjadi kesalahan'))
    } finally {
      setSocialLoading(null)
    }
  }

  return (
    <>
      <Helmet>
        <title>{t('seo.loginTitle')}</title>
        <meta name="description" content={t('seo.loginDesc', 'Masuk ke akun Zuxop Store Anda untuk mengakses pesanan, wallet, ZUX Coin, dan fitur eksklusif.')} />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href="https://zuxop.com/login" />
      </Helmet>
      <div className="min-h-screen flex">
      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700">
        {/* Decorative Elements */}
        <div className="absolute top-0 left-0 w-full h-full">
          <div className="absolute top-20 left-10 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-400/5 rounded-full blur-3xl" />
        </div>

        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
        
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-16 w-full">
          <Link to="/" className="font-display text-3xl font-black text-white mb-2 tracking-tight">
            ZUXOP STORE
          </Link>
          <p className="text-blue-100/80 text-lg mb-12">{t('auth.tagline', 'Platform Berlangganan Digital Terpercaya')}</p>
          
          <div className="space-y-8">
            {[
              { icon: Shield, title: t('auth.securePayment'), desc: t('auth.securePaymentDesc') },
              { icon: Zap, title: t('auth.instantDelivery'), desc: t('auth.instantDeliveryDesc') },
              { icon: Headphones, title: t('auth.support24_7'), desc: t('auth.support24_7Desc') },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-sm">{title}</h3>
                  <p className="text-blue-200/70 text-sm">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-16 pt-8 border-t border-white/10">
            <p className="text-blue-200/50 text-xs">&copy; 2026 ZUXOP STORE. {t('footer.rights')}</p>
          </div>
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-background relative">
        {/* Subtle background glow */}
        <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="w-full max-w-[420px] px-6 sm:px-8">
          {/* Back button */}
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group">
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            {t('auth.backToHome')}
          </Link>

          {/* Header */}
          <div className="mb-8">
            {/* Mobile logo */}
            <Link to="/" className="lg:hidden font-display text-2xl font-black bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent mb-6 block tracking-tight">
              ZUXOP STORE
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              {t('auth.welcomeBack')}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          {/* Google Login */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 rounded-xl border-border/80 hover:bg-secondary/80 hover:border-border transition-all text-sm font-medium"
            onClick={() => handleSocialLogin('google')}
            disabled={socialLoading !== null}
          >
            {socialLoading === 'google' ? (
              <Loader2 className="mr-2.5 h-4 w-4 animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            <span className="ml-2.5">{t('auth.googleLogin')}</span>
          </Button>

          {/* Divider */}
          <div className="relative my-7">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border/60" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-xs text-muted-foreground uppercase tracking-wider">{t('auth.dividerText')}</span>
            </div>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">{t('auth.email')}</Label>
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

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium">{t('auth.password')}</Label>
                <Link to="/forgot-password" className="text-xs text-primary hover:text-primary/80 transition-colors">
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t('auth.passwordPlaceholder', 'Masukkan password')}
                  className="pl-10 h-12 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              {loading ? t('auth.processing') : t('auth.loginButton')}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-semibold text-primary hover:text-primary/80 transition-colors">
              {t('auth.registerNow')}
            </Link>
          </p>
        </div>
      </div>
    </div>
    </>
  )
}
