import type { Metadata } from "next"
import { Be_Vietnam_Pro } from "next/font/google"

import { QueryProvider } from "@/components/query-provider"
import { SiteHeader } from "@/components/site-header"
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

export const metadata: Metadata = {
  title: "Vocab",
  description: "English to Vietnamese vocabulary with usage quizzes.",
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
          <QueryProvider>
            <SiteHeader />
            <main className="mx-auto w-full max-w-3xl px-4 py-6">
              {children}
            </main>
            <Toaster />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
