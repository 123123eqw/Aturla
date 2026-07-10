export interface NokosOrder {
  id: string
  user_id: string
  service: string
  country: string
  operator: string
  phone: string | null
  upstream_id: number | null
  // activation_id exists on nokosapi_orders rows
  activation_id?: number | null
  status: 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED'
  otp: string | null
  sms_text: string | null
  price_idr: number
  price_usd?: number | null
  expires_at: string | null
  created_at: string
  updated_at: string
  refunded_at: string | null
  refund_reason: string | null
  /** Internal tag set by nokos-api.ts to identify the provider used for this order */
  _provider?: '5sim' | 'nokosapi'
}

export interface CountryOption {
  value: string        // 5SIM country key e.g. 'indonesia'
  display: string      // 'Indonesia'
  flag: string         // 'https://flagcdn.com/w40/id.png'
  code?: string        // 'id'
  priority: number
  product_count: number
}

export interface OperatorOption {
  value: string        // e.g. 'any', 'telkomsel'
  label: string        // 'Semua Operator'
  total_stock: number
  product_count: number
}

export interface ProductOption {
  value: string        // e.g. 'whatsapp'
  label: string        // 'WhatsApp'
  operator: string
  price_idr: number
  stock: number
  rate: number | null
}

export interface OperatorNested {
  value: string        // e.g. 'any', 'virtual4'
  name: string         // display name
  stock: number
  price_idr: number    // price for this operator
  rate: number | null  // OTP delivery rate percentage (e.g. 95.65)
}

export interface ServiceOption {
  value: string        // e.g. 'whatsapp'
  label: string        // 'WhatsApp'
  icon: string         // icon URL
  operators: OperatorNested[]
  totalStock: number
  minPrice?: number    // minimum price across operators
}
