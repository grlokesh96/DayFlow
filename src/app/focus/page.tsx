import { PageEnter } from "@/components/ui/motion";
import { FocusPage } from "@/components/focus/focus-page";

export default function FocusRoute() {
  return (
    <PageEnter>
      <FocusPage />
    </PageEnter>
  );
}