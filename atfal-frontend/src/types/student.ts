import type { Gender } from "@/lib/gender";

export type StudentGroupRef = {
  _id: string;
  name: string;
  isActive: boolean;
  park?: {
    _id: string;
    name: string;
    city?: { _id: string; name: string };
  };
};

export type Student = {
  _id: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: Gender;
  contactNumber: string;
  address: string;
  group: StudentGroupRef;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StudentsStatusFilter = "all" | "active" | "inactive";

export type ListStudentsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: StudentsStatusFilter;
  group?: string;
  park?: string;
  gender?: Gender | "all";
  sortBy?: "name" | "dateOfBirth" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListStudentsResponse = {
  students: Student[];
  pagination: PaginationMeta;
};

export type CreateStudentPayload = {
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: Gender;
  contactNumber: string;
  address?: string;
  group: string;
  isActive?: boolean;
};

/** A valid row from an import preview, as the server summarises it. */
export type StudentImportSample = {
  row: number;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: Gender;
  /** "City / Park / Group" */
  group: string;
  isActive: boolean;
};

export type UpdateStudentPayload = {
  name?: string;
  fatherName?: string;
  dateOfBirth?: string;
  gender?: Gender;
  contactNumber?: string;
  address?: string;
};
