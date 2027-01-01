import { PageEnter } from "@/components/ui/motion";
import { GoalsPage } from "@/components/goals/goals-page";

export default function GoalsRoute() {
  return (
    <PageEnter>
      <GoalsPage />
    </PageEnter>
  );
}
