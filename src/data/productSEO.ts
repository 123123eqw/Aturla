export interface ProductSEOContent {
  title: string;
  metaDescription: string;
  shortDescription: string;
  aboutTitle: string;
  aboutContent: string;
  featuresTitle: string;
  features: string[];
  compatibilityTitle: string;
  compatibilityDescription: string;
  compatibilityPlatforms: string[];
  terms?: string[];
  warranty?: string[];
}

export const productSEOData: Record<string, ProductSEOContent> = {
  "alight-motion": {
    title: "Jual Alight Motion Pro Murah – Tanpa Watermark & Aktivasi Cepat",
    metaDescription: "Beli Alight Motion Pro murah tanpa watermark untuk editing video dan motion graphics profesional di smartphone. Nikmati semua fitur premium, efek lengkap, dan aktivasi cepat.",
    shortDescription: "Beli Alight Motion Pro murah tanpa watermark untuk editing video dan motion graphics profesional di smartphone. Nikmati semua fitur premium, efek lengkap, dan aktivasi cepat.",
    aboutTitle: "Tentang Alight Motion Pro",
    aboutContent: "Alight Motion Pro adalah aplikasi editing video dan motion graphics profesional yang memungkinkan pengguna membuat animasi, efek visual, dan video berkualitas tinggi langsung dari smartphone. Dengan fitur premium seperti keyframe animation, visual effects, dan layer editing, aplikasi ini banyak digunakan oleh content creator untuk membuat konten TikTok, Instagram, dan YouTube.",
    featuresTitle: "Fitur Alight Motion Pro",
    features: [
      "Editing video tanpa watermark",
      "Keyframe animation profesional",
      "Berbagai efek visual premium",
      "Mendukung multi-layer video dan gambar",
      "Color adjustment dan visual effects lengkap",
      "Export video kualitas tinggi (MP4, GIF, PNG sequence)",
      "Motion graphics langsung dari smartphone",
      "Template dan preset efek populer"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Alight Motion Pro dapat digunakan di berbagai perangkat mobile, antara lain:",
    compatibilityPlatforms: ["Android", "iOS"],
    terms: [
      "Produk berupa akun premium yang sudah aktif",
      "Tidak dapat refund setelah akun dikirim",
      "Garansi berlaku sesuai durasi paket yang dipilih",
      "Dilarang mengganti password atau email akun",
      "Akun bersifat sharing (digunakan bersama user lain)"
    ],
    warranty: [
      "Garansi full replacement jika akun bermasalah dalam masa aktif",
      "Klaim garansi maksimal 2x24 jam setelah pembelian",
      "Garansi tidak berlaku jika melanggar terms of service",
      "Replacement account diberikan maksimal 1x24 jam"
    ]
  },
  "apple-music": {
    title: "Jual Apple Music Premium Murah – Streaming Musik Tanpa Batas",
    metaDescription: "Beli Apple Music Premium murah dengan akses unlimited ke 100 juta lagu, audio lossless, dan spatial audio. Nikmati streaming musik berkualitas tinggi tanpa iklan dengan harga terjangkau.",
    shortDescription: "Beli Apple Music Premium murah dengan akses unlimited ke 100 juta lagu, audio lossless, dan spatial audio. Nikmati streaming musik berkualitas tinggi tanpa iklan dengan harga terjangkau.",
    aboutTitle: "Tentang Apple Music Premium",
    aboutContent: "Apple Music adalah layanan streaming musik premium dari Apple yang menawarkan akses ke lebih dari 100 juta lagu dengan kualitas audio terbaik. Dengan fitur seperti Spatial Audio dengan Dolby Atmos dan Lossless Audio, Apple Music memberikan pengalaman mendengarkan musik yang luar biasa. Cocok untuk pecinta musik yang menginginkan kualitas audio terbaik.",
    featuresTitle: "Fitur Apple Music Premium",
    features: [
      "Akses ke 100+ juta lagu",
      "Audio Lossless dan Hi-Res Lossless",
      "Spatial Audio dengan Dolby Atmos",
      "Streaming tanpa iklan",
      "Download lagu untuk offline",
      "Lyrics real-time",
      "Radio langsung dan podcast",
      "Rekomendasi musik personal"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Apple Music dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["iPhone", "iPad", "Mac", "Android", "Windows", "Apple Watch", "CarPlay"]
  },
  "canva-pro": {
    title: "Jual Canva Pro Murah – Design Grafis Profesional Mudah",
    metaDescription: "Beli Canva Pro murah untuk akses unlimited template premium, background remover, brand kit, dan fitur design profesional. Buat desain grafis stunning dengan mudah dan cepat.",
    shortDescription: "Beli Canva Pro murah untuk akses unlimited template premium, background remover, brand kit, dan fitur design profesional. Buat desain grafis stunning dengan mudah dan cepat.",
    aboutTitle: "Tentang Canva Pro",
    aboutContent: "Canva Pro adalah platform design grafis online yang memudahkan siapa saja untuk membuat desain profesional tanpa skill design yang rumit. Dengan jutaan template premium, foto stock, elemen grafis, dan fitur AI seperti Magic Eraser dan Background Remover, Canva Pro menjadi pilihan utama untuk content creator, marketer, dan bisnis.",
    featuresTitle: "Fitur Canva Pro",
    features: [
      "100+ juta foto, video, dan grafis premium",
      "610,000+ template premium siap pakai",
      "Background Remover otomatis",
      "Brand Kit untuk konsistensi brand",
      "Magic Resize untuk semua platform",
      "Unlimited folder dan storage",
      "Kolaborasi tim real-time",
      "Download dengan berbagai format (PNG, JPG, PDF, MP4)"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Canva Pro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "Android", "iOS", "Desktop App"]
  },
  "capcut-pro": {
    title: "Jual CapCut Pro Murah – Video Editing Tanpa Watermark",
    metaDescription: "Beli CapCut Pro murah untuk editing video profesional tanpa watermark. Akses efek premium, AI tools, dan export 4K unlimited. Cocok untuk content creator TikTok dan Instagram.",
    shortDescription: "Beli CapCut Pro murah untuk editing video profesional tanpa watermark. Akses efek premium, AI tools, dan export 4K unlimited. Cocok untuk content creator TikTok dan Instagram.",
    aboutTitle: "Tentang CapCut Pro",
    aboutContent: "CapCut Pro adalah aplikasi video editing profesional yang dikembangkan oleh ByteDance (pembuat TikTok). Dengan interface yang user-friendly dan fitur AI canggih seperti auto captions, background removal, dan color grading otomatis, CapCut Pro memudahkan content creator untuk membuat video viral berkualitas tinggi untuk TikTok, Instagram Reels, dan YouTube Shorts.",
    featuresTitle: "Fitur CapCut Pro",
    features: [
      "Export video tanpa watermark",
      "AI Auto Captions dalam berbagai bahasa",
      "Background Removal otomatis",
      "Efek dan filter premium unlimited",
      "Export 4K dan 60fps",
      "Keyframe animation advanced",
      "Chroma key (green screen)",
      "Music library dan sound effects premium"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "CapCut Pro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Windows", "Mac"]
  },
  "chatgpt-plus": {
    title: "Jual ChatGPT Plus Murah – AI Assistant Paling Canggih",
    metaDescription: "Beli ChatGPT Plus murah dengan akses GPT-4, response lebih cepat, dan prioritas saat peak hours. Tingkatkan produktivitas dengan AI assistant terbaik di dunia.",
    shortDescription: "Beli ChatGPT Plus murah dengan akses GPT-4, response lebih cepat, dan prioritas saat peak hours. Tingkatkan produktivitas dengan AI assistant terbaik di dunia.",
    aboutTitle: "Tentang ChatGPT Plus",
    aboutContent: "ChatGPT Plus adalah versi premium dari ChatGPT yang memberikan akses ke model GPT-4, AI language model paling canggih dari OpenAI. Dengan kemampuan reasoning yang lebih baik, kreativitas tinggi, dan akurasi yang superior, ChatGPT Plus cocok untuk profesional, pelajar, developer, dan siapa saja yang ingin memaksimalkan produktivitas dengan bantuan AI.",
    featuresTitle: "Fitur ChatGPT Plus",
    features: [
      "Akses ke GPT-4 dan GPT-4 Turbo",
      "Response lebih cepat dan akurat",
      "Prioritas akses saat server sibuk",
      "DALL-E 3 untuk generate gambar AI",
      "Advanced Data Analysis",
      "Browse internet untuk informasi terkini",
      "Custom GPTs dan GPT Store",
      "Vision untuk analisis gambar"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "ChatGPT Plus dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "iOS App", "Android App"]
  },
  "claude-ai": {
    title: "Jual Claude AI Pro Murah – AI Assistant dengan Context Panjang",
    metaDescription: "Beli Claude AI Pro murah dengan context window 200K tokens, kemampuan analisis dokumen panjang, dan coding assistance. AI dari Anthropic untuk produktivitas maksimal.",
    shortDescription: "Beli Claude AI Pro murah dengan context window 200K tokens, kemampuan analisis dokumen panjang, dan coding assistance. AI dari Anthropic untuk produktivitas maksimal.",
    aboutTitle: "Tentang Claude AI Pro",
    aboutContent: "Claude AI Pro adalah AI assistant canggih dari Anthropic yang terkenal dengan kemampuan memproses context sangat panjang (hingga 200K tokens) dan fokus pada keamanan serta keakuratan. Claude sangat cocok untuk analisis dokumen panjang, coding, research, dan tugas-tugas yang membutuhkan pemahaman mendalam terhadap konteks yang kompleks.",
    featuresTitle: "Fitur Claude AI Pro",
    features: [
      "Context window 200K tokens (setara 500 halaman)",
      "Akses prioritas ke Claude 3 Opus",
      "5x lebih banyak usage limit",
      "Analisis dokumen dan PDF",
      "Coding assistance advanced",
      "Response lebih cepat",
      "Multi-file upload dan processing",
      "Conversation history unlimited"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Claude AI Pro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "API Access"]
  },
  "discord-nitro": {
    title: "Jual Discord Nitro Murah – Upgrade Server & Profile Premium",
    metaDescription: "Beli Discord Nitro murah dengan custom emoji, server boost, upload file 500MB, dan streaming 4K. Tingkatkan pengalaman Discord dengan fitur premium lengkap.",
    shortDescription: "Beli Discord Nitro murah dengan custom emoji, server boost, upload file 500MB, dan streaming 4K. Tingkatkan pengalaman Discord dengan fitur premium lengkap.",
    aboutTitle: "Tentang Discord Nitro",
    aboutContent: "Discord Nitro adalah membership premium Discord yang memberikan akses ke berbagai fitur eksklusif untuk meningkatkan pengalaman chatting, gaming, dan komunitas. Dengan Nitro, Anda bisa menggunakan custom emoji di semua server, upload file besar, streaming dengan kualitas tinggi, dan mendapat server boost untuk meningkatkan server favorit Anda.",
    featuresTitle: "Fitur Discord Nitro",
    features: [
      "Custom emoji dan sticker di semua server",
      "Upload file hingga 500MB",
      "Streaming dan screen share 4K 60fps",
      "2 Server Boost gratis",
      "Animated avatar dan banner profile",
      "HD video calling",
      "Custom Discord tag",
      "Akses ke Nitro-exclusive games"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Discord Nitro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Linux", "Android", "iOS", "Web Browser"]
  },
  "spotify-premium": {
    title: "Jual Spotify Premium Murah – Streaming Musik Tanpa Iklan",
    metaDescription: "Beli Spotify Premium murah dengan akses unlimited ke 100 juta lagu, download offline, dan audio berkualitas tinggi. Nikmati musik tanpa iklan dengan harga terjangkau.",
    shortDescription: "Beli Spotify Premium murah dengan akses unlimited ke 100 juta lagu, download offline, dan audio berkualitas tinggi. Nikmati musik tanpa iklan dengan harga terjangkau.",
    aboutTitle: "Tentang Spotify Premium",
    aboutContent: "Spotify Premium adalah layanan streaming musik terpopuler di dunia dengan lebih dari 100 juta lagu dan 5 juta podcast. Dengan algoritma rekomendasi yang canggih dan kualitas audio hingga 320kbps, Spotify Premium memberikan pengalaman mendengarkan musik yang personal dan berkualitas tinggi tanpa gangguan iklan.",
    featuresTitle: "Fitur Spotify Premium",
    features: [
      "Streaming tanpa iklan",
      "Download hingga 10,000 lagu untuk offline",
      "Audio quality hingga 320kbps",
      "Skip lagu unlimited",
      "Spotify Connect untuk semua device",
      "Personalized playlists (Discover Weekly, Release Radar)",
      "Lyrics real-time",
      "Group Session untuk listening party"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Spotify Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Windows", "Mac", "Linux", "Smart TV", "PlayStation", "Xbox", "Smart Speaker"]
  },
  "netflix-premium": {
    title: "Jual Netflix Premium Murah – Streaming Film & Series 4K HDR",
    metaDescription: "Beli Netflix Premium murah dengan akses unlimited film, series, dan dokumenter dalam kualitas 4K HDR. Tonton di 4 device sekaligus dengan harga terjangkau.",
    shortDescription: "Beli Netflix Premium murah dengan akses unlimited film, series, dan dokumenter dalam kualitas 4K HDR. Tonton di 4 device sekaligus dengan harga terjangkau.",
    aboutTitle: "Tentang Netflix Premium",
    aboutContent: "Netflix Premium adalah tier tertinggi dari layanan streaming Netflix yang menawarkan kualitas video terbaik (4K Ultra HD + HDR) dan kemampuan menonton di 4 device secara bersamaan. Dengan library konten terlengkap termasuk Netflix Originals, film Hollywood terbaru, K-Drama, anime, dan dokumenter berkualitas tinggi, Netflix Premium adalah pilihan terbaik untuk keluarga dan pecinta film.",
    featuresTitle: "Fitur Netflix Premium",
    features: [
      "Streaming 4K Ultra HD + HDR",
      "Tonton di 4 device sekaligus",
      "Download konten untuk offline viewing",
      "Unlimited movies, series, dan dokumenter",
      "Netflix Originals eksklusif",
      "Subtitle dan audio multi-bahasa",
      "Parental controls",
      "Rekomendasi personal berbasis AI"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Netflix Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Smart TV", "Android", "iOS", "Windows", "Mac", "PlayStation", "Xbox", "Chromecast", "Apple TV"]
  },
  "youtube-premium": {
    title: "Jual YouTube Premium Murah – Tanpa Iklan & Background Play",
    metaDescription: "Beli YouTube Premium murah untuk nonton video tanpa iklan, background play, dan akses YouTube Music Premium. Download video untuk offline dengan harga terjangkau.",
    shortDescription: "Beli YouTube Premium murah untuk nonton video tanpa iklan, background play, dan akses YouTube Music Premium. Download video untuk offline dengan harga terjangkau.",
    aboutTitle: "Tentang YouTube Premium",
    aboutContent: "YouTube Premium adalah layanan berlangganan dari YouTube yang menghilangkan semua iklan, memungkinkan background playback, dan memberikan akses ke YouTube Music Premium. Cocok untuk yang sering menonton YouTube dan ingin pengalaman tanpa gangguan iklan, plus bisa mendengarkan musik sambil menggunakan aplikasi lain.",
    featuresTitle: "Fitur YouTube Premium",
    features: [
      "Nonton video tanpa iklan",
      "Background play (musik tetap jalan saat minimize)",
      "Download video untuk offline",
      "YouTube Music Premium included",
      "Picture-in-Picture mode",
      "Akses YouTube Originals",
      "Queue management",
      "Smart downloads otomatis"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "YouTube Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Smart TV", "Web Browser", "Gaming Console"]
  },
  "microsoft-365": {
    title: "Jual Microsoft 365 Murah – Office Apps + 1TB OneDrive",
    metaDescription: "Beli Microsoft 365 murah dengan Word, Excel, PowerPoint, Outlook, dan 1TB OneDrive storage. Akses premium Office apps di semua device dengan harga terjangkau.",
    shortDescription: "Beli Microsoft 365 murah dengan Word, Excel, PowerPoint, Outlook, dan 1TB OneDrive storage. Akses premium Office apps di semua device dengan harga terjangkau.",
    aboutTitle: "Tentang Microsoft 365",
    aboutContent: "Microsoft 365 (sebelumnya Office 365) adalah suite produktivitas lengkap dari Microsoft yang mencakup Word, Excel, PowerPoint, Outlook, OneNote, dan aplikasi premium lainnya. Dengan cloud storage 1TB OneDrive dan kemampuan kolaborasi real-time, Microsoft 365 adalah solusi produktivitas terbaik untuk pelajar, profesional, dan bisnis.",
    featuresTitle: "Fitur Microsoft 365",
    features: [
      "Word, Excel, PowerPoint versi premium",
      "Outlook dengan mailbox 50GB",
      "1TB OneDrive cloud storage",
      "Microsoft Teams untuk kolaborasi",
      "Install di 5 device (PC, Mac, tablet, phone)",
      "Always up-to-date dengan fitur terbaru",
      "Premium templates dan stock images",
      "Advanced security dan compliance"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Microsoft 365 dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Android", "iOS", "Web Browser"]
  },
  "vpn-express": {
    title: "Jual ExpressVPN Murah – VPN Tercepat & Teraman",
    metaDescription: "Beli ExpressVPN murah dengan kecepatan tertinggi, 3000+ server di 94 negara, dan enkripsi military-grade. Akses konten global dengan aman dan cepat.",
    shortDescription: "Beli ExpressVPN murah dengan kecepatan tertinggi, 3000+ server di 94 negara, dan enkripsi military-grade. Akses konten global dengan aman dan cepat.",
    aboutTitle: "Tentang ExpressVPN",
    aboutContent: "ExpressVPN adalah salah satu VPN tercepat dan paling terpercaya di dunia dengan 3000+ server di 94 negara. Dengan enkripsi AES-256 military-grade, no-logs policy yang terverifikasi, dan kecepatan streaming yang konsisten, ExpressVPN cocok untuk streaming, gaming, browsing aman, dan mengakses konten yang di-geo-restrict.",
    featuresTitle: "Fitur ExpressVPN",
    features: [
      "3000+ server di 94 negara",
      "Kecepatan unlimited tanpa throttling",
      "Enkripsi AES-256 military-grade",
      "No-logs policy terverifikasi",
      "Kill switch otomatis",
      "Split tunneling",
      "MediaStreamer untuk Smart TV",
      "24/7 customer support"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "ExpressVPN dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Linux", "Android", "iOS", "Router", "Smart TV", "Gaming Console"]
  },
  "gemini-ai": {
    title: "Jual Gemini Advanced Murah – Google AI Paling Canggih",
    metaDescription: "Beli Gemini Advanced murah dengan akses ke Gemini Ultra, AI terbaru dari Google. Multimodal AI untuk text, image, code, dan data analysis dengan harga terjangkau.",
    shortDescription: "Beli Gemini Advanced murah dengan akses ke Gemini Ultra, AI terbaru dari Google. Multimodal AI untuk text, image, code, dan data analysis dengan harga terjangkau.",
    aboutTitle: "Tentang Gemini Advanced",
    aboutContent: "Gemini Advanced adalah layanan premium dari Google yang memberikan akses ke Gemini Ultra, model AI paling canggih dari Google. Dengan kemampuan multimodal (text, image, audio, video), reasoning yang superior, dan integrasi penuh dengan ekosistem Google (Gmail, Docs, Drive), Gemini Advanced cocok untuk profesional yang membutuhkan AI assistant yang powerful dan terintegrasi.",
    featuresTitle: "Fitur Gemini Advanced",
    features: [
      "Akses ke Gemini Ultra (model terkuat)",
      "Multimodal: text, image, code, data",
      "1 juta token context window",
      "Integrasi dengan Google Workspace",
      "Priority access dan faster response",
      "Advanced reasoning dan problem solving",
      "Code generation dan debugging",
      "2TB Google One storage included"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Gemini Advanced dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "Android", "iOS", "Google Workspace"]
  },
  "picsart": {
    title: "Jual Picsart Gold Murah – Photo & Video Editor Premium",
    metaDescription: "Beli Picsart Gold murah dengan akses unlimited template, AI tools, background remover, dan efek premium. Edit foto dan video seperti pro dengan mudah.",
    shortDescription: "Beli Picsart Gold murah dengan akses unlimited template, AI tools, background remover, dan efek premium. Edit foto dan video seperti pro dengan mudah.",
    aboutTitle: "Tentang Picsart Gold",
    aboutContent: "Picsart Gold adalah versi premium dari aplikasi photo dan video editing populer Picsart. Dengan jutaan template, sticker, font, dan efek premium, plus AI tools canggih seperti AI Replace, AI Expand, dan Background Remover, Picsart Gold memudahkan siapa saja untuk membuat konten visual stunning untuk social media.",
    featuresTitle: "Fitur Picsart Gold",
    features: [
      "Unlimited template dan sticker premium",
      "AI Background Remover",
      "AI Replace dan AI Expand",
      "Batch editing untuk multiple photos",
      "Export tanpa watermark",
      "Premium fonts dan effects",
      "Video editing dengan music library",
      "Cloud storage untuk project"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Picsart Gold dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Web Browser"]
  },
  "perplexity-ai": {
    title: "Jual Perplexity Pro Murah – AI Search Engine dengan Citations",
    metaDescription: "Beli Perplexity Pro murah dengan unlimited searches, GPT-4 access, dan citations akurat. AI search engine terbaik untuk research dan fact-checking.",
    shortDescription: "Beli Perplexity Pro murah dengan unlimited searches, GPT-4 access, dan citations akurat. AI search engine terbaik untuk research dan fact-checking.",
    aboutTitle: "Tentang Perplexity Pro",
    aboutContent: "Perplexity Pro adalah AI-powered search engine yang menggabungkan kekuatan GPT-4 dengan real-time web search dan citations. Berbeda dengan chatbot AI biasa, Perplexity memberikan jawaban yang akurat dengan sumber yang jelas, cocok untuk research, fact-checking, dan mendapatkan informasi terkini dengan cepat dan akurat.",
    featuresTitle: "Fitur Perplexity Pro",
    features: [
      "Unlimited searches dengan GPT-4",
      "Real-time web search",
      "Citations dan sources untuk setiap jawaban",
      "File upload dan analysis (PDF, images)",
      "Copilot mode untuk guided search",
      "API access untuk developers",
      "Thread organization",
      "Priority support"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Perplexity Pro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "iOS App", "Android App"]
  },
  "grok-ai": {
    title: "Jual Grok AI Premium Murah – X AI dengan Real-Time Data",
    metaDescription: "Beli Grok AI Premium murah dengan akses real-time X (Twitter) data, humor mode, dan response cepat. AI dari xAI untuk insights dan entertainment.",
    shortDescription: "Beli Grok AI Premium murah dengan akses real-time X (Twitter) data, humor mode, dan response cepat. AI dari xAI untuk insights dan entertainment.",
    aboutTitle: "Tentang Grok AI Premium",
    aboutContent: "Grok AI adalah AI assistant dari xAI (Elon Musk) yang terintegrasi dengan platform X (Twitter). Dengan akses real-time ke data X dan personality yang lebih casual dan humor, Grok memberikan perspektif unik dalam menjawab pertanyaan. Cocok untuk yang ingin AI assistant dengan akses ke trending topics dan diskusi real-time di X.",
    featuresTitle: "Fitur Grok AI Premium",
    features: [
      "Real-time access ke X (Twitter) data",
      "Humor mode dan casual responses",
      "Trending topics analysis",
      "Fast response time",
      "Web search integration",
      "Image understanding",
      "Long context conversations",
      "Priority access during peak hours"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Grok AI Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "X Mobile App"]
  },
  "google-drive": {
    title: "Jual Google Drive Storage Murah – Cloud Storage Aman & Unlimited",
    metaDescription: "Beli Google Drive storage murah dengan kapasitas besar, sinkronisasi otomatis, dan keamanan tinggi. Backup file penting dengan cloud storage terpercaya.",
    shortDescription: "Beli Google Drive storage murah dengan kapasitas besar, sinkronisasi otomatis, dan keamanan tinggi. Backup file penting dengan cloud storage terpercaya.",
    aboutTitle: "Tentang Google Drive Storage",
    aboutContent: "Google Drive adalah layanan cloud storage dari Google yang memungkinkan Anda menyimpan file dengan aman, mengaksesnya dari mana saja, dan berbagi dengan mudah. Dengan integrasi penuh dengan Google Workspace (Docs, Sheets, Slides), Google Drive adalah solusi cloud storage terbaik untuk personal dan bisnis.",
    featuresTitle: "Fitur Google Drive Storage",
    features: [
      "Cloud storage dengan kapasitas besar",
      "Auto sync di semua device",
      "Sharing dan collaboration real-time",
      "Integrasi dengan Google Workspace",
      "Advanced search dengan AI",
      "Version history dan file recovery",
      "Offline access",
      "Enkripsi dan keamanan tingkat enterprise"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Google Drive dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "Windows", "Mac", "Android", "iOS"]
  },
  "gsuite-payment": {
    title: "Jual Google Workspace Murah – Gmail Bisnis + Collaboration Tools",
    metaDescription: "Beli Google Workspace murah dengan Gmail custom domain, Google Meet unlimited, dan storage besar. Solusi produktivitas bisnis terlengkap dengan harga terjangkau.",
    shortDescription: "Beli Google Workspace murah dengan Gmail custom domain, Google Meet unlimited, dan storage besar. Solusi produktivitas bisnis terlengkap dengan harga terjangkau.",
    aboutTitle: "Tentang Google Workspace",
    aboutContent: "Google Workspace (sebelumnya G Suite) adalah suite produktivitas dan kolaborasi bisnis dari Google yang mencakup Gmail dengan custom domain, Google Drive, Google Meet, Calendar, Docs, Sheets, dan aplikasi bisnis lainnya. Solusi all-in-one untuk komunikasi, kolaborasi, dan produktivitas tim.",
    featuresTitle: "Fitur Google Workspace",
    features: [
      "Gmail dengan custom domain (@perusahaan.com)",
      "Google Meet unlimited participants",
      "Google Drive storage besar",
      "Google Docs, Sheets, Slides collaboration",
      "Admin controls dan security",
      "24/7 customer support",
      "99.9% uptime guarantee",
      "Mobile device management"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Google Workspace dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "Android", "iOS", "Desktop Apps"]
  },
  "gmail-fresh": {
    title: "Jual Gmail Fresh Murah – Email Baru Siap Pakai",
    metaDescription: "Beli Gmail Fresh murah untuk akun email baru, verified, dan siap pakai. Cocok untuk bisnis, marketing, dan keperluan multiple account.",
    shortDescription: "Beli Gmail Fresh murah untuk akun email baru, verified, dan siap pakai. Cocok untuk bisnis, marketing, dan keperluan multiple account.",
    aboutTitle: "Tentang Gmail Fresh",
    aboutContent: "Gmail Fresh adalah layanan penyediaan akun Gmail baru yang sudah terverifikasi dan siap pakai. Cocok untuk kebutuhan bisnis, email marketing, backup account, atau keperluan yang membutuhkan multiple email accounts. Semua akun dijamin fresh, aman, dan ready to use.",
    featuresTitle: "Fitur Gmail Fresh",
    features: [
      "Akun Gmail baru dan fresh",
      "Sudah terverifikasi",
      "Recovery email included",
      "Siap pakai langsung",
      "Aman dan legal",
      "Full access dan ownership",
      "Bisa ganti password",
      "Support untuk recovery"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Gmail Fresh dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Web Browser", "Android", "iOS", "Email Clients"]
  },
  "getcontact": {
    title: "Jual Getcontact Premium Murah – Caller ID & Spam Blocker",
    metaDescription: "Beli Getcontact Premium murah untuk identifikasi penelepon, block spam calls, dan lihat siapa yang save nomor Anda. Proteksi dari telepon spam dengan harga terjangkau.",
    shortDescription: "Beli Getcontact Premium murah untuk identifikasi penelepon, block spam calls, dan lihat siapa yang save nomor Anda. Proteksi dari telepon spam dengan harga terjangkau.",
    aboutTitle: "Tentang Getcontact Premium",
    aboutContent: "Getcontact Premium adalah aplikasi caller ID dan spam blocker terpopuler yang membantu Anda mengidentifikasi penelepon tidak dikenal, memblokir spam calls, dan bahkan melihat bagaimana orang lain menyimpan nomor Anda di kontak mereka. Dengan database global yang besar, Getcontact melindungi Anda dari penipuan telepon dan spam.",
    featuresTitle: "Fitur Getcontact Premium",
    features: [
      "Caller ID untuk nomor tidak dikenal",
      "Auto block spam dan scam calls",
      "Lihat siapa yang save nomor Anda",
      "Tag search - cari berdasarkan nama",
      "Call recording",
      "Tanpa iklan",
      "Unlimited searches",
      "Priority customer support"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Getcontact Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS"]
  },
  "hbo-max": {
    title: "Jual HBO Max Premium Murah – Streaming Series & Film Premium",
    metaDescription: "Beli HBO Max Premium murah dengan akses ke HBO Originals, Warner Bros films, DC Universe, dan konten eksklusif. Streaming 4K dengan harga terjangkau.",
    shortDescription: "Beli HBO Max Premium murah dengan akses ke HBO Originals, Warner Bros films, DC Universe, dan konten eksklusif. Streaming 4K dengan harga terjangkau.",
    aboutTitle: "Tentang HBO Max Premium",
    aboutContent: "HBO Max adalah platform streaming premium yang menggabungkan konten dari HBO, Warner Bros, DC, Cartoon Network, dan studio lainnya. Dengan library yang mencakup Game of Thrones, House of the Dragon, Friends, DC films, dan ribuan konten premium lainnya, HBO Max adalah pilihan terbaik untuk pecinta series dan film berkualitas.",
    featuresTitle: "Fitur HBO Max Premium",
    features: [
      "HBO Originals eksklusif",
      "Warner Bros theatrical releases",
      "DC Universe content",
      "Streaming 4K Ultra HD",
      "Download untuk offline",
      "Multiple profiles",
      "Parental controls",
      "Ad-free viewing"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "HBO Max Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Smart TV", "Android", "iOS", "Web Browser", "Gaming Console", "Streaming Devices"]
  },
  "prime-video": {
    title: "Jual Prime Video Murah – Amazon Streaming dengan Originals",
    metaDescription: "Beli Prime Video murah dengan akses ke Amazon Originals, film Hollywood, dan series eksklusif. Streaming 4K HDR dengan harga terjangkau.",
    shortDescription: "Beli Prime Video murah dengan akses ke Amazon Originals, film Hollywood, dan series eksklusif. Streaming 4K HDR dengan harga terjangkau.",
    aboutTitle: "Tentang Prime Video",
    aboutContent: "Amazon Prime Video adalah layanan streaming dari Amazon yang menawarkan ribuan film, series, dan Amazon Originals eksklusif seperti The Boys, The Lord of the Rings: Rings of Power, dan Jack Ryan. Dengan kualitas streaming hingga 4K HDR dan library konten yang terus bertambah, Prime Video adalah pilihan streaming yang value for money.",
    featuresTitle: "Fitur Prime Video",
    features: [
      "Amazon Originals eksklusif",
      "Ribuan film dan series",
      "Streaming 4K HDR",
      "Download untuk offline",
      "X-Ray untuk info cast dan trivia",
      "Multiple profiles",
      "Parental controls",
      "Watch party untuk nonton bareng"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Prime Video dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Smart TV", "Android", "iOS", "Web Browser", "Fire TV", "Gaming Console"]
  },
  "viu": {
    title: "Jual Viu Premium Murah – Streaming Drama Asia Terlengkap",
    metaDescription: "Beli Viu Premium murah dengan akses unlimited K-Drama, C-Drama, dan variety show Asia. Download offline dan tonton tanpa iklan dengan harga terjangkau.",
    shortDescription: "Beli Viu Premium murah dengan akses unlimited K-Drama, C-Drama, dan variety show Asia. Download offline dan tonton tanpa iklan dengan harga terjangkau.",
    aboutTitle: "Tentang Viu Premium",
    aboutContent: "Viu Premium adalah platform streaming terbaik untuk konten Asia, khususnya K-Drama, C-Drama, variety show Korea, dan konten entertainment Asia lainnya. Dengan subtitle Indonesia yang cepat dan library konten yang selalu update dengan episode terbaru, Viu Premium adalah must-have untuk K-Drama lovers.",
    featuresTitle: "Fitur Viu Premium",
    features: [
      "Unlimited K-Drama dan C-Drama",
      "Episode terbaru lebih cepat",
      "Download untuk offline",
      "Streaming tanpa iklan",
      "HD quality",
      "Subtitle Indonesia",
      "Korean variety shows",
      "Viu Originals"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Viu Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Web Browser", "Smart TV"]
  },
  "scribd": {
    title: "Jual Scribd Premium Murah – Unlimited eBooks & Audiobooks",
    metaDescription: "Beli Scribd Premium murah dengan akses unlimited ke jutaan eBooks, audiobooks, magazines, dan documents. Library digital terlengkap dengan harga terjangkau.",
    shortDescription: "Beli Scribd Premium murah dengan akses unlimited ke jutaan eBooks, audiobooks, magazines, dan documents. Library digital terlengkap dengan harga terjangkau.",
    aboutTitle: "Tentang Scribd Premium",
    aboutContent: "Scribd adalah Netflix untuk buku - platform subscription yang memberikan akses unlimited ke jutaan eBooks, audiobooks, magazines, podcasts, dan documents. Dengan library yang mencakup bestsellers, academic papers, dan konten dari penerbit top dunia, Scribd adalah surga bagi book lovers dan lifelong learners.",
    featuresTitle: "Fitur Scribd Premium",
    features: [
      "Unlimited eBooks dan audiobooks",
      "Jutaan magazines dan documents",
      "Bestsellers dan new releases",
      "Offline reading dan listening",
      "Personalized recommendations",
      "Sync across devices",
      "Highlight dan notes",
      "Sleep timer untuk audiobooks"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Scribd Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS", "Web Browser", "Kindle"]
  },
  "meitu": {
    title: "Jual Meitu VIP Murah – Beauty Camera & Photo Editor Premium",
    metaDescription: "Beli Meitu VIP murah dengan AI beauty filters, face reshaping, dan editing tools premium. Selfie sempurna dengan satu tap, harga terjangkau.",
    shortDescription: "Beli Meitu VIP murah dengan AI beauty filters, face reshaping, dan editing tools premium. Selfie sempurna dengan satu tap, harga terjangkau.",
    aboutTitle: "Tentang Meitu VIP",
    aboutContent: "Meitu VIP adalah aplikasi beauty camera dan photo editor terpopuler dari China yang menggunakan AI untuk memberikan hasil editing natural dan sempurna. Dengan fitur seperti AI skin retouching, face reshaping, makeup filters, dan body editor, Meitu memudahkan siapa saja untuk mendapatkan foto selfie yang stunning.",
    featuresTitle: "Fitur Meitu VIP",
    features: [
      "AI beauty filters natural",
      "Face reshaping dan slimming",
      "Virtual makeup try-on",
      "Body editor",
      "Skin retouching otomatis",
      "Premium filters dan effects",
      "HD export tanpa watermark",
      "Batch editing"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Meitu VIP dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS"]
  },
  "wink": {
    title: "Jual Wink Premium Murah – AI Video & Photo Editor",
    metaDescription: "Beli Wink Premium murah dengan AI face enhancement, video retouching, dan editing tools canggih. Edit video selfie dengan hasil profesional, harga terjangkau.",
    shortDescription: "Beli Wink Premium murah dengan AI face enhancement, video retouching, dan editing tools canggih. Edit video selfie dengan hasil profesional, harga terjangkau.",
    aboutTitle: "Tentang Wink Premium",
    aboutContent: "Wink Premium adalah aplikasi AI-powered video dan photo editor yang fokus pada face enhancement dan retouching. Dengan teknologi AI canggih, Wink bisa melakukan face retouching pada video secara real-time, memberikan hasil yang natural dan profesional. Cocok untuk content creator yang ingin video selfie sempurna.",
    featuresTitle: "Fitur Wink Premium",
    features: [
      "AI video face retouching",
      "Real-time beauty filters",
      "Face reshaping untuk video",
      "Skin smoothing natural",
      "Eye enlargement",
      "Teeth whitening",
      "Export HD tanpa watermark",
      "Batch processing"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Wink Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Android", "iOS"]
  },
  "zoom-premium": {
    title: "Jual Zoom Pro Murah – Video Conference Unlimited Time",
    metaDescription: "Beli Zoom Pro murah dengan meeting unlimited 24 jam, cloud recording, dan fitur premium. Solusi video conference terbaik untuk bisnis dan edukasi.",
    shortDescription: "Beli Zoom Pro murah dengan meeting unlimited 24 jam, cloud recording, dan fitur premium. Solusi video conference terbaik untuk bisnis dan edukasi.",
    aboutTitle: "Tentang Zoom Pro",
    aboutContent: "Zoom Pro adalah versi premium dari platform video conferencing #1 di dunia. Dengan kemampuan meeting unlimited tanpa batas waktu, cloud recording, dan fitur kolaborasi advanced, Zoom Pro adalah solusi terbaik untuk bisnis, edukasi, dan tim remote yang membutuhkan komunikasi video berkualitas tinggi.",
    featuresTitle: "Fitur Zoom Pro",
    features: [
      "Meeting unlimited 24 jam (no 40 min limit)",
      "Cloud recording 5GB",
      "Custom meeting ID",
      "Polling dan Q&A",
      "Breakout rooms",
      "Waiting room",
      "Screen sharing advanced",
      "Priority customer support"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Zoom Pro dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Linux", "Android", "iOS", "Web Browser"]
  },
  "vpn-hma": {
    title: "Jual HMA VPN Murah – VPN Cepat dengan 1000+ Server",
    metaDescription: "Beli HMA VPN murah dengan 1000+ server di 290+ lokasi, kecepatan tinggi, dan no-logs policy. Akses konten global dengan aman dan cepat.",
    shortDescription: "Beli HMA VPN murah dengan 1000+ server di 290+ lokasi, kecepatan tinggi, dan no-logs policy. Akses konten global dengan aman dan cepat.",
    aboutTitle: "Tentang HMA VPN",
    aboutContent: "HideMyAss (HMA) VPN adalah layanan VPN dengan coverage server terluas di dunia - 1000+ server di 290+ lokasi. Dengan kecepatan tinggi, enkripsi kuat, dan interface yang user-friendly, HMA VPN cocok untuk streaming, torrenting, dan browsing aman dari mana saja.",
    featuresTitle: "Fitur HMA VPN",
    features: [
      "1000+ server di 290+ lokasi",
      "Kecepatan tinggi untuk streaming",
      "No-logs policy",
      "Kill switch protection",
      "Split tunneling",
      "Connect hingga 10 devices",
      "24/7 customer support",
      "30-day money-back guarantee"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "HMA VPN dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Android", "iOS", "Linux", "Router"]
  },
  "vpn-surfshark": {
    title: "Jual Surfshark VPN Murah – Unlimited Devices & Fast Speed",
    metaDescription: "Beli Surfshark VPN murah dengan unlimited devices, 3200+ server, dan CleanWeb ad-blocker. VPN terbaik untuk keluarga dengan harga terjangkau.",
    shortDescription: "Beli Surfshark VPN murah dengan unlimited devices, 3200+ server, dan CleanWeb ad-blocker. VPN terbaik untuk keluarga dengan harga terjangkau.",
    aboutTitle: "Tentang Surfshark VPN",
    aboutContent: "Surfshark VPN adalah layanan VPN yang menawarkan unlimited simultaneous connections - artinya Anda bisa protect semua device keluarga dengan satu akun. Dengan 3200+ server di 100 negara, CleanWeb ad-blocker, dan fitur keamanan advanced seperti MultiHop, Surfshark adalah VPN terbaik untuk keluarga.",
    featuresTitle: "Fitur Surfshark VPN",
    features: [
      "Unlimited devices simultaneously",
      "3200+ server di 100 negara",
      "CleanWeb ad-blocker built-in",
      "MultiHop (double VPN)",
      "Camouflage mode",
      "Kill switch",
      "Split tunneling",
      "24/7 live chat support"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Surfshark VPN dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Windows", "Mac", "Linux", "Android", "iOS", "Smart TV", "Router", "Gaming Console"]
  },
  "voucher-bot": {
    title: "Jual Voucher BOT Premium Murah – Auto Claim Voucher & Promo",
    metaDescription: "Beli Voucher BOT Premium murah untuk auto claim voucher e-commerce, notifikasi promo real-time, dan hunting deals otomatis. Hemat belanja dengan teknologi bot.",
    shortDescription: "Beli Voucher BOT Premium murah untuk auto claim voucher e-commerce, notifikasi promo real-time, dan hunting deals otomatis. Hemat belanja dengan teknologi bot.",
    aboutTitle: "Tentang Voucher BOT Premium",
    aboutContent: "Voucher BOT Premium adalah layanan bot otomatis yang membantu Anda claim voucher e-commerce, mendapatkan notifikasi promo terbaru, dan hunting deals terbaik secara otomatis. Dengan teknologi bot yang cepat dan akurat, Anda tidak akan ketinggalan voucher limited dan flash sale lagi.",
    featuresTitle: "Fitur Voucher BOT Premium",
    features: [
      "Auto claim voucher e-commerce",
      "Notifikasi promo real-time",
      "Flash sale alerts",
      "Price tracking",
      "Multi-platform support",
      "Custom alerts",
      "Voucher history",
      "Priority bot speed"
    ],
    compatibilityTitle: "Kompatibilitas Perangkat",
    compatibilityDescription: "Voucher BOT Premium dapat digunakan di berbagai perangkat, antara lain:",
    compatibilityPlatforms: ["Telegram", "WhatsApp", "Web Dashboard"]
  }
};
