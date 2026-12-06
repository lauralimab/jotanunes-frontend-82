import type {
  CompanyProfile,
  ProfileHistoryPage,
} from "../types/profile";

const API_URL = import.meta.env.VITE_API_URL;

async function getProfileResource<T>(
  accessToken: string,
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    `${API_URL}/api/Profile/${path}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    },
  );

  if (!response.ok) {
    let message =
      `Não foi possível carregar as informações do perfil (${response.status}).`;

    try {
      const error = await response.json();

      message =
        error.message ??
        error.Message ??
        message;
    } catch {
      // Mantém a mensagem padrão.
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function getProfileCompany(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CompanyProfile> {
  return getProfileResource<CompanyProfile>(
    accessToken,
    "company",
    signal,
  );
}

export function getProfileHistory(
  accessToken: string,
  pageNumber = 1,
  signal?: AbortSignal,
): Promise<ProfileHistoryPage> {
  const params = new URLSearchParams({
    pageNumber: String(pageNumber),
    pageSize: "15",
  });

  return getProfileResource<ProfileHistoryPage>(
    accessToken,
    `history?${params.toString()}`,
    signal,
  );
}