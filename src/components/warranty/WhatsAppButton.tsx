import { MessageCircle } from 'lucide-react'

interface WhatsAppButtonProps {
  phoneNumber: string
  className?: string
}

export function WhatsAppButton({ phoneNumber, className = '' }: WhatsAppButtonProps) {
  // Clean phone number (remove non-digits)
  const cleanNumber = phoneNumber.replace(/\D/g, '')
  
  // Add Indonesia country code if not present
  const formattedNumber = cleanNumber.startsWith('62') 
    ? cleanNumber 
    : cleanNumber.startsWith('0')
    ? '62' + cleanNumber.slice(1)
    : '62' + cleanNumber

  const waLink = `https://wa.me/${formattedNumber}`

  return (
    <a
      href={waLink}
      target="_blank"
      rel="noopener noreferrer"
      className={`
        inline-flex items-center gap-1.5 
        px-2.5 py-1 
        bg-green-500 hover:bg-green-600 
        text-white text-sm font-medium
        rounded-full 
        transition-colors
        ${className}
      `}
    >
      <MessageCircle className="w-4 h-4" />
      <span>Chat WA</span>
    </a>
  )
}
