
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".xlsx", ".xls"];

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.CONVERTAPI_SECRET;

    if (!secret) {
      return errorResponse(
        "ConvertAPI is not configured. Check CONVERTAPI_SECRET in .env.local.",
        500
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return errorResponse("Please upload an Excel file.", 400);
    }

    const extension = file.name
      .toLowerCase()
      .slice(file.name.lastIndexOf("."));

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return errorResponse(
        "Only .xls and .xlsx files are supported.",
        400
      );
    }

    if (file.size === 0) {
      return errorResponse("The uploaded file is empty.", 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse(
        "File size must not exceed 50 MB.",
        400
      );
    }

    const convertForm = new FormData();
    const fileBlob = new Blob([await file.arrayBuffer()], {
      type: file.type || "application/octet-stream",
    });

    convertForm.append("File", fileBlob, file.name);
    convertForm.append("StoreFile", "false");

    // ConvertAPI supports XLS and XLSX on this endpoint.
    const response = await fetch(
      "https://v2.convertapi.com/convert/xlsx/to/pdf",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: convertForm,
        cache: "no-store",
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        "ConvertAPI Excel conversion error:",
        response.status,
        errorText
      );

      let message = "Excel conversion failed. Please try again.";

      try {
        const data = JSON.parse(errorText);
        message =
          data?.Message ||
          data?.message ||
          data?.Error ||
          message;
      } catch {
        // Keep the default message for non-JSON responses.
      }

      return errorResponse(message, 502);
    }

    const contentType = response.headers.get("content-type") || "";
    let pdfBuffer: Buffer;

    if (contentType.includes("application/json")) {
      const data = await response.json();
      const convertedFile = data?.Files?.[0];

      if (
        typeof convertedFile?.FileData === "string" &&
        convertedFile.FileData.length > 0
      ) {
        pdfBuffer = Buffer.from(convertedFile.FileData, "base64");
      } else if (typeof convertedFile?.Url === "string") {
        const downloadResponse = await fetch(convertedFile.Url, {
          cache: "no-store",
        });

        if (!downloadResponse.ok) {
          return errorResponse(
            "The converted PDF could not be downloaded.",
            502
          );
        }

        pdfBuffer = Buffer.from(await downloadResponse.arrayBuffer());
      } else {
        console.error("Unexpected ConvertAPI response:", data);
        return errorResponse(
          "ConvertAPI did not return usable PDF data.",
          502
        );
      }
    } else {
      // Handle a direct binary PDF response.
      pdfBuffer = Buffer.from(await response.arrayBuffer());
    }

    if (
      pdfBuffer.length < 4 ||
      pdfBuffer.subarray(0, 4).toString("ascii") !== "%PDF"
    ) {
      console.error("ConvertAPI returned invalid PDF data.");
      return errorResponse(
        "The conversion service did not return a valid PDF.",
        502
      );
    }

    const outputName =
      file.name.replace(/\.[^.]+$/, "") + ".pdf";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(
          outputName
        )}"`,
        "Content-Length": pdfBuffer.length.toString(),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Excel-to-PDF API error:", error);

    return errorResponse(
      "Something went wrong while converting the Excel file.",
      500
    );
  }
}