import {
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Moon,
  PenLine,
  Sparkles,
  Sun,
  Timer,
} from "lucide-react";

/** Static icon renderer for habits (avoids dynamic component creation). */
export function HabitIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  switch (icon) {
    case "dumbbell":
      return <Dumbbell className={className} aria-hidden />;
    case "book":
      return <BookOpen className={className} aria-hidden />;
    case "droplet":
      return <Droplets className={className} aria-hidden />;
    case "code":
      return <Code2 className={className} aria-hidden />;
    case "graduation":
      return <GraduationCap className={className} aria-hidden />;
    case "brain":
      return <Brain className={className} aria-hidden />;
    case "moon":
      return <Moon className={className} aria-hidden />;
    case "pen":
      return <PenLine className={className} aria-hidden />;
    case "heart":
      return <HeartPulse className={className} aria-hidden />;
    case "timer":
      return <Timer className={className} aria-hidden />;
    case "sun":
      return <Sun className={className} aria-hidden />;
    default:
      return <Sparkles className={className} aria-hidden />;
  }
}
