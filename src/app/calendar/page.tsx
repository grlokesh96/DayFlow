import { PageEnter } from "@/components/ui/motion";
import { CalendarPage } from "@/components/calendar/calendar-page";

export default function CalendarRoute() {
  return (
    <PageEnter>
      <CalendarPage />
    </PageEnter>
  );
}
