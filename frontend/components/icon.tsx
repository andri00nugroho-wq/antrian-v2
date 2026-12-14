import { config, type SizeProp } from "@fortawesome/fontawesome-svg-core";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons/faWhatsapp";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

config.autoAddCss = false;
import {
  faArrowLeft,
  faArrowRight,
  faBars,
  faBell,
  faBolt,
  faBullhorn,
  faBuildingColumns,
  faCalendarCheck,
  faCalendarDays,
  faChartSimple,
  faCheck,
  faCheckDouble,
  faChevronRight,
  faCircleCheck,
  faCircleInfo,
  faClock,
  faClockRotateLeft,
  faCloud,
  faCompress,
  faDesktop,
  faEllipsisVertical,
  faEnvelope,
  faExpand,
  faFilter,
  faFlagCheckered,
  faForwardStep,
  faGaugeHigh,
  faGear,
  faHeadset,
  faIdCard,
  faLink,
  faLocationDot,
  faLock,
  faMagnifyingGlass,
  faPenToSquare,
  faPhone,
  faPlay,
  faPlus,
  faPrint,
  faQrcode,
  faRefresh,
  faRightFromBracket,
  faRotateLeft,
  faRoute,
  faServer,
  faShieldHalved,
  faSpinner,
  faSquareCheck,
  faStar as faStarSolid,
  faStore,
  faTicket,
  faTrash,
  faTriangleExclamation,
  faUser,
  faUserShield,
  faUsers,
  faVolumeHigh,
  faVolumeXmark,
  faWifi,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import {
  faCalendar,
  faClock as faClockRegular,
  faComment,
  faStar as faStarRegular,
  faUser as faUserRegular,
} from "@fortawesome/free-regular-svg-icons";

const icons = {
  arrowLeft: faArrowLeft,
  arrowRight: faArrowRight,
  bars: faBars,
  bell: faBell,
  bolt: faBolt,
  building: faBuildingColumns,
  calendar: faCalendar,
  calendarCheck: faCalendarCheck,
  calendarDays: faCalendarDays,
  chart: faChartSimple,
  check: faCheck,
  checkDouble: faCheckDouble,
  chevronRight: faChevronRight,
  circleCheck: faCircleCheck,
  circleInfo: faCircleInfo,
  clock: faClock,
  clockRegular: faClockRegular,
  clockRotate: faClockRotateLeft,
  cloud: faCloud,
  comment: faComment,
  whatsapp: faWhatsapp,
  compress: faCompress,
  desktop: faDesktop,
  ellipsis: faEllipsisVertical,
  email: faEnvelope,
  expand: faExpand,
  filter: faFilter,
  flag: faFlagCheckered,
  forward: faForwardStep,
  gauge: faGaugeHigh,
  gear: faGear,
  megaphone: faBullhorn,
  headset: faHeadset,
  idCard: faIdCard,
  link: faLink,
  location: faLocationDot,
  lock: faLock,
  search: faMagnifyingGlass,
  edit: faPenToSquare,
  phone: faPhone,
  play: faPlay,
  plus: faPlus,
  print: faPrint,
  qrcode: faQrcode,
  refresh: faRefresh,
  logout: faRightFromBracket,
  rotateLeft: faRotateLeft,
  route: faRoute,
  server: faServer,
  shield: faShieldHalved,
  spinner: faSpinner,
  squareCheck: faSquareCheck,
  star: faStarSolid,
  starRegular: faStarRegular,
  store: faStore,
  ticket: faTicket,
  trash: faTrash,
  warning: faTriangleExclamation,
  user: faUser,
  userRegular: faUserRegular,
  userShield: faUserShield,
  users: faUsers,
  volume: faVolumeHigh,
  volumeOff: faVolumeXmark,
  wifi: faWifi,
  xmark: faXmark,
} as const;

export type IconName = keyof typeof icons | "goldBar";

interface IconProps {
  name: IconName;
  className?: string;
  size?: SizeProp;
  spin?: boolean;
  title?: string;
}

export function GoldBarIcon({ className }: { className?: string }) {
  return (
    <img
      src="/emas-rei.webp"
      alt=""
      aria-hidden="true"
      className={className ? `shrink-0 rounded object-contain ${className}` : "h-5 w-5 shrink-0 rounded object-contain"}
    />
  );
}

export function Icon({ name, className, size = "sm", spin, title }: IconProps) {
  if (name === "goldBar") {
    return <GoldBarIcon className={className} />;
  }
  return (
    <FontAwesomeIcon
      icon={icons[name]}
      className={className}
      size={size}
      spin={spin}
      title={title}
      aria-hidden={title ? undefined : true}
      fixedWidth
    />
  );
}
