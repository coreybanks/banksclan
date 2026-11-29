// Banksclan Worker — serves static assets via Workers + Assets.
// Homarr moved to home.banksclan.com via Tunnel (Google auth via Access).

export default {
  async fetch(request) {
    return fetch(request);
  },
};
