import { describe, it, expect, vi } from "vitest";
import OpenGraphImage, { alt, contentType, size } from "@/app/opengraph-image";
import { metadata, resolveMetadataBase } from "@/app/layout";

vi.mock("next/font/google", () => ({
  Lexend: () => ({ variable: "--font-sans" }),
  Lora: () => ({ variable: "--font-serif" }),
  Fira_Code: () => ({ variable: "--font-mono" }),
}));

describe("Root metadata & OpenGraph configuration", () => {
  it("configures metadataBase, OpenGraph, and Twitter metadata for dungeoneer.app", () => {
    expect(metadata.metadataBase?.href).toBe("https://dungeoneer.app/");
    expect(metadata.openGraph).toMatchObject({
      title: "Dungeoneer - Gerenciador de Campanhas e Fichas de D&D",
      description:
        "Gerencie suas campanhas, NPCs e fichas de personagens de Dungeons & Dragons com facilidade.",
      url: "/",
      siteName: "Dungeoneer",
      locale: "pt_BR",
      type: "website",
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Dungeoneer - Gerenciador de Campanhas e Fichas de D&D",
    });
  });

  it("falls back to https://dungeoneer.app when NEXT_PUBLIC_APP_URL is unset", () => {
    expect(resolveMetadataBase(undefined).href).toBe("https://dungeoneer.app/");
    expect(resolveMetadataBase("").href).toBe("https://dungeoneer.app/");
    expect(resolveMetadataBase("https://staging.dungeoneer.app").href).toBe(
      "https://staging.dungeoneer.app/"
    );
  });

  it("exports standard 1200x630 PNG metadata and generates an image/png response", async () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(alt).toBe("Dungeoneer - Gerenciador de Campanhas e Fichas de D&D");

    const response = await OpenGraphImage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("image/png");
  });
});
