// Banksclan Worker — Workers + Assets serves static files.
// Homarr moved to home.banksclan.com via Tunnel (Google auth via Access).

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('X-Worker-Diag', 'banksclan-worker');
    return new Response(response.body, {
      status: response.status,
      headers,
    });
  },
};
