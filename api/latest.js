import { fetchLatest, isValidFrom } from "../feed/latest.js";

/**
 * GET /api/latest?from=YYYY-MM-DD: the trading days a phone does not have yet.
 * @param {Request} request
 */
export async function GET(request) {
  const from = new URL(request.url).searchParams.get("from");
  if (!isValidFrom(from)) return Response.json({ error: "bad from" }, { status: 400 });
  try {
    return Response.json(await fetchLatest(from), {
      // No stale-while-revalidate: someone who opens the app once a day would always get yesterday's answer.
      headers: { "Cache-Control": "public, max-age=300, s-maxage=900" },
    });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "prices unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
