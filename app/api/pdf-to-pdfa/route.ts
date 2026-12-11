import { NextRequest, NextResponse } from "next/server";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.CONVERTAPI_SECRET;

    if (!secret) {
      return NextResponse.json(
        {
          error:
            "ConvertAPI is not configured. Please add CONVERTAPI_SECRET to .env.local.",
        },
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

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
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
        { error: "PDF file size must be 50 MB or smaller." },
        { status: 400 }
      );
    }

    const convertForm = new FormData();

    convertForm.append("File", file);
    convertForm.append("StoreFile", "false");

    /*
     * ConvertAPI PDF/A conversion.
     */
    const response = await fetch(
      "https://v2.convertapi.com/convert/pdf/to/pdfa",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: convertForm,
      }
    );

    const contentType =
      response.headers.get("content-type") || "";

    /*
     * ConvertAPI can return JSON when StoreFile=false.
     */
    if (contentType.includes("application/json")) {
      const data = await response.json();

      const convertedFile = data?.Files?.[0];

      if (!convertedFile) {
        console.error("ConvertAPI response:", data);

        return NextResponse.json(
          {
            error:
              data?.Message ||
              data?.message ||
              "ConvertAPI did not return a PDF/A file.",
          },
          { status: 502 }
        );
      }

      /*
       * Base64 file response.
       */
      if (convertedFile.FileData) {
        try {
          const pdfBuffer = Buffer.from(
            convertedFile.FileData,
            "base64"
          );

          if (pdfBuffer.length === 0) {
            throw new Error("Empty PDF/A file returned.");
          }

          return new NextResponse(pdfBuffer, {
            status: 200,
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": `attachment; filename="${getOutputFileName(
                file.name
              )}"`,
              "Content-Length": String(pdfBuffer.length),
            },
          });
        } catch (error) {
          console.error(
            "PDF/A Base64 decoding error:",
            error
          );

          return NextResponse.json(
            {
              error:
                "ConvertAPI returned invalid PDF/A data.",
            },
            { status: 502 }
          );
        }
      }

      /*
       * URL response fallback.
       */
      if (convertedFile.Url) {
        const fileResponse = await fetch(convertedFile.Url);

        if (!fileResponse.ok) {
          return NextResponse.json(
            {
              error:
                "Unable to download the converted PDF/A file.",
            },
            { status: 502 }
          );
        }

        const pdfArrayBuffer =
          await fileResponse.arrayBuffer();

        if (pdfArrayBuffer.byteLength === 0) {
          return NextResponse.json(
            {
              error:
                "ConvertAPI returned an empty PDF/A file.",
            },
            { status: 502 }
          );
        }

        return new NextResponse(pdfArrayBuffer, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${getOutputFileName(
              file.name
            )}"`,
            "Content-Length": String(pdfArrayBuffer.byteLength),
          },
        });
      }

      console.error(
        "Unexpected ConvertAPI response:",
        data
      );

      return NextResponse.json(
        {
          error:
            "ConvertAPI completed the conversion but did not return a PDF/A file.",
        },
        { status: 502 }
      );
    }

    /*
     * Direct binary PDF response fallback.
     */
    if (!response.ok) {
      const errorText = await response.text();

      console.error("ConvertAPI error:", errorText);

      return NextResponse.json(
        {
          error:
            "PDF to PDF/A conversion failed. Please try again with another PDF.",
        },
        { status: 502 }
      );
    }

    const pdfArrayBuffer = await response.arrayBuffer();

    if (pdfArrayBuffer.byteLength === 0) {
      return NextResponse.json(
        {
          error:
            "ConvertAPI returned an empty PDF/A file.",
        },
        { status: 502 }
      );
    }

    return new NextResponse(pdfArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${getOutputFileName(
          file.name
        )}"`,
        "Content-Length": String(pdfArrayBuffer.byteLength),
      },
    });
  } catch (error) {
    console.error("PDF to PDF/A API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong while converting the PDF to PDF/A.",
      },
      { status: 500 }
    );
  }
}

function getOutputFileName(fileName: string) {
  const withoutExtension = fileName.replace(
    /\.pdf$/i,
    ""
  );

  return `${withoutExtension}-PDF-A.pdf`;
}