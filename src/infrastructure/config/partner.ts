import { parseEnv } from "./env";

export interface PartnerOrganizationConfig {
  initiativeName: string;
  extensionProgram: string;
  partnerName: string;
  partnerDescription: string;
  partnerContact: string;
}

const DEFAULT_PARTNER_NAME = "Projeto Mãos de Ajudar";
const DEFAULT_PARTNER_DESCRIPTION =
  "Organização social parceira responsável pela triagem, recebimento físico e encaminhamento social ou ambiental dos equipamentos doados.";
const DEFAULT_PARTNER_CONTACT =
  "Contato oficial da organização parceira a ser confirmado antes da publicação.";

/**
 * Retorna os dados institucionais parametrizados da iniciativa aberta (ECOENG)
 * e da organização social parceira.
 */
export function getPartnerConfig(
  rawEnv: Record<string, string | undefined> = process.env,
): PartnerOrganizationConfig {
  const env = parseEnv(rawEnv);

  return {
    initiativeName: "EcoRecicla",
    extensionProgram: "ECOENG",
    partnerName: env.PARTNER_ORG_NAME ?? DEFAULT_PARTNER_NAME,
    partnerDescription:
      env.PARTNER_ORG_DESCRIPTION ?? DEFAULT_PARTNER_DESCRIPTION,
    partnerContact: env.PARTNER_ORG_CONTACT ?? DEFAULT_PARTNER_CONTACT,
  };
}
