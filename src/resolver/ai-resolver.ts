import type { AIProvider } from '@/ai/provider';
import type { Profile } from '@/types';

export interface AIResolveParams {
  question: string;
  jobDescription?: string;
  profile: Profile;
  maxLength?: number;
  language?: 'pt-BR' | 'en';
}

export async function resolveWithAI(
  provider: AIProvider,
  params: AIResolveParams,
): Promise<string> {
  return provider.generateAnswer({
    question: params.question,
    jobDescription: params.jobDescription,
    userProfile: params.profile,
    maxLength: params.maxLength,
    language: params.language,
  });
}
