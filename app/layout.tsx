import { Suspense } from "react";
import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { Box } from "@mui/material";
import Navbar from "@/components/Navbar";
import ThemeRegistry from "@/components/ThemeRegistry";

const beVietnamPro = Be_Vietnam_Pro({
  weight: ["400", "500", "600", "700"],
  subsets: ["vietnamese", "latin"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["500", "600", "700"],
  subsets: ["vietnamese", "latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Personal Hub — Không gian làm việc cá nhân",
  description: "Hệ thống tổng hợp dữ liệu và tối ưu quy trình làm việc",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <ThemeRegistry>
          <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
            <Suspense fallback={null}>
              <Navbar />
            </Suspense>
            {children}
          </Box>
        </ThemeRegistry>
      </body>
    </html>
  );
}