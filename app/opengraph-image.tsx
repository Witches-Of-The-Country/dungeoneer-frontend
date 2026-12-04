import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Dungeoneer - Gerenciador de Campanhas e Fichas de D&D";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

async function loadNavbarLogoDataUri(): Promise<string> {
  const logoPath = path.join(process.cwd(), "public", "logo.png");
  const logoBuffer = await readFile(logoPath);
  return `data:image/png;base64,${logoBuffer.toString("base64")}`;
}

export default async function OpenGraphImage() {
  const logoDataUri = await loadNavbarLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#1c1816",
          backgroundImage:
            "radial-gradient(circle at 50% 42%, rgba(184, 69, 20, 0.24) 0%, rgba(38, 33, 30, 0.72) 48%, #1c1816 100%)",
          padding: "40px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(38, 33, 30, 0.78)",
            border: "2px solid #3e342e",
            borderRadius: "24px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
            padding: "48px 64px",
            position: "relative",
          }}
        >
          <div
            style={{
              width: "160px",
              height: "3px",
              backgroundColor: "#b84514",
              borderRadius: "9999px",
              marginBottom: "36px",
            }}
          />

          <img
            src={logoDataUri}
            alt="Dungeoneer"
            width={592}
            height={192}
            style={{
              objectFit: "contain",
              marginBottom: "28px",
            }}
          />

          <div
            style={{
              fontSize: 30,
              fontWeight: 600,
              color: "#d6c5b3",
              textAlign: "center",
              letterSpacing: "0.01em",
              marginBottom: "18px",
            }}
          >
            Gerenciador de Campanhas e Fichas de D&amp;D
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "8px 20px",
              borderRadius: "9999px",
              border: "1px solid rgba(184, 69, 20, 0.45)",
              backgroundColor: "rgba(184, 69, 20, 0.14)",
              color: "#d6c5b3",
              fontSize: 18,
              fontWeight: 500,
              letterSpacing: "0.04em",
            }}
          >
            D&amp;D 5e / 2024 • dungeoneer.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
