/** iPhones report here when they can't make sense of a card or an answer. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) < 20_000) console.warn("[APPLE]", (await request.text()).slice(0, 2000));
  return new Response(null, { status: 200 });
}
