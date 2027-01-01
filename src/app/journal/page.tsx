import { PageEnter } from "@/components/ui/motion";
import { JournalPage } from "@/components/journal/journal-page";
export default function JournalRoutePage(){ return (
    <PageEnter>
      <JournalPage />
    </PageEnter>
  ); }
