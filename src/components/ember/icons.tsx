import { forwardRef } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";
import type { Icon as PhosphorIcon, IconWeight } from "@phosphor-icons/react";
export type { LucideIcon } from "lucide-react";
import { AnchorIcon } from "@phosphor-icons/react/dist/csr/Anchor";
import { OrangeSliceIcon } from "@phosphor-icons/react/dist/csr/OrangeSlice";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { BarbellIcon } from "@phosphor-icons/react/dist/csr/Barbell";
import { BellRingingIcon } from "@phosphor-icons/react/dist/csr/BellRinging";
import { BicycleIcon } from "@phosphor-icons/react/dist/csr/Bicycle";
import { BookOpenTextIcon } from "@phosphor-icons/react/dist/csr/BookOpenText";
import { BooksIcon } from "@phosphor-icons/react/dist/csr/Books";
import { BowlFoodIcon } from "@phosphor-icons/react/dist/csr/BowlFood";
import { CalendarDotsIcon } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { CheckSquareIcon } from "@phosphor-icons/react/dist/csr/CheckSquare";
import { CoffeeIcon } from "@phosphor-icons/react/dist/csr/Coffee";
import { DotsSixVerticalIcon } from "@phosphor-icons/react/dist/csr/DotsSixVertical";
import { DropIcon } from "@phosphor-icons/react/dist/csr/Drop";
import { FireIcon } from "@phosphor-icons/react/dist/csr/Fire";
import { FlagPennantIcon } from "@phosphor-icons/react/dist/csr/FlagPennant";
import { HeartIcon } from "@phosphor-icons/react/dist/csr/Heart";
import { HeartbeatIcon } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { HouseSimpleIcon } from "@phosphor-icons/react/dist/csr/HouseSimple";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { MoonStarsIcon } from "@phosphor-icons/react/dist/csr/MoonStars";
import { MountainsIcon } from "@phosphor-icons/react/dist/csr/Mountains";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { PawPrintIcon } from "@phosphor-icons/react/dist/csr/PawPrint";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { PersonSimpleIcon } from "@phosphor-icons/react/dist/csr/PersonSimple";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { SneakerMoveIcon } from "@phosphor-icons/react/dist/csr/SneakerMove";
import { SunHorizonIcon } from "@phosphor-icons/react/dist/csr/SunHorizon";
import { TimerIcon } from "@phosphor-icons/react/dist/csr/Timer";
import { TrashSimpleIcon } from "@phosphor-icons/react/dist/csr/TrashSimple";
import { UserCircleIcon } from "@phosphor-icons/react/dist/csr/UserCircle";
import { WavesIcon } from "@phosphor-icons/react/dist/csr/Waves";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";

// Semantic icons have soft duotone fills; small action glyphs stay crisp.
function appIcon(Icon: PhosphorIcon, name: string, weight: IconWeight = "duotone"): LucideIcon {
  const Component = forwardRef<SVGSVGElement, LucideProps>(
    ({ strokeWidth, absoluteStrokeWidth, ...props }, ref) => {
      void absoluteStrokeWidth;
      return (
        <Icon
          ref={ref}
          size={20}
          weight={weight === "regular" && Number(strokeWidth) > 2 ? "bold" : weight}
          aria-hidden={props["aria-label"] ? undefined : true}
          {...props}
        />
      );
    },
  );
  Component.displayName = name;
  return Component;
}
export const Activity = appIcon(HeartbeatIcon, "Activity", "duotone");
export const Anchor = appIcon(AnchorIcon, "Anchor", "duotone");
export const Apple = appIcon(OrangeSliceIcon, "Apple", "duotone");
export const ArrowDown = appIcon(ArrowDownIcon, "ArrowDown", "regular");
export const ArrowRight = appIcon(ArrowRightIcon, "ArrowRight", "regular");
export const ArrowUp = appIcon(ArrowUpIcon, "ArrowUp", "regular");
export const ArrowUpRight = appIcon(ArrowUpRightIcon, "ArrowUpRight", "regular");
export const Bell = appIcon(BellRingingIcon, "Bell", "duotone");
export const Bike = appIcon(BicycleIcon, "Bike", "duotone");
export const BookOpen = appIcon(BookOpenTextIcon, "BookOpen", "duotone");
export const CalendarDays = appIcon(CalendarDotsIcon, "CalendarDays", "duotone");
export const Check = appIcon(CheckIcon, "Check", "regular");
export const ChevronDown = appIcon(CaretDownIcon, "ChevronDown", "regular");
export const ChevronLeft = appIcon(CaretLeftIcon, "ChevronLeft", "regular");
export const ChevronRight = appIcon(CaretRightIcon, "ChevronRight", "regular");
export const CircleUser = appIcon(UserCircleIcon, "CircleUser", "duotone");
export const Coffee = appIcon(CoffeeIcon, "Coffee", "duotone");
export const Droplets = appIcon(DropIcon, "Droplets", "duotone");
export const Dumbbell = appIcon(BarbellIcon, "Dumbbell", "duotone");
export const Flag = appIcon(FlagPennantIcon, "Flag", "duotone");
export const Flame = appIcon(FireIcon, "Flame", "duotone");
export const Footprints = appIcon(SneakerMoveIcon, "Footprints", "duotone");
export const GraduationCap = appIcon(BooksIcon, "GraduationCap", "duotone");
export const GripVertical = appIcon(DotsSixVerticalIcon, "GripVertical", "regular");
export const Heart = appIcon(HeartIcon, "Heart", "duotone");
export const ListTodo = appIcon(CheckSquareIcon, "ListTodo", "duotone");
export const Moon = appIcon(MoonStarsIcon, "Moon", "duotone");
export const Mountain = appIcon(MountainsIcon, "Mountain", "duotone");
export const Pause = appIcon(PauseIcon, "Pause", "regular");
export const Pencil = appIcon(PencilSimpleIcon, "Pencil", "regular");
export const PersonStanding = appIcon(PersonSimpleIcon, "PersonStanding", "duotone");
export const Play = appIcon(PlayIcon, "Play", "duotone");
export const Plus = appIcon(PlusIcon, "Plus", "regular");
export const Repeat2 = appIcon(ArrowsClockwiseIcon, "Repeat2", "regular");
export const RotateCcw = appIcon(ArrowCounterClockwiseIcon, "RotateCcw", "regular");
export const Search = appIcon(MagnifyingGlassIcon, "Search", "regular");
export const ShieldCheck = appIcon(ShieldCheckIcon, "ShieldCheck", "duotone");
export const Sparkles = appIcon(PawPrintIcon, "Sparkles", "duotone");
export const Sun = appIcon(SunHorizonIcon, "Sun", "duotone");
export const Timer = appIcon(TimerIcon, "Timer", "duotone");
export const Trash2 = appIcon(TrashSimpleIcon, "Trash2", "regular");
export const Utensils = appIcon(BowlFoodIcon, "Utensils", "duotone");
export const Waves = appIcon(WavesIcon, "Waves", "duotone");
export const X = appIcon(XIcon, "X", "regular");
export const Home = appIcon(HouseSimpleIcon, "Home");
