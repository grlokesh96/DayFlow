import { redirect } from "next/navigation";

/**
 * Tasks live on the Today dashboard (timeline + priorities) in Phase 2,
 * backed by the same store. The dedicated Tasks workspace arrives in a
 * later phase; until then this route forwards to Today.
 */
export default function TasksPage() {
  redirect("/");
}
