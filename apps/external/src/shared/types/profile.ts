export type ProfileAddress = {
    street: string;
    number: string;
    complement: string | null;
    neighborhood: string;
    city: string;
    state: string;
    zipCode: string;
};

export type CompanyProfile = {
    id: number;
    cnpj: string;
    formattedCnpj: string;
    corporateName: string;
    tradeName: string;
    stateRegistration: string | null;
    email: string;
    phone: string;
    responsibleName: string;
    status: number;
    statusDescription: string;
    supplierType: 1 | 2 | 3;
    supplierTypeDescription: string;
    address: ProfileAddress;
    createdAt: string;
    updatedAt: string;
};

export type ProfileChange = {
    id: number;
    type: 1 | 2 | 3;
    typeDescription: string;
    performedByName: string;
    changedAt: string;
};

export type ProfileHistoryPage = {
    items: ProfileChange[];
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalCount: number;
};