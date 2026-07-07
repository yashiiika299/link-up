import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/toaster";
import { UserProvider } from "@/poviders/UserProvider";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import "react-datepicker/dist/react-datepicker.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Link-Up",
  description: "One platform to connect — video conferencing web app",
  icons: {
    icon: "/icons/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#0E72ED",
          colorText: "#232333",
        },
        elements: {
          formButtonPrimary: "bg-[#0E72ED] hover:bg-[#0B5CCA]",
          card: "shadow-lg rounded-2xl",
        },
      }}
    >
      <html lang="en">
        <body className={inter.className}>
          <UserProvider>
            {children}
            <Toaster />
          </UserProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
