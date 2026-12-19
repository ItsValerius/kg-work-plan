"use server";

import { auth } from "@/lib/auth/auth";
import { headers } from "next/headers";

/**
 * Signs the visitor out. Better Auth's nextCookies plugin deletes the session cookies through
 * next/headers, and deleting cookies in a server action also clears the browser's cached pages
 * (the prefetched App Shell holds session data, see getSession), so the caller can navigate
 * with router.push.
 */
export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
}
