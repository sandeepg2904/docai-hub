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

    const response = await fetch(
      "https://v2.convertapi.com/convert/pdf/to/xlsx",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: convertForm,
      }
    );

    const responseContentType =
      response.headers.get("content-type") || "";

    /*
     * ConvertAPI normally returns JSON when StoreFile=false.
     */
    if (responseContentType.includes("application/json")) {
      const data = await response.json();

      const convertedFile = data?.Files?.[0];

      if (!convertedFile) {
        console.error("ConvertAPI response:", data);

        return NextResponse.json(
          {
            error:
              data?.Message ||
              data?.message ||
              "ConvertAPI did not return an Excel file.",
          },
          { status: 502 }
        );
      }

      /*
       * Some ConvertAPI responses contain FileData directly.
       */
      if (convertedFile.FileData) {
        try {
          const excelBuffer = Buffer.from(
            convertedFile.FileData,
            "base64"
          );

          if (excelBuffer.length === 0) {
            throw new Error("Empty Excel file returned.");
          }

          return new NextResponse(excelBuffer, {
            status: 200,
            headers: {
              "Content-Type":
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "Content-Disposition": `attachment; filename="${getOutputFileName(
                file.name
              )}"`,
              "Content-Length": String(excelBuffer.length),
            },
          });
        } catch (error) {
          console.error("Base64 Excel decoding error:", error);

          return NextResponse.json(
            { error: "ConvertAPI returned invalid Excel data." },
            { status: 502 }
          );
        }
      }

      /*
       * Fallback if ConvertAPI returns a temporary file URL.
       */
      if (convertedFile.Url) {
        const fileResponse = await fetch(convertedFile.Url);

        if (!fileResponse.ok) {
          return NextResponse.json(
            { error: "Unable to download the converted Excel file." },
            { status: 502 }
          );
        }

        const excelArrayBuffer = await fileResponse.arrayBuffer();

        if (excelArrayBuffer.byteLength === 0) {
          return NextResponse.json(
            { error: "ConvertAPI returned an empty Excel file." },
            { status: 502 }
          );
        }

        return new NextResponse(excelArrayBuffer, {
          status: 200,
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="${getOutputFileName(
              file.name
            )}"`,
            "Content-Length": String(excelArrayBuffer.byteLength),
          },
        });
      }

      console.error("Unexpected ConvertAPI response:", data);

      return NextResponse.json(
        {
          error:
            "ConvertAPI completed the conversion but did not return an Excel file.",
        },
        { status: 502 }
      );
    }

    /*
     * Fallback for a direct binary response.
     */
    if (!response.ok) {
      const errorText = await response.text();

      console.error("ConvertAPI error:", errorText);

      return NextResponse.json(
        {
          error:
            "PDF to Excel conversion failed. Please try again with another PDF.",
        },
        { status: 502 }
      );
    }

    const excelArrayBuffer = await response.arrayBuffer();

    if (excelArrayBuffer.byteLength === 0) {
      return NextResponse.json(
        { error: "ConvertAPI returned an empty Excel file." },
        { status: 502 }
      );
    }

    return new NextResponse(excelArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${getOutputFileName(
          file.name
        )}"`,
        "Content-Length": String(excelArrayBuffer.byteLength),
      },
    });
  } catch (error) {
    console.error("PDF to Excel API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong while converting the PDF to Excel.",
      },
      { status: 500 }
    );
  }
}

function getOutputFileName(fileName: string) {
  const withoutExtension = fileName.replace(/\.pdf$/i, "");

  return `${withoutExtension}.xlsx`;
}