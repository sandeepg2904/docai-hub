import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

function safeFileName(name: string) {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 150);
}

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.CONVERTAPI_SECRET;

    if (!secret) {
      return NextResponse.json(
        {
          error:
            "CONVERTAPI_SECRET is not configured on the server.",
        },
        { status: 500 }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");
    const passwordValue = formData.get("password");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a PDF file." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File is too large. Maximum size is 50 MB." },
        { status: 400 }
      );
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
        { status: 400 }
      );
    }

    const convertForm = new FormData();

    convertForm.append("File", file, file.name);
    convertForm.append("StoreFile", "false");

    const password =
      typeof passwordValue === "string"
        ? passwordValue
        : "";

    // If supplied, this removes user/open protection.
    // If empty, ConvertAPI removes owner/restriction protection.
    if (password.length > 0) {
      convertForm.append("Password", password);
    }

    const response = await fetch(
      "https://v2.convertapi.com/convert/pdf/to/unprotect",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: convertForm,
      }
    );

    if (!response.ok) {
      let message = "Unable to unlock the PDF.";

      try {
        const data = await response.json();

        if (data?.Message) {
          message = data.Message;
        } else if (data?.error?.Message) {
          message = data.error.Message;
        } else if (data?.error) {
          message =
            typeof data.error === "string"
              ? data.error
              : message;
        }
      } catch {
        const text = await response.text().catch(() => "");

        if (text) {
          message = text;
        }
      }

      const lower = message.toLowerCase();

      if (
        lower.includes("password") ||
        lower.includes("decrypt") ||
        lower.includes("encrypted")
      ) {
        message =
          "The PDF could not be unlocked. If it requires a password to open, make sure you entered the correct password.";
      }

      return NextResponse.json(
        { error: message },
        { status: response.status >= 400 ? response.status : 500 }
      );
    }

    const contentType =
      response.headers.get("content-type") || "";

    let pdfBytes: ArrayBuffer;

    if (
      contentType.includes("application/pdf") ||
      contentType.includes("application/octet-stream")
    ) {
      pdfBytes = await response.arrayBuffer();
    } else {
      const data = await response.json();

      const result = data?.Files?.[0];

      if (!result) {
        return NextResponse.json(
          { error: "ConvertAPI returned no output PDF." },
          { status: 502 }
        );
      }

      if (result.FileData) {
        const binary = Buffer.from(result.FileData, "base64");

        pdfBytes = binary.buffer.slice(
          binary.byteOffset,
          binary.byteOffset + binary.byteLength
        );
      } else if (result.Url) {
        const fileResponse = await fetch(result.Url);

        if (!fileResponse.ok) {
          return NextResponse.json(
            { error: "Could not download the unlocked PDF." },
            { status: 502 }
          );
        }

        pdfBytes = await fileResponse.arrayBuffer();
      } else {
        return NextResponse.json(
          { error: "ConvertAPI returned an invalid PDF result." },
          { status: 502 }
        );
      }
    }

    if (pdfBytes.byteLength < 5) {
      return NextResponse.json(
        { error: "The returned PDF is empty or invalid." },
        { status: 502 }
      );
    }

    // Verify PDF signature.
    const header = new TextDecoder().decode(
      new Uint8Array(pdfBytes.slice(0, 5))
    );

    if (header !== "%PDF-") {
      return NextResponse.json(
        { error: "The server returned an invalid PDF file." },
        { status: 502 }
      );
    }

    const outputName = `${safeFileName(
      file.name
    )}-unlocked.pdf`;

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${outputName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Unlock PDF error:", error);

    return NextResponse.json(
      {
        error:
          "Something went wrong while unlocking the PDF.",
      },
      { status: 500 }
    );
  }
}