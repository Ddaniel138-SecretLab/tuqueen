import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const limit = req.nextUrl.searchParams.get("limit") || "5";
  const scriptUrl = process.env.GOOGLE_SCRIPT_URL;

  if (!scriptUrl) {
    return NextResponse.json(
      {
        status: "error",
        code: "MISSING_CONFIG",
        message: "GOOGLE_SCRIPT_URL is not configured on the server.",
      },
      { status: 500 }
    );
  }

  try {
    const url = `${scriptUrl}?action=overview&limit=${encodeURIComponent(limit)}`;
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Overview fetch error:", error);
    return NextResponse.json(
      {
        status: "error",
        code: "UPSTREAM_FETCH_FAILED",
        message: "Failed to retrieve overview data from Google Sheets.",
      },
      { status: 502 }
    );
  }
}