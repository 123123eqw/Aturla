import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '@/features/auth'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Mail, Lock, User, ArrowLeft, ShieldCheck, Sparkles, Clock, Smartphone } from 'lucide-react'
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

export default function RegisterPage() {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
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
  const { signUp, signInWithGoogle, user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  // Redirect if already logged in - check immediately and on auth state change
  useEffect(() => {
    if (!authLoading && user) {
      console.log('[Register] User detected, redirecting to dashboard')
      navigate('/dashboard', { replace: true })
    }
  }, [user, authLoading, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password !== confirmPassword) {
      toast.error(t('auth.passwordMatch'))
      return
    }

    if (password.length < 6) {
      toast.error(t('auth.passwordMin'))
      return
    }

    // Validasi turnstile hanya di production
    if (requireTurnstile && !turnstileToken) {
      toast.error(t('auth.captchaRequired', 'Harap verifikasi keamanan terlebih dahulu (Captcha)'))
      return
    }

    setLoading(true)

    try {
      // Validasi nomor WhatsApp
    if (!phone || phone.length < 10) {
      toast.error(t('auth.phoneMin', 'Nomor WhatsApp minimal 10 digit'))
      setLoading(false)
      return
    }

    // Format nomor WhatsApp (hapus spasi dan awalan 0 jika ada)
    const formattedPhone = phone.replace(/\s/g, '').replace(/^0/, '62')

    // Kirim turnstileToken jika tersedia (Supabase Auth memerlukannya saat captcha protection aktif)
      const { error } = await signUp(email, password, name, formattedPhone, turnstileToken || undefined)
      
      if (error) {
        toast.error((error as { message?: string })?.message || t('auth.registerFailed', 'Registrasi gagal'))
        // Reset Turnstile after error to get fresh token
        turnstileRef.current?.reset()
        setTurnstileToken('')
        return
      }

      toast.success(t('auth.registerSuccess', 'Registrasi berhasil! Silakan cek email untuk verifikasi.'))
      navigate('/login')
    } catch (error) {
      toast.error(t('common.error', 'Terjadi kesalahan'))
      // Reset Turnstile after error
      turnstileRef.current?.reset()
      setTurnstileToken('')
    } finally {
      setLoading(false)
    }
  }

  const handleSocialLogin = async (provider: 'google') => {
    setSocialLoading(provider)
    try {
      const { error } = await signInWithGoogle()

      if (error) {
        toast.error((error as { message?: string })?.message || t('auth.socialRegisterFailed', { provider }))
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
        <title>{t('seo.registerTitle')}</title>
        <meta name="description" content={t('seo.registerDesc', 'Buat akun Zuxop gratis dan mulai belanja produk digital dengan harga terjangkau. Dapatkan ZUX Coin cashback!')} />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href="https://zuxop.com/register" />
      </Helmet>
      <div className="min-h-screen flex">
      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700">
        {/* Decorative Elements */}
        <div className="absolute top-0 left-0 w-full h-full">
          <div className="absolute top-16 right-10 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute bottom-24 left-10 w-80 h-80 bg-purple-400/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-violet-400/5 rounded-full blur-3xl" />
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
          <p className="text-purple-100/80 text-lg mb-12">{t('auth.registerTagline', 'Bergabung & Nikmati Layanan Premium')}</p>
          
          <div className="space-y-8">
            {[
              { icon: ShieldCheck, title: t('auth.verifiedAccount'), desc: t('auth.verifiedAccountDesc') },
              { icon: Sparkles, title: t('auth.premiumAccess'), desc: t('auth.premiumAccessDesc') },
              { icon: Clock, title: t('auth.fastProcess'), desc: t('auth.fastProcessDesc') },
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

          <div className="mt-16 pt-8 border-t border-white/10">
            <p className="text-purple-200/50 text-xs">&copy; 2026 ZUXOP STORE. {t('footer.rights')}</p>
          </div>
        </div>
      </div>

      {/* Right Side - Register Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-background relative overflow-y-auto">
        {/* Subtle background glow */}
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="w-full max-w-[420px] px-6 sm:px-8 py-8 lg:py-0">
          {/* Back button */}
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            {t('auth.backToHome')}
          </Link>

          {/* Header */}
          <div className="mb-6">
            {/* Mobile logo */}
            <Link to="/" className="lg:hidden font-display text-2xl font-black bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-4 block tracking-tight">
              ZUXOP STORE
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              {t('auth.createAccount')}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              {t('auth.registerSubtitle')}
            </p>
          </div>

          {/* Google Register */}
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
            <span className="ml-2.5">{t('auth.googleRegister')}</span>
          </Button>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border/60" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-xs text-muted-foreground uppercase tracking-wider">{t('auth.dividerText')}</span>
            </div>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-sm font-medium">{t('auth.name')}</Label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  className="pl-10 h-11 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-sm font-medium">{t('auth.phone')}</Label>
              <div className="relative">
                <Smartphone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  // [AUDIT-S5] Accessibility improvement — WCAG 2.1 AA (1.3.5 Identify Input Purpose)
                  autoComplete="tel"
                  placeholder={t('auth.phonePlaceholder', 'Contoh: 081234567890')}
                  className="pl-10 h-11 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t('auth.phoneHint')}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium">{t('auth.email')}</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@example.com"
                  className="pl-10 h-11 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm font-medium">{t('auth.password')}</Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder={t('auth.passwordMin')}
                    className="pl-10 h-11 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">{t('auth.confirmPassword')}</Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder={t('auth.confirmPasswordPlaceholder', 'Ulangi password')}
                    className="pl-10 h-11 rounded-xl border-border/80 focus:border-primary/50 transition-colors"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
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
              className="w-full h-12 rounded-xl font-semibold text-sm bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 mt-1" 
              disabled={loading || (requireTurnstile && !turnstileToken)}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? t('auth.processing') : t('auth.registerButton')}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-primary hover:text-primary/80 transition-colors">
              {t('auth.loginNow')}
            </Link>
          </p>
        </div>
      </div>
    </div>
    </>
  )
}
