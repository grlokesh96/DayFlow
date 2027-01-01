import { PageEnter } from "@/components/ui/motion";
import { SettingsPanel } from "@/components/settings/settings-panel";

export default function SettingsPage() {
  return (
    <PageEnter>
      <SettingsPanel />
    </PageEnter>
  );
}
