export type PackFormat = 'mcq' | 'performance' | 'mixed';

export type ClusterType = 'kind-1node' | 'kind-2node' | 'vm-kubeadm';

export interface Domain {
  id: string;
  name: string;
  weight: number;
}

export interface PackFile {
  id: string;
  name: string;
  version: string;
  format: PackFormat;
  order?: number;
  k8sVersion?: string;
  durationMinutes: number;
  passingScore: number;
  domains: Domain[];
}

export interface McqQuestion {
  id: string;
  type: 'mcq';
  domain: string;
  competency: string;
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
  docs?: string;
}

export interface MultiQuestion {
  id: string;
  type: 'multi';
  domain: string;
  competency: string;
  prompt: string;
  choices: string[];
  answer: number[];
  explanation: string;
  docs?: string;
}

export interface ReciteQuestion {
  id: string;
  type: 'recite';
  domain: string;
  competency?: string;
  prompt: string;
  accept: string[];
  explanation?: string;
  docs?: string;
}

export type Question = McqQuestion | MultiQuestion | ReciteQuestion;

export interface Flashcard {
  id: string;
  domain: string;
  competency?: string;
  front: string;
  back: string;
  docs?: string;
}

export interface LabTask {
  id: string;
  domain: string;
  competency?: string;
  weight: number;
  minutes: number;
  cluster: ClusterType;
  prompt: string;
  tags?: string[];
}

export interface CompiledLab extends LabTask {
  setup: string;
  grade: string;
  solution: string;
}

export interface CompiledLesson {
  id: string;
  title?: string;
  domain?: string;
  competency?: string;
  body: string;
}

export interface CompiledPack {
  id: string;
  name: string;
  version: string;
  format: PackFormat;
  order?: number;
  k8sVersion?: string;
  durationMinutes: number;
  passingScore: number;
  domains: Domain[];
  questions: Question[];
  flashcards: Flashcard[];
  labs: CompiledLab[];
  lessons: CompiledLesson[];
}

export interface PackSummary {
  id: string;
  name: string;
  version: string;
  format: PackFormat;
  order?: number;
  questionCount: number;
  flashcardCount: number;
  labCount: number;
  lessonCount: number;
}

export interface PackIndex {
  packs: PackSummary[];
}
