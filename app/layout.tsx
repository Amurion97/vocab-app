import type { Metadata, Viewport } from "next"
import { Be_Vietnam_Pro } from "next/font/google"

import { QueryProvider } from "@/components/query-provider"
import { SiteHeader } from "@/components/site-header"
import { StoreProvider } from "@/components/store-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { WhyDidYouRenderInit } from "@/components/wdyr"
import { cn } from "@/lib/utils"

import "./globals.css"

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
  variable: "--font-sans",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets background paint edge-to-edge under notch / Dynamic Island / home bar.
  // Required for env(safe-area-inset-*) values to resolve to non-zero.
  viewportFit: "cover",
  // Android Chrome 108+ defaults to `resizes-visual`, sliding keyboard over fixed/sticky
  // bottom elements and burying them on scroll. `resizes-content` shrinks layout viewport instead.
  interactiveWidget: "resizes-content",
  // Matches browser address bar / status bar to light and dark background schemes.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export const metadata: Metadata = {
  title: "Vocab",
  description: "English to Vietnamese vocabulary with sentence reviews.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", "font-sans", beVietnamPro.variable)}
    >
      <body>
        <WhyDidYouRenderInit />
        <ThemeProvider>
          <StoreProvider>
            <QueryProvider>
              <SiteHeader />
              <main className="mx-auto w-full max-w-3xl px-4 py-6">
                {children}
              </main>
              <Toaster />
            </QueryProvider>
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
