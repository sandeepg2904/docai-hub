import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";

export const runtime = "nodejs";

const MAX_FILES = 20;
const MAX_FILE_SIZE =
  50 * 1024 * 1024;
const MAX_TOTAL_SIZE =
  200 * 1024 * 1024;

export async function POST(
  request: Request
) {
  try {
    const formData =
      await request.formData();

    const uploadedFiles =
      formData.getAll("files");

    // -------------------------------------------------------
    // FILE COUNT
    // -------------------------------------------------------

    if (
      uploadedFiles.length < 2
    ) {
      return NextResponse.json(
        {
          error:
            "Please upload at least two PDF files.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      uploadedFiles.length >
      MAX_FILES
    ) {
      return NextResponse.json(
        {
          error:
            `You can merge a maximum of ${MAX_FILES} PDF files at once.`,
        },
        {
          status: 400,
        }
      );
    }

    // -------------------------------------------------------
    // VALIDATE FILES
    // -------------------------------------------------------

    const pdfFiles: File[] = [];

    let totalSize = 0;

    for (
      const item of uploadedFiles
    ) {
      if (!(item instanceof File)) {
        return NextResponse.json(
          {
            error:
              "Invalid file upload.",
          },
          {
            status: 400,
          }
        );
      }

      const file = item;

      const isPDF =
        file.type ===
          "application/pdf" ||
        file.name
          .toLowerCase()
          .endsWith(".pdf");

      if (!isPDF) {
        return NextResponse.json(
          {
            error:
              `"${file.name}" is not a PDF file.`,
          },
          {
            status: 400,
          }
        );
      }

      if (file.size === 0) {
        return NextResponse.json(
          {
            error:
              `"${file.name}" is empty.`,
          },
          {
            status: 400,
          }
        );
      }

      if (
        file.size >
        MAX_FILE_SIZE
      ) {
        return NextResponse.json(
          {
            error:
              `"${file.name}" exceeds the 50 MB per-file limit.`,
          },
          {
            status: 413,
          }
        );
      }

      totalSize += file.size;

      if (
        totalSize >
        MAX_TOTAL_SIZE
      ) {
        return NextResponse.json(
          {
            error:
              "The total upload size exceeds the 200 MB limit.",
          },
          {
            status: 413,
          }
        );
      }

      pdfFiles.push(file);
    }

    // -------------------------------------------------------
    // CREATE MERGED PDF
    // -------------------------------------------------------

    const mergedPdf =
      await PDFDocument.create();

    for (
      const file of pdfFiles
    ) {
      try {
        const fileBuffer =
          await file.arrayBuffer();

        const sourcePdf =
          await PDFDocument.load(
            fileBuffer,
            {
              ignoreEncryption:
                false,
            }
          );

        const pageIndices =
          sourcePdf.getPageIndices();

        if (
          pageIndices.length ===
          0
        ) {
          return NextResponse.json(
            {
              error:
                `"${file.name}" does not contain any pages.`,
            },
            {
              status: 400,
            }
          );
        }

        const copiedPages =
          await mergedPdf.copyPages(
            sourcePdf,
            pageIndices
          );

        for (
          const page of copiedPages
        ) {
          mergedPdf.addPage(
            page
          );
        }
      } catch (fileError) {
        console.error(
          `Unable to process PDF: ${file.name}`,
          fileError
        );

        return NextResponse.json(
          {
            error:
              `Unable to read "${file.name}". The PDF may be corrupted, password-protected, or invalid.`,
          },
          {
            status: 400,
          }
        );
      }
    }

    // -------------------------------------------------------
    // MAKE SURE RESULT HAS PAGES
    // -------------------------------------------------------

    if (
      mergedPdf.getPageCount() ===
      0
    ) {
      return NextResponse.json(
        {
          error:
            "No pages were found in the uploaded PDFs.",
        },
        {
          status: 400,
        }
      );
    }

    // -------------------------------------------------------
    // SAVE
    // -------------------------------------------------------

    const mergedBytes =
      await mergedPdf.save();

    const response =
      new NextResponse(
        Buffer.from(
          mergedBytes
        ),
        {
          status: 200,
          headers: {
            "Content-Type":
              "application/pdf",

            "Content-Disposition":
              'attachment; filename="merged.pdf"',

            "Content-Length":
              String(
                mergedBytes.length
              ),

            "Cache-Control":
              "no-store, no-cache, must-revalidate",

            Pragma:
              "no-cache",

            Expires: "0",
          },
        }
      );

    return response;
  } catch (error) {
    console.error(
      "Merge PDF API error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "The server could not merge the PDF files. Please try again with valid PDF documents.",
      },
      {
        status: 500,
      }
    );
  }
}