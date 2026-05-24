import { InboxClient } from "./inbox-client";
import { loadPendingProposals } from "@/lib/data/server";

export default async function InboxPage() {
  const batches = await loadPendingProposals();
  return <InboxClient batches={batches} />;
}
