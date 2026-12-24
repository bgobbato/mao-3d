// API das doenças da mão em arquivos próprios (clean-room). Cada arquivo = textos + 3D.
import type * as THREE from 'three';
import type { Kit } from './kit';

export type Params = Record<string, number>;
export type P3 = [number, number, number];
export interface View { t: P3; p: P3; up?: P3 }
export interface Stage { id: string; label: string; resumo: string; sinais: string[]; nota?: string; p: Params }
export interface Step { t: string; x: string; p: Params; view?: View }
export interface Treatment { id: string; label: string; kind: 'conservador' | 'procedimento' | 'cirurgia'; resumo: string; steps: Step[]; recuperacao: string }
export interface Built {
  /** p = parâmetros já interpolados; t = segundos desde a escolha (animação) */
  update(p: Params, t: number): void;
}
export interface Pathology {
  id: string; label: string;
  /** todos os parâmetros usados, com o valor neutro */
  base: Params;
  /** o primeiro é o normal */
  stages: Stage[];
  /** estágio mostrado quando se abre um tratamento a partir do normal */
  treatStage: string;
  treatments: Treatment[];
  view: View;
  info: Record<string, { title: string; text: string }>;
  labels: { key: string; text: string; at: (k: Kit) => THREE.Vector3 }[];
  build(k: Kit): Built;
}

export const DECISION = 'A decisão é individual e deve ser tomada em conversa com o seu médico, depois do exame. Os prazos são aproximados e a resposta varia de pessoa para pessoa.';
