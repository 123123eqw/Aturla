import { Component, ErrorInfo, ReactNode } from 'react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import { Link } from 'react-router-dom'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class NokosErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Nokos error:', error, errorInfo)
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null })
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardContent className="p-6 text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Terjadi Kesalahan
              </h2>
              <p className="text-gray-500 mb-2">
                Maaf, terjadi masalah saat memuat halaman nokos.
              </p>
              <p className="text-sm text-gray-400 mb-6">
                Jika Anda baru saja melakukan pembelian, order Anda kemungkinan tetap berhasil. Silakan cek halaman riwayat.
              </p>
              <div className="flex flex-col gap-2">
                <Button onClick={this.handleRetry} className="w-full gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Coba Lagi
                </Button>
                <Link to="/nokos/riwayat">
                  <Button variant="outline" className="w-full gap-2">
                    <Home className="w-4 h-4" />
                    Cek Riwayat Order
                  </Button>
                </Link>
                <Link to="/">
                  <Button variant="ghost" className="w-full gap-2 text-gray-500">
                    Kembali ke Beranda
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      )
    }

    return this.props.children
  }
}

export default NokosErrorBoundary
