import type { CustomAnswer, Profile } from '@/types';
import type {
  ChoiceMatcherInput,
  ClassificationResult,
  FieldClassifierInput,
  FormAnalyzerInput,
  UrlClassificationResult,
  UrlClassifierInput,
  TransformResult,
  ValueTransformerInput,
  ChoiceMatchResult,
} from './deep-analyzer/types';

export interface AIGenerateParams {
  question: string;
  jobDescription?: string;
  userProfile: Profile;
  previousAnswers?: CustomAnswer[];
  tone?: 'formal' | 'casual' | 'confident';
  maxLength?: number;
  language?: 'pt-BR' | 'en';
}

export interface AIProvider {
  name: string;
  /** Geração de respostas dissertativas. */
  generateAnswer(params: AIGenerateParams): Promise<string>;
  /** Classifica um único campo (Prompt D1). */
  classifyField(input: FieldClassifierInput): Promise<ClassificationResult>;
  /** Classifica batch de campos (Prompt D2). */
  analyzeForm(input: FormAnalyzerInput): Promise<{
    classifications: ClassificationResult[];
    formSummary?: string;
    tokensUsed?: { input: number; output: number };
  }>;
  /** Decide qual URL aplicar num campo (Prompt D3). */
  classifyUrl(input: UrlClassifierInput): Promise<UrlClassificationResult>;
  /** Transforma valor do perfil no formato do campo (Prompt D4). */
  transformValue(input: ValueTransformerInput): Promise<TransformResult>;
  /** Escolhe opção de select/radio semanticamente (Prompt D5). */
  matchChoice(input: ChoiceMatcherInput): Promise<ChoiceMatchResult>;
}
