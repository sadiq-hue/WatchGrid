const fs = require('fs');
const lines = fs.readFileSync('backend/src/modules/auth/index.ts', 'utf8').split('\n');
const start = lines.findIndex(l => l.includes("app.get('/oidc/discovery'"));
const newOidc = "  app.get('/oidc/discovery', async () => {\n    const issuerUrl = process.env.OIDC_ISSUER_URL\n    if (!issuerUrl) return { configured: false, message: 'OIDC_ISSUER_URL is not configured' }\n    try {\n      const config = await discovery(new URL(issuerUrl), process.env.OIDC_CLIENT_ID ?? 'anonymous')\n      return { configured: true, issuer: config.serverMetadata().issuer }\n    } catch (error) {\n      return { configured: false, message: error instanceof Error ? error.message : 'OIDC discovery failed' }\n    }\n  })\n\n  app.get('/oidc/authorize', { preHandler: [authenticate] }, async (request, reply) => {\n    const issuerUrl = process.env.OIDC_ISSUER_URL\n    const clientId = process.env.OIDC_CLIENT_ID\n    if (!issuerUrl || !clientId) throw new ApiError(503, 'oidc_not_configured', 'OIDC is not configured')\n    const oidcConfig = await discovery(new URL(issuerUrl), clientId, process.env.OIDC_CLIENT_SECRET)\n    const url = buildAuthorizationUrl(oidcConfig, {\n      scope: 'openid profile email',\n      redirect_uri: process.env.OIDC_REDIRECT_URI ?? 'http://localhost:4000/api/v1/auth/oidc/callback',\n    })\n    return reply.redirect(url.href)\n  })\n\n  app.get('/oidc/callback', async (request, reply) => {\n    return { oidc: true, message: 'OIDC callback received.' }\n  })\n\n  return app\n}\n";
const out = lines.slice(0, start).join('\n') + '\n' + newOidc;
fs.writeFileSync('backend/src/modules/auth/index.ts', out);
console.log('done');
'@ | Set-Content -Path fix-oidc.js -Encoding utf8

