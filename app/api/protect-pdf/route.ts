import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function normalizeBoolean(value: FormDataEntryValue | null) {
  return value === "true";
}

export async function POST(request: Request) {
  try {
    const incoming = await request.formData();
    const file = incoming.get("file");
    const userPassword = String(incoming.get("userPassword") ?? "");
    const ownerPassword = String(incoming.get("ownerPassword") ?? "");
    const encryptionAlgorithm = String(incoming.get("encryptionAlgorithm") ?? "Aes256Bit");
    const encryptMeta = normalizeBoolean(incoming.get("encryptMeta"));
    const allowEverything = normalizeBoolean(incoming.get("allowEverything"));
    const printDocument = normalizeBoolean(incoming.get("printDocument"));
    const copyContents = normalizeBoolean(incoming.get("copyContents"));
    const modifyContents = normalizeBoolean(incoming.get("modifyContents"));
    const modifyAnnotations = normalizeBoolean(incoming.get("modifyAnnotations"));
    const fillFormFields = normalizeBoolean(incoming.get("fillFormFields"));
    const assembleDocument = normalizeBoolean(incoming.get("assembleDocument"));

    if (!(file instanceof File)) return NextResponse.json({ error: "Please upload a PDF file." }, { status: 400 });
    if (!isPdf(file)) return NextResponse.json({ error: "Only PDF files are supported." }, { status: 400 });
    if (file.size === 0) return NextResponse.json({ error: "The uploaded PDF is empty." }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "PDF files must be 50 MB or smaller." }, { status: 400 });
    if (!userPassword.trim()) return NextResponse.json({ error: "Please enter a password to protect the PDF." }, { status: 400 });
    if (userPassword.length < 4) return NextResponse.json({ error: "Password must be at least 4 characters long." }, { status: 400 });
    if (ownerPassword && ownerPassword.length < 4) return NextResponse.json({ error: "Owner password must be at least 4 characters long." }, { status: 400 });

    const allowedAlgorithms = new Set(["Standard40Bit", "Standard128Bit", "Aes128Bit", "Aes256Bit"]);
    if (!allowedAlgorithms.has(encryptionAlgorithm)) return NextResponse.json({ error: "Invalid encryption algorithm." }, { status: 400 });

    const apiToken = process.env.CONVERTAPI_SECRET;
    if (!apiToken) {
      return NextResponse.json({ error: "ConvertAPI is not configured. Add CONVERTAPI_SECRET to .env.local." }, { status: 500 });
    }

    const body = new FormData();
    body.append("File", file, file.name);
    body.append("UserPassword", userPassword);
    body.append("EncryptionAlgorithm", encryptionAlgorithm);
    body.append("EncryptMeta", String(encryptMeta));
    body.append("StoreFile", "false");
    if (ownerPassword.trim()) body.append("OwnerPassword", ownerPassword);
    body.append("AllowEverything", String(allowEverything));
    body.append("PrintDocument", String(allowEverything || printDocument));
    body.append("CopyContents", String(allowEverything || copyContents));
    body.append("ModifyContents", String(allowEverything || modifyContents));
    body.append("ModifyAnnotations", String(allowEverything || modifyAnnotations));
    body.append("FillFormFields", String(allowEverything || fillFormFields));
    body.append("AssembleDocument", String(allowEverything || assembleDocument));

    const response = await fetch("https://v2.convertapi.com/convert/pdf/to/protect", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}` },
      body,
    });

    const contentType = response.headers.get("content-type") ?? "";
    const responseBuffer = await response.arrayBuffer();

    if (!response.ok) {
      let message = "ConvertAPI could not protect this PDF.";
      if (contentType.includes("application/json")) {
        try {
          const parsed = JSON.parse(new TextDecoder().decode(responseBuffer));
          message = parsed?.Message || parsed?.message || parsed?.error || message;
        } catch {}
      } else {
        const text = new TextDecoder().decode(responseBuffer).trim();
        if (text) message = text.slice(0, 500);
      }
      return NextResponse.json({ error: message }, { status: 502 });
    }

    let pdfBytes = responseBuffer;
    if (!contentType.includes("application/pdf")) {
      try {
        const parsed = JSON.parse(new TextDecoder().decode(responseBuffer));
        const fileData = parsed?.Files?.[0]?.FileData;
        const fileUrl = parsed?.Files?.[0]?.Url;
        if (typeof fileData === "string") {
          const binary = Buffer.from(fileData, "base64");
          pdfBytes = binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength) as ArrayBuffer;
        } else if (typeof fileUrl === "string" && fileUrl) {
          const downloadResponse = await fetch(fileUrl);
          if (!downloadResponse.ok) throw new Error("The protected PDF could not be downloaded from ConvertAPI.");
          pdfBytes = await downloadResponse.arrayBuffer();
        } else {
          throw new Error("ConvertAPI returned an unexpected response.");
        }
      } catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : "Unexpected ConvertAPI response." }, { status: 502 });
      }
    }

    const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 5));
    if (pdfHeader !== "%PDF-") return NextResponse.json({ error: "The protected file returned by ConvertAPI was not a valid PDF." }, { status: 502 });

    const safeBaseName = file.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "-") || "document";
    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeBaseName}-protected.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Protect PDF error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Something went wrong while protecting the PDF." }, { status: 500 });
  }
}
