/** Checklist fields used to prove document applicability; the API returns other compliance data too. */
export type ChecklistDocumentItem = {
  documentTypeId: number;
  documentId: number | null;
};

export type ChecklistWorker = {
  workerId: number;
  onboardingItems: ChecklistDocumentItem[] | null;
  items: ChecklistDocumentItem[] | null;
};

export type ComplianceChecklist = {
  supplyRequestId: number;
  companyId: number;
  workSiteId: number;
  onboardingItems: ChecklistDocumentItem[] | null;
  recurringCompanyItems: ChecklistDocumentItem[] | null;
  workers: ChecklistWorker[] | null;
};
