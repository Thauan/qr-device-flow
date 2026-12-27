import type { ReactNode } from "react";

export const metadata = {
  title: "<qr-device-login> — Next.js",
};

// Same palette as the Express demo pages (examples/express-vanilla/public).
const theme = `
  :root {
    --bg: #EAF5F6; --bg-deep: #d6ebee; --card: #ffffff; --well: #f3f9fa;
    --text: #093030; --muted: #5d7878; --line: rgba(9, 48, 48, 0.08);
    --accent: #3DAFE1; --accent-deep: #2592c4; --accent-soft: rgba(61, 175, 225, 0.14);
    --shadow: 0 1px 2px rgba(9, 48, 48, 0.06), 0 18px 40px -18px rgba(9, 48, 48, 0.22);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0b1d1e; --bg-deep: #081617; --card: #122a2b; --well: #0f2324;
      --text: #EAF5F6; --muted: #9fb5b5; --line: rgba(234, 245, 246, 0.08);
      --accent: #3DAFE1; --accent-deep: #5cc0ea; --accent-soft: rgba(61, 175, 225, 0.18);
      --shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 18px 40px -18px rgba(0, 0, 0, 0.6);
    }
  }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px 16px;
    font-family: 'Poppins', system-ui, sans-serif; color: var(--text);
    background: linear-gradient(180deg, var(--bg) 0%, var(--bg-deep) 100%);
    -webkit-font-smoothing: antialiased;
  }
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap"
        />
        <style>{theme}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
