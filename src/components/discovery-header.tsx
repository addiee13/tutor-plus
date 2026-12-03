import "server-only";
import { getActor } from "@/domains/auth/service";
import type { Actor } from "@/domains/auth/policy";
import { publicConfig } from "@/lib/supabase/config";
import { createUserClient } from "@/lib/supabase/server";
import { AppHeader, PublicHeader } from "./shell";

/** Public discovery stays accessible while retaining verified account navigation. */
export async function DiscoveryHeader() {
  if (!publicConfig()) return <PublicHeader />;
  let actor: Actor | null = null;
  try {
    actor = await getActor(await createUserClient());
  } catch {
    // Discovery remains public when no usable account session is available.
  }
  return actor ? <AppHeader actor={actor} /> : <PublicHeader />;
}
