import { getSiteConfig } from "@/lib/site-config"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const config = await getSiteConfig()

    if (config.favicon) {
      const relativePath = config.favicon.replace(/^\//, "")
      const filePath = path.join(process.cwd(), "public", relativePath)
      const buffer = await readFile(filePath)
      const ext = config.favicon.split(".").pop()?.toLowerCase() ?? "png"
      const contentType = ext === "ico" ? "image/x-icon" : `image/${ext}`

      return new NextResponse(buffer, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=3600, must-revalidate",
        },
      })
    }
  } catch {
    // sem favicon configurado ou arquivo inexistente
  }

  return new NextResponse(null, { status: 404 })
}
