import { useNavigate } from 'react-router-dom'
import { Card } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { 
  Globe, 
  Phone,
  ArrowRight
} from 'lucide-react'
import { useState, useCallback } from 'react'

interface ServiceItem {
  id: string
  name: string
  description: string
  price: string
  iconUrl: string
  fallbackIcon: React.ReactNode
  color: string
  popular?: boolean
}

// Logo CDN dari 5SIM API (sama seperti di NokosOrderWidget)
const getServiceIconUrl = (serviceId: string): string => {
  const iconMap: Record<string, string> = {
    whatsapp: 'https://sms-activate.org/images/ico/ico36.png',
    telegram: 'https://sms-activate.org/images/ico/ico2.png',
    google: 'https://sms-activate.org/images/ico/ico1.png',
    instagram: 'https://sms-activate.org/images/ico/ico16.png',
    tiktok: 'https://sms-activate.org/images/ico/ico54.png',
    other: '',
  }
  return iconMap[serviceId] || ''
}

// Fallback emojis/icons
const FALLBACK_ICONS: Record<string, string> = {
  whatsapp: '💬',
  telegram: '✈️',
  google: '🔍',
  instagram: '📸',
  tiktok: '🎵',
  other: '🌐',
}

const services: ServiceItem[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    description: 'Verifikasi WA Business & Personal',
    price: 'Rp 3.500',
    iconUrl: getServiceIconUrl('whatsapp'),
    fallbackIcon: <span className="text-xl">{FALLBACK_ICONS.whatsapp}</span>,
    color: 'from-green-500 to-emerald-600',
    popular: true,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    description: 'Daftar akun Telegram baru',
    price: 'Rp 2.000',
    iconUrl: getServiceIconUrl('telegram'),
    fallbackIcon: <span className="text-xl">{FALLBACK_ICONS.telegram}</span>,
    color: 'from-sky-500 to-blue-600',
  },
  {
    id: 'google',
    name: 'Google/Gmail',
    description: 'Verifikasi Google & YouTube',
    price: 'Rp 3.000',
    iconUrl: getServiceIconUrl('google'),
    fallbackIcon: <span className="text-xl">{FALLBACK_ICONS.google}</span>,
    color: 'from-red-500 to-rose-600',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    description: 'Buat akun Instagram baru',
    price: 'Rp 3.500',
    iconUrl: getServiceIconUrl('instagram'),
    fallbackIcon: <span className="text-xl">{FALLBACK_ICONS.instagram}</span>,
    color: 'from-pink-500 to-fuchsia-600',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    description: 'Daftar akun TikTok',
    price: 'Rp 3.000',
    iconUrl: getServiceIconUrl('tiktok'),
    fallbackIcon: <span className="text-xl">{FALLBACK_ICONS.tiktok}</span>,
    color: 'from-cyan-500 to-teal-600',
  },
  {
    id: 'other',
    name: 'Layanan Lain',
    description: '500+ platform tersedia',
    price: 'Rp 2.000+',
    iconUrl: '',
    fallbackIcon: <Globe className="w-6 h-6" />,
    color: 'from-violet-500 to-purple-600',
  },
]

// Service Icon Component dengan CDN logo dan fallback
function ServiceIcon({ src, fallback, alt, size = 48 }: { 
  src: string
  fallback: React.ReactNode
  alt?: string
  size?: number 
}) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  
  if (hasError || !src) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        {fallback}
      </div>
    )
  }
  
  return (
    <div className="relative w-full h-full" style={{ width: size, height: size }}>
      {!isLoaded && (
        <div className="absolute inset-0 bg-gray-100 animate-pulse rounded-xl" />
      )}
      <img 
        src={src} 
        alt={alt || ''} 
        className={`w-full h-full object-contain transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
        onError={() => setHasError(true)}
        onLoad={() => setIsLoaded(true)}
        loading="lazy"
        width={size}
        height={size}
      />
    </div>
  )
}

function ServiceCard({ service }: { service: ServiceItem }) {
  const navigate = useNavigate()

  const handleClick = () => {
    navigate('/nokos', { state: { selectedService: service.id } })
  }

  return (
    <Card
      onClick={handleClick}
      className={`
        relative group cursor-pointer overflow-hidden
        transition-all duration-300 ease-out
        hover:shadow-lg hover:-translate-y-1
        ${service.popular 
          ? 'border-2 border-violet-400 ring-2 ring-violet-100' 
          : 'border border-gray-200 hover:border-violet-300'
        }
      `}
    >
      {/* Popular Badge */}
      {service.popular && (
        <div className="absolute top-0 right-0">
          <Badge className="bg-gradient-to-r from-violet-500 to-purple-500 text-white text-[10px] px-2 py-0.5 rounded-bl-lg rounded-tr-none rounded-tl-none">
            POPULER
          </Badge>
        </div>
      )}

      <div className="p-4 flex flex-col items-center text-center gap-2">
        {/* Icon Container dengan CDN Logo */}
        <div className={`
          w-12 h-12 rounded-xl flex items-center justify-center
          bg-gradient-to-br ${service.color}
          text-white shadow-md
          group-hover:scale-110 transition-transform duration-300
          overflow-hidden p-1.5
        `}>
          <ServiceIcon 
            src={service.iconUrl} 
            fallback={service.fallbackIcon}
            alt={service.name}
            size={40}
          />
        </div>

        {/* Service Name */}
        <h3 className="font-semibold text-sm text-gray-900 group-hover:text-violet-600 transition-colors">
          {service.name}
        </h3>

        {/* Description */}
        <p className="text-[11px] text-gray-500 leading-tight line-clamp-2 min-h-[28px]">
          {service.description}
        </p>

        {/* Price */}
        <div className="pt-1">
          <span className="text-sm font-bold text-violet-600">
            {service.price}
          </span>
        </div>
      </div>

      {/* Hover Arrow */}
      <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <ArrowRight className="w-4 h-4 text-violet-400" />
      </div>
    </Card>
  )
}

export function PopularServices() {
  return (
    <section className="py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">
            Layanan Populer
          </h2>
          <p className="text-xs text-gray-500">
            Pilih dari berbagai layanan yang paling banyak digunakan
          </p>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {services.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>

        {/* CTA Button */}
        <div className="mt-6 text-center">
          <button
            onClick={() => window.location.href = '/nokos'}
            className="inline-flex items-center gap-2 text-sm text-violet-600 hover:text-violet-700 font-medium transition-colors"
          >
            <Phone className="w-4 h-4" />
            Lihat Semua Layanan
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  )
}

export default PopularServices
