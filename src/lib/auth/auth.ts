import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { magicLink } from "better-auth/plugins/magic-link";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import db from "@/db/index";
import { and, count, gt, ilike } from "drizzle-orm";
import {
  accounts,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthClientResource,
  oauthConsent,
  oauthRefreshToken,
  oauthResource,
  rateLimit,
  sessions,
  users,
  verification,
} from "../../db/schema/index";
import { renderMagicLinkEmail } from "./magic-link-email";

const MAGIC_LINK_MINUTES = 15;

/**
 * Magic-link requests for this address in the last minute, including the one just stored.
 * The per-IP limit alone lets someone rotating IPs flood one inbox.
 */
async function recentMagicLinks(email: string) {
  const pattern = `%"email":${JSON.stringify(email).replace(/[\\%_]/g, "\\$&")}%`;
  const [{ recent }] = await db
    .select({ recent: count() })
    .from(verification)
    .where(
      and(
        // Mailboxes ignore case, so QA@… and qa@… count as one address.
        ilike(verification.value, pattern),
        gt(verification.createdAt, new Date(Date.now() - 60_000)),
      ),
    );
  return recent;
}

/** What AI assistants connect to; access tokens are bound to exactly this URL. */
// new URL() so a trailing slash in BETTER_AUTH_URL can't produce "//api/mcp".
export const MCP_RESOURCE = new URL(
  "/api/mcp",
  process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
).href;

// Better Auth configuration with magic link (passwordless email) authentication
// See: https://www.better-auth.com/docs/plugins/magic-link
export const auth = betterAuth({
  // The jwt plugin's session-JWT endpoint isn't used; only OAuth access tokens reach /api/mcp.
  disabledPaths: ["/token"],
  database: drizzleAdapter(db, {
    provider: "pg", // PostgreSQL provider
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verification,
      rateLimit: rateLimit,
      jwks,
      oauthClient,
      oauthResource,
      oauthClientResource,
      oauthRefreshToken,
      oauthAccessToken,
      oauthConsent,
      oauthClientAssertion,
    },
  }),
  plugins: [
    // Signs the access tokens that /api/mcp verifies.
    jwt(),
    // Lets admins connect ChatGPT, Claude & co. to /api/mcp via OAuth; tools check the role.
    mcp({
      loginPage: "/anmelden",
      consentPage: "/zugriff-erlauben",
      resource: MCP_RESOURCE,
      // No `email`: assistants request every advertised OIDC scope.
      scopes: ["openid", "profile", "offline_access"],
      // Fallback for clients without CIMD; registering alone grants nothing.
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
    }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    magicLink({
      // Long enough for someone who checks their mail a little later; the link works once.
      expiresIn: MAGIC_LINK_MINUTES * 60,
      // Counted per IP; phones on mobile data often share one, so allow a burst of helpers.
      rateLimit: { window: 60, max: 20 },
      sendMagicLink: async ({ email, url }) => {
        // Silently skip: the previous link still works and the response stays the same.
        if ((await recentMagicLinks(email)) > 1) return;
        const { createTransport } = await import("nodemailer");
        const transport = createTransport({
          host: process.env.EMAIL_SERVER_HOST,
          port: Number(process.env.EMAIL_SERVER_PORT) || 587,
          auth: {
            user: process.env.EMAIL_SERVER_USER,
            pass: process.env.EMAIL_SERVER_PASSWORD,
          },
        });

        const { subject, text, html } = renderMagicLinkEmail({
          url,
          baseUrl: process.env.BETTER_AUTH_URL ?? new URL(url).origin,
          minutesValid: MAGIC_LINK_MINUTES,
        });
        const result = await transport.sendMail({
          to: email,
          from: process.env.EMAIL_FROM,
          subject,
          text,
          html,
        });

        const failed = result.rejected;
        if (failed.length) {
          throw new Error(`Email(s) (${failed.join(", ")}) could not be sent`);
        }
      },
    }),
    // Applies Better Auth's Set-Cookie headers through next/headers in server actions
    // (sign-out); must stay last.
    nextCookies(),
  ],
  hooks: {
    // CLI agents (Claude Code, Codex) register http://localhost callbacks without an
    // application_type; the "web" default rejects those, "native" allows loopback http.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/oauth2/register" || ctx.body?.application_type) return;
      const uris: unknown = ctx.body?.redirect_uris;
      if (Array.isArray(uris) && uris.some((uri) => String(uri).startsWith("http://"))) {
        return { context: { body: { ...ctx.body, application_type: "native" } } };
      }
    }),
  },
  user: {
    // Returned with every session; input: false keeps sign-up from setting it.
    additionalFields: {
      role: { type: "string", required: false, input: false },
      // Overrides the built-in field: the column stays nullable, but Better Auth's session
      // cookie cache rejects a null name (and then reads the database on every request).
      name: { type: "string", required: false, transform: { output: (name) => name ?? "" } },
    },
  },
  // Shared counters, so the magic-link limit holds across server instances.
  rateLimit: {
    storage: "database",
    // Client registration needs no sign-in and adds a row each time.
    customRules: { "/oauth2/register": { window: 60, max: 5 } },
  },
  // Only offered when configured; without credentials the provider would fail at sign-in.
  socialProviders:
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? {
          google: {
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          },
        }
      : {},
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    // Pages read the session from this signed cookie instead of the database; src/proxy.ts
    // keeps it fresh. Writes skip it (see getFreshSession), so revocations and role changes
    // apply to them at once and to pages within maxAge.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  trustedOrigins: [
    ...(process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"]),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ],
});
