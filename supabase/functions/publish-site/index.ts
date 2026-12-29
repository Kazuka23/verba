// Meminta Cloudflare Pages membangun ulang situs setelah artikel berubah.
// Alamat Deploy Hook bersifat rahasia: siapa pun yang tahu bisa memicu build.
// Karena itu alamatnya disimpan sebagai secret PAGES_DEPLOY_HOOK, tidak di repo.

const HOOK = /^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[\w-]+$/;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const answer = (status: number, code: string) =>
  Response.json({ code }, { status, headers: cors });

/** Bertanya ke database dengan login pemanggil, jadi aturannya hanya ada di satu tempat. */
async function isMember(request: Request): Promise<boolean> {
  const authorization = request.headers.get("authorization");
  const apikey = request.headers.get("apikey");
  if (!authorization || !apikey) return false;
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/my_profile`, {
    method: "POST",
    headers: { authorization, apikey, "content-type": "application/json" },
    body: "{}",
  });
  return response.ok && (await response.json()) !== null;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return answer(405, "method");
  try {
    if (!(await isMember(request))) return answer(403, "not_member");
    const hook = Deno.env.get("PAGES_DEPLOY_HOOK")?.trim() ?? "";
    if (!HOOK.test(hook)) return answer(503, "no_hook");
    const response = await fetch(hook, { method: "POST" });
    return response.ok ? answer(200, "started") : answer(502, "hook_failed");
  } catch {
    return answer(502, "hook_failed");
  }
});
