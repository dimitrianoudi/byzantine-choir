export type RegistryGroup = "men" | "women" | "kids";
export type AttendanceStatus = "present" | "absent" | "excused" | null;

export type RegistryDepartmentDefinition = {
  id: string;
  name: string;
  shortName: string;
  group: RegistryGroup;
  weekday: 1 | 3;
  weekdayLabel: "Δευτέρα" | "Τετάρτη";
  time: string;
  patron: string;
  image: string;
  feast?: string;
  order: number;
  sheetAliases: string[];
};

export type RegistryLesson = {
  id: string;
  columnIndex: number;
  columnLetter: string;
  date: string;
  label: string;
  monthKey: string;
  isHoliday: boolean;
};

export type RegistryStudent = {
  id: string;
  sheetRow: number;
  name: string;
  role: string;
  phone: string;
  email: string;
  age: string;
  previousClass: string;
  notes: string;
  attendance: Record<string, AttendanceStatus>;
};

export type RegistryDepartment = RegistryDepartmentDefinition & {
  sheetTitle: string;
  studentCount: number;
  students: RegistryStudent[];
  lessons: RegistryLesson[];
  revision: string;
  nextLessonDate: string | null;
};

export type RegistryDepartmentSummary =
  RegistryDepartmentDefinition & {
    studentCount: number;
    nextLessonDate: string | null;
  };

export type RegistryAccessRole = "department_leader" | "treasurer";

export type RegistryAccessGrant = {
  email: string;
  role: RegistryAccessRole;
  departmentIds: string[];
  updatedAt: string;
  updatedBy: string;
};

export type RegistryAccessManifest = {
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  grants: RegistryAccessGrant[];
};

export type StoredRegistryAccessManifest = {
  manifest: RegistryAccessManifest;
  etag: string | null;
  source: "s3" | "empty";
};

export type RegistryActor = {
  email: string;
  role: "owner" | RegistryAccessRole;
  departmentIds: string[];
};

export type AttendanceChange = {
  studentId: string;
  lessonId: string;
  status: AttendanceStatus;
};

export type LessonLogEntry = {
  departmentId: string;
  date: string;
  summary: string;
  notes: string;
  updatedAt: string;
  updatedBy: string;
};

export type PublicLessonLogEntry = {
  departmentId: string;
  date: string;
  summary: string;
};
