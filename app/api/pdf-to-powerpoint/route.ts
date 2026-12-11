import { NextRequest, NextResponse } from "next/server";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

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
        { error: "Please upload a PDF file." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The uploaded PDF is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "PDF file must be 50 MB or smaller." },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();

    if (!fileName.endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
        { status: 400 }
      );
    }

    const convertForm = new FormData();

    convertForm.append("File", file);
    convertForm.append("StoreFile", "false");

    const response = await fetch(
      "https://v2.convertapi.com/convert/pdf/to/pptx",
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
          error: `PDF to PowerPoint conversion failed (${response.status}).`,
          details: errorText.slice(0, 500),
        },
        { status: 502 }
      );
    }

    if (contentType.includes("application/json")) {
      const result = await response.json();

      const convertedFile = result?.Files?.[0];

      if (!convertedFile) {
        return NextResponse.json(
          { error: "ConvertAPI did not return a PowerPoint file." },
          { status: 502 }
        );
      }

      if (convertedFile.FileData) {
        const pptxBuffer = Buffer.from(
          convertedFile.FileData,
          "base64"
        );

        if (pptxBuffer.length === 0) {
          return NextResponse.json(
            { error: "ConvertAPI returned an empty PowerPoint file." },
            { status: 502 }
          );
        }

        return new NextResponse(pptxBuffer, {
          status: 200,
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "Content-Disposition":
              'attachment; filename="converted.pptx"',
            "Content-Length": pptxBuffer.length.toString(),
          },
        });
      }

      if (convertedFile.Url) {
        const fileResponse = await fetch(convertedFile.Url);

        if (!fileResponse.ok) {
          return NextResponse.json(
            { error: "Unable to download the converted PowerPoint file." },
            { status: 502 }
          );
        }

        const pptxBuffer = Buffer.from(
          await fileResponse.arrayBuffer()
        );

        if (pptxBuffer.length === 0) {
          return NextResponse.json(
            { error: "The converted PowerPoint file is empty." },
            { status: 502 }
          );
        }

        return new NextResponse(pptxBuffer, {
          status: 200,
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "Content-Disposition":
              'attachment; filename="converted.pptx"',
            "Content-Length": pptxBuffer.length.toString(),
          },
        });
      }

      return NextResponse.json(
        { error: "ConvertAPI returned no PowerPoint data." },
        { status: 502 }
      );
    }

    const pptxBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    if (pptxBuffer.length === 0) {
      return NextResponse.json(
        { error: "ConvertAPI returned an empty PowerPoint file." },
        { status: 502 }
      );
    }

    return new NextResponse(pptxBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition":
          'attachment; filename="converted.pptx"',
        "Content-Length": pptxBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("PDF to PowerPoint error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected PDF to PowerPoint conversion error.",
      },
      { status: 500 }
    );
  }
}