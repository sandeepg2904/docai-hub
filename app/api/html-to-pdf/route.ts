import { NextRequest, NextResponse } from "next/server";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.CONVERTAPI_SECRET;

    if (!secret) {
      return NextResponse.json(
        { error: "CONVERTAPI_SECRET is not configured." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload an HTML file." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The uploaded HTML file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "HTML file must be smaller than 25 MB." },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();

    if (!fileName.endsWith(".html") && !fileName.endsWith(".htm")) {
      return NextResponse.json(
        { error: "Only .html and .htm files are supported." },
        { status: 400 }
      );
    }

    const convertForm = new FormData();

    convertForm.append("File", file);
    convertForm.append("StoreFile", "false");

    const response = await fetch(
      "https://v2.convertapi.com/convert/file/to/pdf",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: convertForm,
      }
    );

    const contentType = response.headers.get("content-type") || "";

    if (!response.ok) {
      const errorText = await response.text();

      console.error("ConvertAPI error:", response.status, errorText);

      return NextResponse.json(
        {
          error: `HTML to PDF conversion failed (${response.status}).`,
          details: errorText.slice(0, 500),
        },
        { status: 502 }
      );
    }

    // ConvertAPI may return JSON containing FileData or Url.
    if (contentType.includes("application/json")) {
      const result = await response.json();

      const convertedFile = result?.Files?.[0];

      if (!convertedFile) {
        return NextResponse.json(
          { error: "ConvertAPI did not return a converted PDF." },
          { status: 502 }
        );
      }

      // Base64 response
      if (convertedFile.FileData) {
        const pdfBuffer = Buffer.from(convertedFile.FileData, "base64");

        if (
          pdfBuffer.length < 4 ||
          pdfBuffer.subarray(0, 4).toString() !== "%PDF"
        ) {
          return NextResponse.json(
            { error: "ConvertAPI returned an invalid PDF file." },
            { status: 502 }
          );
        }

        return new NextResponse(pdfBuffer, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="converted.pdf"',
            "Content-Length": pdfBuffer.length.toString(),
          },
        });
      }

      // Stored-file URL fallback
      if (convertedFile.Url) {
        const pdfResponse = await fetch(convertedFile.Url);

        if (!pdfResponse.ok) {
          return NextResponse.json(
            { error: "Unable to download the converted PDF." },
            { status: 502 }
          );
        }

        const pdfBuffer = Buffer.from(await pdfResponse.arrayBuffer());

        if (
          pdfBuffer.length < 4 ||
          pdfBuffer.subarray(0, 4).toString() !== "%PDF"
        ) {
          return NextResponse.json(
            { error: "Downloaded conversion is not a valid PDF." },
            { status: 502 }
          );
        }

        return new NextResponse(pdfBuffer, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="converted.pdf"',
            "Content-Length": pdfBuffer.length.toString(),
          },
        });
      }

      return NextResponse.json(
        { error: "ConvertAPI returned no PDF data." },
        { status: 502 }
      );
    }

    // Direct PDF response fallback
    const pdfBuffer = Buffer.from(await response.arrayBuffer());

    if (
      pdfBuffer.length < 4 ||
      pdfBuffer.subarray(0, 4).toString() !== "%PDF"
    ) {
      return NextResponse.json(
        { error: "ConvertAPI returned an invalid PDF." },
        { status: 502 }
      );
    }

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="converted.pdf"',
        "Content-Length": pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("HTML to PDF error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected HTML to PDF conversion error.",
      },
      { status: 500 }
    );
  }
}