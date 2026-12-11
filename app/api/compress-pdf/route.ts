import { NextRequest, NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";

const execFileAsync = promisify(execFile);

export const runtime = "nodejs";

const MAX_FILE_SIZE = 100 * 1024 * 1024;

// Compression levels.
// Higher DPI / quality = better quality but usually a larger PDF.
const COMPRESSION_LEVELS = [
  { dpi: 180, jpegQuality: 90 },
  { dpi: 165, jpegQuality: 88 },
  { dpi: 150, jpegQuality: 85 },
  { dpi: 140, jpegQuality: 82 },
  { dpi: 130, jpegQuality: 80 },
  { dpi: 120, jpegQuality: 75 },
  { dpi: 110, jpegQuality: 70 },
  { dpi: 100, jpegQuality: 65 },
  { dpi: 90, jpegQuality: 60 },
  { dpi: 80, jpegQuality: 55 },
  { dpi: 72, jpegQuality: 48 },
  { dpi: 60, jpegQuality: 40 },
];

function findGhostscript(): string {
  if (process.platform === "win32") {
    return "gswin64c.exe";
  }

  return "gs";
}

function calculateReduction(
  originalSize: number,
  compressedSize: number
): number {
  if (originalSize <= 0) {
    return 0;
  }

  return ((originalSize - compressedSize) / originalSize) * 100;
}

function parseTargetReduction(value: FormDataEntryValue | null): number {
  /*
   * The frontend sends values such as:
   * "50"
   * "65"
   * "80"
   *
   * Convert safely to a number.
   */

  if (typeof value !== "string") {
    return 50;
  }

  const parsed = Number(value.trim());

  if (!Number.isFinite(parsed)) {
    return 50;
  }

  /*
   * Keep the server safe even if a client sends
   * an invalid value.
   */
  return Math.min(Math.max(parsed, 1), 90);
}

async function runGhostscript(
  inputPath: string,
  outputPath: string,
  dpi: number,
  jpegQuality: number
): Promise<void> {
  const ghostscript = findGhostscript();

  const args = [
    "-dSAFER",
    "-dBATCH",
    "-dNOPAUSE",
    "-dQUIET",

    "-sDEVICE=pdfwrite",

    "-dCompatibilityLevel=1.4",

    "-dPDFSETTINGS=/screen",

    `-dDownsampleColorImages=true`,
    `-dColorImageResolution=${dpi}`,

    `-dDownsampleGrayImages=true`,
    `-dGrayImageResolution=${dpi}`,

    `-dDownsampleMonoImages=true`,
    `-dMonoImageResolution=${dpi}`,

    "-dColorImageDownsampleType=/Bicubic",
    "-dGrayImageDownsampleType=/Bicubic",
    "-dMonoImageDownsampleType=/Subsample",

    `-dJPEGQ=${jpegQuality}`,

    `-sOutputFile=${outputPath}`,
    inputPath,
  ];

  await execFileAsync(ghostscript, args, {
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 10 * 1024 * 1024,
  });
}

export async function POST(request: NextRequest) {
  let tempDir = "";

  try {
    const formData = await request.formData();

    const uploadedFile = formData.get("file");

    if (!(uploadedFile instanceof File)) {
      return NextResponse.json(
        {
          error: "Please choose a valid PDF file.",
        },
        { status: 400 }
      );
    }

    if (
      uploadedFile.type !== "application/pdf" &&
      !uploadedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        {
          error: "Please choose a valid PDF file.",
        },
        { status: 400 }
      );
    }

    if (uploadedFile.size <= 0) {
      return NextResponse.json(
        {
          error: "The selected PDF is empty.",
        },
        { status: 400 }
      );
    }

    if (uploadedFile.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error:
            "This PDF is larger than the 100 MB limit. Please choose a smaller file.",
        },
        { status: 413 }
      );
    }

    /*
     * IMPORTANT:
     *
     * The frontend sends:
     *
     * formData.append("targetReduction", String(targetReduction))
     *
     * So the API must read "targetReduction".
     */
    const targetReduction = parseTargetReduction(
      formData.get("targetReduction")
    );

    /*
     * Never allow an invalid target to reach the compression logic.
     */
    if (
      !Number.isFinite(targetReduction) ||
      targetReduction < 1 ||
      targetReduction > 90
    ) {
      return NextResponse.json(
        {
          error: "Target compression must be between 1% and 90%.",
        },
        { status: 400 }
      );
    }

    const originalSize = uploadedFile.size;

    /*
     * Create isolated temporary directory.
     */
    tempDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "docai-compress-")
    );

    const inputPath = path.join(tempDir, "input.pdf");

    await fs.writeFile(
      inputPath,
      Buffer.from(await uploadedFile.arrayBuffer())
    );

    /*
     * If the PDF is already extremely small, Ghostscript may
     * actually make it larger. We never want to return a
     * larger "compressed" PDF.
     */

    const results: Array<{
      path: string;
      size: number;
      dpi: number;
      jpegQuality: number;
      actualReduction: number;
      differenceFromTarget: number;
    }> = [];

    /*
     * Target size:
     *
     * Example:
     * Original = 10 MB
     * Target = 50%
     *
     * Desired size = 5 MB
     */
    const targetSize =
      originalSize * (1 - targetReduction / 100);

    for (let i = 0; i < COMPRESSION_LEVELS.length; i++) {
      const level = COMPRESSION_LEVELS[i];

      const outputPath = path.join(
        tempDir,
        `compressed-${i}.pdf`
      );

      try {
        await runGhostscript(
          inputPath,
          outputPath,
          level.dpi,
          level.jpegQuality
        );

        const stat = await fs.stat(outputPath);

        if (!stat.isFile() || stat.size <= 0) {
          continue;
        }

        const actualReduction = calculateReduction(
          originalSize,
          stat.size
        );

        /*
         * Never treat a larger PDF as a successful compression.
         */
        if (stat.size >= originalSize) {
          continue;
        }

        const differenceFromTarget = Math.abs(
          targetReduction - actualReduction
        );

        results.push({
          path: outputPath,
          size: stat.size,
          dpi: level.dpi,
          jpegQuality: level.jpegQuality,
          actualReduction,
          differenceFromTarget,
        });
      } catch (error) {
        console.error(
          `Ghostscript compression level ${i} failed:`,
          error
        );
      }
    }

    /*
     * If no compression setting produced a smaller PDF,
     * return the original PDF rather than a larger file.
     */
    if (results.length === 0) {
      const originalBuffer = await fs.readFile(inputPath);

      return new NextResponse(originalBuffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="compressed.pdf"',

          "X-Original-Size": String(originalSize),
          "X-Compressed-Size": String(originalSize),

          "X-Target-Reduction": String(targetReduction),
          "X-Actual-Reduction": "0",
          "X-Target-Difference": String(targetReduction),

          "X-Target-Reached": "false",
          "X-Compression-Applied": "false",

          "X-Target-Size": String(
            Math.max(0, Math.round(targetSize))
          ),

          "X-Compression-DPI": "0",
          "X-JPEG-Quality": "0",

          "Cache-Control": "no-store",
        },
      });
    }

    /*
     * Select the result closest to the requested target.
     *
     * Example:
     *
     * Target = 50%
     *
     * Results:
     * 42%
     * 48%
     * 57%
     *
     * We select 48%.
     */
    results.sort(
      (a, b) =>
        a.differenceFromTarget -
        b.differenceFromTarget
    );

    const bestResult = results[0];

    const compressedBuffer = await fs.readFile(
      bestResult.path
    );

    /*
     * A target within 5 percentage points is considered
     * reasonably reached.
     */
    const targetReached =
      bestResult.differenceFromTarget <= 5;

    return new NextResponse(compressedBuffer, {
      status: 200,

      headers: {
        "Content-Type": "application/pdf",

        "Content-Disposition":
          'attachment; filename="compressed.pdf"',

        "X-Original-Size": String(originalSize),

        "X-Compressed-Size": String(
          bestResult.size
        ),

        "X-Target-Reduction": String(
          targetReduction
        ),

        "X-Actual-Reduction": String(
          bestResult.actualReduction
        ),

        "X-Target-Difference": String(
          bestResult.differenceFromTarget
        ),

        "X-Target-Reached": String(
          targetReached
        ),

        "X-Compression-Applied": "true",

        "X-Target-Size": String(
          Math.max(0, Math.round(targetSize))
        ),

        "X-Compression-DPI": String(
          bestResult.dpi
        ),

        "X-JPEG-Quality": String(
          bestResult.jpegQuality
        ),

        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("PDF compression failed:", error);

    const message =
      error instanceof Error
        ? error.message
        : "";

    if (
      message.toLowerCase().includes("enoent") ||
      message.toLowerCase().includes("not found")
    ) {
      return NextResponse.json(
        {
          error:
            "PDF compression is not available because Ghostscript could not be found on the server.",
        },
        { status: 500 }
      );
    }

    if (
      message.toLowerCase().includes("timeout") ||
      message.toLowerCase().includes("timed out")
    ) {
      return NextResponse.json(
        {
          error:
            "This PDF is taking longer than expected. Try a smaller PDF or try again.",
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error:
          "We couldn't compress this PDF. Please try again.",
      },
      { status: 500 }
    );
  } finally {
    /*
     * Always remove temporary files.
     */
    if (tempDir) {
      try {
        await fs.rm(tempDir, {
          recursive: true,
          force: true,
        });
      } catch (cleanupError) {
        console.error(
          "Temporary compression cleanup failed:",
          cleanupError
        );
      }
    }
  }
}