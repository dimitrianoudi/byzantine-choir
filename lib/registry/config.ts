import type {
  RegistryDepartmentDefinition,
  RegistryGroup,
} from "@/lib/registry/types";

export const SCHOOL_YEAR_START = "2026-10-05";
export const SCHOOL_YEAR_END = "2027-06-16";

export const REGISTRY_DEPARTMENTS: RegistryDepartmentDefinition[] = [
  {
    id: "a-andron",
    name: "Α Ανδρών",
    shortName: "ΑΑ",
    group: "men",
    weekday: 1,
    weekdayLabel: "Δευτέρα",
    time: "17:30–18:20",
    patron: "Όσιος Δαυίδ ο εν Θεσσαλονίκη",
    image: "/registry/saints/osios-david.jpg",
    order: 1,
    sheetAliases: ["Α Ανδρών", "Α Αντρών", "Α1 Ανδρών"],
  },
  {
    id: "a-gynaikon",
    name: "Α Γυναικών",
    shortName: "ΑΓ",
    group: "women",
    weekday: 1,
    weekdayLabel: "Δευτέρα",
    time: "18:30–19:20",
    patron: "Παναγία η Παραμυθία",
    image: "/registry/saints/panagia-paramythia.jpg",
    order: 2,
    sheetAliases: ["Α Γυναικών", "Γ1 Γυναικών", "Γ1 - Αρχάριο γυναικών"],
  },
  {
    id: "b1-andron",
    name: "Β1 Ανδρών",
    shortName: "Β1",
    group: "men",
    weekday: 3,
    weekdayLabel: "Τετάρτη",
    time: "17:30–18:20",
    patron: "Όσιοι Διονύσιος και Μητροφάνης",
    image: "/registry/saints/osioi-dionysios-mitrofanis.jpg",
    order: 3,
    sheetAliases: ["Β1 Ανδρών", "Β1 - Β Αντρών"],
  },
  {
    id: "b2-andron",
    name: "Β2 Ανδρών",
    shortName: "Β2",
    group: "men",
    weekday: 3,
    weekdayLabel: "Τετάρτη",
    time: "19:30–20:20",
    patron:
      "Άγιοι Πέντε Μάρτυρες Ευστράτιος, Αυξέντιος, Ευγένιος, Μαρδάριος και Ορέστης",
    image: "/registry/saints/agioi-pente-martyres.jpg",
    feast: "13 Δεκεμβρίου",
    order: 4,
    sheetAliases: ["Β2 Ανδρών", "Β2 - Ταχύρυθμο αντρών"],
  },
  {
    id: "b-gynaikon",
    name: "Β Γυναικών",
    shortName: "ΒΓ",
    group: "women",
    weekday: 1,
    weekdayLabel: "Δευτέρα",
    time: "20:30–21:20",
    patron: "Παναγία η Άξιον Εστί",
    image: "/registry/saints/panagia-axion-esti.jpg",
    order: 5,
    sheetAliases: ["Β Γυναικών", "Γ2 Γυναικών", "Γ2 - Β Γυναικών"],
  },
  {
    id: "p1-paidiko",
    name: "Π1 Παιδικό",
    shortName: "Π1",
    group: "kids",
    weekday: 1,
    weekdayLabel: "Δευτέρα",
    time: "16:30–17:20",
    patron: "Όσιος Γεράσιμος ο Μικραγιαννανίτης",
    image: "/registry/saints/agios-gerasimos.jpg",
    order: 6,
    sheetAliases: ["Π1 Παιδικό", "Π1 - Αρχάριο παιδιών"],
  },
  {
    id: "p2-paidiko",
    name: "Π2 Παιδικό",
    shortName: "Π2",
    group: "kids",
    weekday: 3,
    weekdayLabel: "Τετάρτη",
    time: "16:30–17:20",
    patron: "Όσιος Γεώργιος Καρσλίδης",
    image: "/registry/saints/agios-georgios-karslidis.jpg",
    order: 7,
    sheetAliases: ["Π2 Παιδικό", "Π2 - Β παιδιών"],
  },
];

export const GROUP_COLORS: Record<
  RegistryGroup,
  { accent: string; soft: string }
> = {
  men: { accent: "#24466f", soft: "#eaf1f9" },
  women: { accent: "#84264a", soft: "#f8eaf0" },
  kids: { accent: "#34786e", soft: "#e8f4f1" },
};

export function normalizeRegistryText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[΄’'`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("el-GR");
}

export function findDepartmentDefinition(value: string) {
  const normalized = normalizeRegistryText(value);
  return REGISTRY_DEPARTMENTS.find((department) =>
    [department.name, ...department.sheetAliases].some(
      (alias) => normalizeRegistryText(alias) === normalized,
    ),
  );
}

export function getDepartmentDefinition(id: string) {
  return REGISTRY_DEPARTMENTS.find((department) => department.id === id);
}
