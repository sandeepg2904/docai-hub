import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

const ALLOWED_EXTENSIONS = [".ppt", ".pptx"];

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status }
  );
}

export async function POST(request: NextRequest) {
  try {
    const apiToken = process.env.CONVERTAPI_SECRET;

    if (!apiToken) {
      console.error("CONVERTAPI_SECRET is not configured.");

      return errorResponse(
        "ConvertAPI is not configured. Please add CONVERTAPI_SECRET to .env.local and restart the server.",
        500
      );
    }

    const formData = await request.formData();
    const uploadedFile = formData.get("file");

    if (!(uploadedFile instanceof File)) {
      return errorResponse(
        "Please upload a PowerPoint file.",
        400
      );
    }

    const fileName = uploadedFile.name;
    const lowerFileName = fileName.toLowerCase();

    const extension = lowerFileName.slice(
      lowerFileName.lastIndexOf(".")
    );

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return errorResponse(
        "Only .ppt and .pptx PowerPoint files are supported.",
        400
      );
    }

    if (uploadedFile.size === 0) {
      return errorResponse(
        "The uploaded PowerPoint file is empty.",
        400
      );
    }

    if (uploadedFile.size > MAX_FILE_SIZE) {
      return errorResponse(
        "File is too large. Maximum allowed size is 50 MB.",
        400
      );
    }

    console.log(
      `Starting ConvertAPI conversion: ${fileName} (${uploadedFile.size} bytes)`
    );

    /*
     * ConvertAPI's universal File -> PDF converter supports
     * both .ppt and .pptx.
     */
    const convertApiUrl =
      "https://v2.convertapi.com/convert/file/to/pdf";

    const convertFormData = new FormData();

    const fileBuffer = await uploadedFile.arrayBuffer();

    const fileBlob = new Blob([fileBuffer], {
      type:
        uploadedFile.type ||
        "application/octet-stream",
    });

    convertFormData.append(
      "File",
      fileBlob,
      fileName
    );

    /*
     * StoreFile=false:
     *
     * ConvertAPI returns the converted file content
     * inside the JSON response as Base64 FileData.
     */
    convertFormData.append(
      "StoreFile",
      "false"
    );

    const convertResponse = await fetch(
      convertApiUrl,
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${apiToken}`,
        },

        body: convertFormData,
      }
    );

    const responseContentType =
      convertResponse.headers.get("content-type") || "";

    if (!convertResponse.ok) {
      const errorText =
        await convertResponse.text();

      console.error(
        "ConvertAPI request failed:",
        convertResponse.status,
        errorText
      );

      let errorMessage =
        "ConvertAPI could not convert this PowerPoint file.";

      try {
        const errorJson =
          JSON.parse(errorText);

        if (
          typeof errorJson?.Message ===
          "string"
        ) {
          errorMessage =
            errorJson.Message;
        } else if (
          typeof errorJson?.message ===
          "string"
        ) {
          errorMessage =
            errorJson.message;
        } else if (
          typeof errorJson?.Error ===
          "string"
        ) {
          errorMessage =
            errorJson.Error;
        }
      } catch {
        // Response wasn't JSON.
      }

      return errorResponse(
        errorMessage,
        convertResponse.status
      );
    }

    /*
     * ConvertAPI normally returns JSON when StoreFile=false.
     */
    if (
      responseContentType.includes(
        "application/json"
      )
    ) {
      const result =
        await convertResponse.json();

      const convertedFile =
        result?.Files?.[0];

      if (!convertedFile) {
        console.error(
          "ConvertAPI response contained no Files array:",
          result
        );

        return errorResponse(
          "ConvertAPI completed the conversion but did not return a PDF file.",
          502
        );
      }

      /*
       * StoreFile=false returns FileData as Base64.
       */
      if (
        typeof convertedFile.FileData ===
        "string" &&
        convertedFile.FileData.length > 0
      ) {
        try {
          const pdfBuffer =
            Buffer.from(
              convertedFile.FileData,
              "base64"
            );

          if (pdfBuffer.length === 0) {
            return errorResponse(
              "ConvertAPI returned an empty PDF.",
              502
            );
          }

          /*
           * Verify PDF signature.
           */
          const signature =
            pdfBuffer
              .subarray(0, 4)
              .toString("ascii");

          if (signature !== "%PDF") {
            console.error(
              "Invalid PDF returned by ConvertAPI."
            );

            return errorResponse(
              "ConvertAPI did not return a valid PDF.",
              502
            );
          }

          const outputFileName =
            fileName.replace(
              /\.[^.]+$/,
              ""
            ) + ".pdf";

          console.log(
            `Conversion successful: ${outputFileName}`
          );

          return new NextResponse(
            pdfBuffer,
            {
              status: 200,

              headers: {
                "Content-Type":
                  "application/pdf",

                "Content-Disposition":
                  `attachment; filename="${encodeURIComponent(
                    outputFileName
                  )}"`,

                "Content-Length":
                  pdfBuffer.length.toString(),

                "Cache-Control":
                  "no-store",
              },
            }
          );
        } catch (error) {
          console.error(
            "Failed to decode ConvertAPI FileData:",
            error
          );

          return errorResponse(
            "The converted PDF data could not be decoded.",
            502
          );
        }
      }

      /*
       * Fallback:
       * If ConvertAPI returns a stored file URL instead,
       * download it from the returned URL.
       */
      if (
        typeof convertedFile.Url ===
        "string"
      ) {
        console.log(
          "ConvertAPI returned a file URL. Downloading PDF..."
        );

        const pdfResponse =
          await fetch(
            convertedFile.Url
          );

        if (!pdfResponse.ok) {
          console.error(
            "Failed to download converted PDF:",
            pdfResponse.status
          );

          return errorResponse(
            "The converted PDF could not be downloaded.",
            502
          );
        }

        const pdfBuffer =
          Buffer.from(
            await pdfResponse.arrayBuffer()
          );

        const signature =
          pdfBuffer
            .subarray(0, 4)
            .toString("ascii");

        if (signature !== "%PDF") {
          return errorResponse(
            "The downloaded conversion result is not a valid PDF.",
            502
          );
        }

        const outputFileName =
          fileName.replace(
            /\.[^.]+$/,
            ""
          ) + ".pdf";

        return new NextResponse(
          pdfBuffer,
          {
            status: 200,

            headers: {
              "Content-Type":
                "application/pdf",

              "Content-Disposition":
                `attachment; filename="${encodeURIComponent(
                  outputFileName
                )}"`,

              "Content-Length":
                pdfBuffer.length.toString(),

              "Cache-Control":
                "no-store",
            },
          }
        );
      }

      console.error(
        "Unexpected ConvertAPI file response:",
        convertedFile
      );

      return errorResponse(
        "ConvertAPI completed the request but did not return usable PDF data.",
        502
      );
    }

    /*
     * Some ConvertAPI configurations can return the
     * converted file directly as binary data.
     */
    if (
      responseContentType.includes(
        "application/pdf"
      ) ||
      responseContentType.includes(
        "application/octet-stream"
      )
    ) {
      const pdfBuffer =
        Buffer.from(
          await convertResponse.arrayBuffer()
        );

      const signature =
        pdfBuffer
          .subarray(0, 4)
          .toString("ascii");

      if (signature !== "%PDF") {
        return errorResponse(
          "ConvertAPI returned an invalid PDF.",
          502
        );
      }

      const outputFileName =
        fileName.replace(
          /\.[^.]+$/,
          ""
        ) + ".pdf";

      return new NextResponse(
        pdfBuffer,
        {
          status: 200,

          headers: {
            "Content-Type":
              "application/pdf",

            "Content-Disposition":
              `attachment; filename="${encodeURIComponent(
                outputFileName
              )}"`,

            "Content-Length":
              pdfBuffer.length.toString(),

            "Cache-Control":
              "no-store",
          },
        }
      );
    }

    console.error(
      "Unexpected ConvertAPI content type:",
      responseContentType
    );

    return errorResponse(
      "ConvertAPI returned an unexpected response.",
      502
    );
  } catch (error) {
    console.error(
      "PowerPoint-to-PDF conversion error:",
      error
    );

    return errorResponse(
      "Something went wrong while converting the PowerPoint file.",
      500
    );
  }
}