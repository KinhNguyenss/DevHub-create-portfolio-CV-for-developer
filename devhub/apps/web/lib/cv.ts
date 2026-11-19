import type { CreateCvRequest, CvContent, CvDto, CvSummaryDto, CvSyncPart } from "@devhub/shared-types";
import { authRequest } from "./session";

export const CV_SYNC_LABELS: Record<CvSyncPart, string> = {
  skills: "Kỹ năng",
  experience: "Kinh nghiệm",
  education: "Học vấn",
  projects: "Dự án",
  certificates: "Chứng chỉ",
};

export const cvApi = {
  list: () => authRequest<CvSummaryDto[]>("/cvs"),
  get: (id: string) => authRequest<CvDto>(`/cvs/${id}`),
  create: (body: CreateCvRequest) => authRequest<CvDto>("/cvs", { method: "POST", body }),
  update: (id: string, body: { updatedAt: string; title?: string; content?: CvContent }) => authRequest<CvDto>(`/cvs/${id}`, { method: "PUT", body }),
  remove: (id: string) => authRequest<void>(`/cvs/${id}`, { method: "DELETE" }),
  duplicate: (id: string) => authRequest<CvDto>(`/cvs/${id}/duplicate`, { method: "POST" }),
  sync: (id: string, body: { updatedAt: string; portfolioId: string; parts: CvSyncPart[] }) => authRequest<CvDto>(`/cvs/${id}/sync`, { method: "POST", body }),
  exported: (id: string) => authRequest<CvDto>(`/cvs/${id}/exported`, { method: "POST" }),
};
