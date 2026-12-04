// For adding custom fonts with other frameworks, see:
// https://tailwindcss.com/docs/font-family
import type { Metadata } from "next";
import { Lexend, Lora, Fira_Code } from "next/font/google";
import "./index.css";

const fontSans = Lexend({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontSerif = Lora({
  subsets: ["latin"],
  variable: "--font-serif",
});

const fontMono = Fira_Code({
  subsets: ["latin"],
  variable: "--font-mono",
});

const appTitle = "Dungeoneer - Gerenciador de Campanhas e Fichas de D&D";
const appDescription =
  "Gerencie suas campanhas, NPCs e fichas de personagens de Dungeons & Dragons com facilidade.";

export function resolveMetadataBase(appUrl = process.env.NEXT_PUBLIC_APP_URL): URL {
  return new URL(appUrl || "https://dungeoneer.app");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: appTitle,
  description: appDescription,
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: appTitle,
    description: appDescription,
    url: "/",
    siteName: "Dungeoneer",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: appTitle,
    description: appDescription,
  },
};

import { ThemeProvider } from "@/components/theme-provider";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/navbar";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${fontSans.variable} ${fontSerif.variable} ${fontMono.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <Providers>
            <Navbar />
            {children}
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
