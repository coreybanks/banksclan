// Banksclan Worker — Workers + Assets serves static files.
// Homarr moved to home.banksclan.com via Tunnel (Google auth via Access).

export default {
  async fetch(request, env) {
    return await env.ASSETS.fetch(request);
  },
};
