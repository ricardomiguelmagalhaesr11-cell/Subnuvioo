export const dynamic = "force-dynamic";

// The subtitle addon does not depend on PostgreSQL.
export function GET() {
  return Response.json({ ok: true });
}
