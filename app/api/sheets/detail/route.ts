import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const table = (searchParams.get("table") || "").trim();
  const type = searchParams.get("type") || "all";
  const date = searchParams.get("date") || "";
  const page = searchParams.get("page") || "1";
  const limit = searchParams.get("limit") || "10";

  if (!table) {
    return NextResponse.json(
      {
        status: "error",
        code: "INVALID_QUERY",
        message: "Query parameter 'table' is required.",
      },
      { status: 400 }
    );
  }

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
    const query = new URLSearchParams({
      action: "detail",
      table,
      type,
      date,
      page,
      limit,
    });

    const res = await fetch(`${scriptUrl}?${query.toString()}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Detail fetch error:", error);
    return NextResponse.json(
      {
        status: "error",
        code: "UPSTREAM_FETCH_FAILED",
        message: "Failed to retrieve table details from Google Sheets.",
      },
      { status: 502 }
    );
  }
}